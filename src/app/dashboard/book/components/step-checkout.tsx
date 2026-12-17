"use client";

import React, { useMemo, useRef, useState } from "react";
import CheckoutGate from "./checkout-gate";
import SquareCardField, { type SquareCardFieldHandle } from "@/app/components/payments/square-card-field";
import { splitName } from "@/lib/payments/square";
import { useCreateAppointment } from "@/lib/api/hooks/booking";
import { useLoyaltyBalance } from "@/lib/api/hooks/loyalty";
import { useMe } from "@/lib/api/hooks/auth";
import type {
  Appointment,
  AvailabilitySlot,
  ConsultationQuote,
  Package,
  PaymentMethod,
  Service,
} from "@/lib/api/types";
import {
  CONSULTATION_NOTE,
  FREE_FOLLOW_UP_LABEL,
  SHORT_CONSULTATION_NOTE,
  dateLabel,
  durationLabel,
  money,
  servicePrice,
  timeLabel,
} from "@/lib/format";

interface Props {
  selectedPackage?: Package | null;
  services: Service[];
  /** Set when booking Pro Consult on its own: what it costs this client. */
  consultationQuote?: ConsultationQuote | null;
  slot: AvailabilitySlot;
  subtotal: number;
  totalDuration: number;
  workerId: number | null;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (m: PaymentMethod) => void;
  pointsUsed: number;
  onPointsChange: (points: number) => void;
  onConfirmed: (appointment: Appointment) => void;
}

export default function StepCheckout(props: Props) {
  return (
    <CheckoutGate>
      <CheckoutInner {...props} />
    </CheckoutGate>
  );
}

function CheckoutInner({
  selectedPackage,
  services,
  consultationQuote,
  slot,
  subtotal,
  totalDuration,
  workerId,
  paymentMethod,
  onPaymentMethodChange,
  pointsUsed,
  onPointsChange,
  onConfirmed,
}: Props) {
  const { data: loyalty } = useLoyaltyBalance();
  const { data: me } = useMe();
  const createAppointment = useCreateAppointment();
  const [notes, setNotes] = useState("");
  const cardRef = useRef<SquareCardFieldHandle>(null);
  const [cardReady, setCardReady] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [tokenizing, setTokenizing] = useState(false);

  // Mirrors the API: the member discount comes off first, then points redeem
  // against what's left.
  const memberRate = me?.is_member ? me.member_discount_rate : 0;
  const memberDiscount = Math.round(subtotal * memberRate * 100) / 100;
  const afterMember = subtotal - memberDiscount;

  const rate = parseFloat(loyalty?.conversion_rate ?? "0");
  const maxRedeemable = useMemo(() => {
    if (!loyalty || rate <= 0) return 0;
    // Can't discount below zero.
    return Math.min(loyalty.balance, Math.floor(afterMember / rate));
  }, [loyalty, rate, afterMember]);

  const discount = pointsUsed * rate;
  const total = Math.max(0, afterMember - discount);

  // Fully covered by member discount / points: nothing to charge.
  const needsCard = paymentMethod === "card" && total > 0;
  const busy = tokenizing || createAppointment.isPending;

  const confirm = async () => {
    setCardError(null);
    createAppointment.reset();

    let paymentToken: string | undefined;
    if (needsCard) {
      if (!cardRef.current || !cardReady) {
        setCardError("The secure card form is still loading. Please wait a moment.");
        return;
      }
      setTokenizing(true);
      try {
        paymentToken = await cardRef.current.tokenize({
          amount: total.toFixed(2),
          billingContact: {
            ...splitName(me?.name ?? ""),
            email: me?.email ?? undefined,
            phone: me?.phone ?? undefined,
            countryCode: "US",
          },
        });
      } catch (err) {
        setCardError(err instanceof Error ? err.message : "Please check your card details.");
        return;
      } finally {
        setTokenizing(false);
      }
    }

    createAppointment.mutate(
      {
        package_id: selectedPackage?.id ?? null,
        service_ids: services.map((s) => s.id),
        worker_id: workerId ?? slot.worker_id,
        start_time: slot.start,
        payment_method: paymentMethod,
        payment_token: paymentToken,
        loyalty_points_used: pointsUsed,
        notes: notes || undefined,
      },
      { onSuccess: onConfirmed },
    );
  };

  return (
    <div className="max-w-[720px] mx-auto">
      <h2 className="andrea text-white text-[64px] text-center leading-none">Checkout</h2>
      <p className="valturin text-[#cda873] text-[30px] text-center mt-2 mb-12">
        One last look before we make it official.
      </p>

      {/* Order summary */}
      <div className="bg-[#1d1d1d] border border-white/15 rounded-[22px] p-8 mb-6">
        <h3 className="gotham font-bold text-[#cba660] text-[14px] uppercase tracking-[0.25em] mb-5">
          Your Appointment
        </h3>
        <p className="gotham text-white text-[18px]">
          {dateLabel(slot.start)} at {timeLabel(slot.start)}
        </p>
        <p className="gotham text-white/60 text-[15px] mt-1">
          with {slot.worker_name} · {durationLabel(totalDuration)}
        </p>

        {selectedPackage ? (
          <div className="border-t border-white/10 mt-6 pt-5 flex flex-col gap-3">
            <div>
              <div className="inline-block px-2.5 py-0.5 rounded-full bg-[#cba660]/20 text-[#cda873] text-[11px] font-bold uppercase tracking-wider mb-2">
                Curated Package · {selectedPackage.collection ?? "Exclusive"}
              </div>
              <div className="flex justify-between items-baseline">
                <span className="gotham font-bold text-white text-[19px]">
                  {selectedPackage.name}
                </span>
                <span className="gotham font-bold text-[#cda873] text-[18px]">
                  {money(subtotal)}
                </span>
              </div>
              {selectedPackage.tagline && (
                <p className="gotham text-white/60 text-[14px] mt-1">
                  {selectedPackage.tagline}
                </p>
              )}
            </div>

            {services.length > 0 && (
              <div className="mt-2 pt-3 border-t border-white/5">
                <span className="gotham text-white/50 text-[12px] uppercase tracking-wider block mb-2">
                  Included Services ({services.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {services.map((s) => (
                    <span
                      key={s.id}
                      className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/80 text-[13px] gotham"
                    >
                      {s.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <p className="gotham text-[#cba660] text-[14px] mt-1">{SHORT_CONSULTATION_NOTE}.</p>

            <div className="flex justify-between border-t border-white/10 pt-3 mt-1">
              <span className="gotham text-white/60 text-[16px]">Package Subtotal</span>
              <span className="gotham text-white text-[16px]">{money(subtotal)}</span>
            </div>
            {memberDiscount > 0 && (
              <div className="flex justify-between">
                <span className="gotham text-[#cda873] text-[16px]">
                  Member discount ({Math.round(memberRate * 100)}%)
                </span>
                <span className="gotham text-[#cda873] text-[16px]">−{money(memberDiscount)}</span>
              </div>
            )}
            {discount > 0 && (
              <div className="flex justify-between">
                <span className="gotham text-[#cda873] text-[16px]">
                  Loyalty discount ({pointsUsed} pts)
                </span>
                <span className="gotham text-[#cda873] text-[16px]">−{money(discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-white/10 pt-3">
              <span className="gotham font-bold text-white text-[20px]">Total</span>
              <span className="gotham font-bold text-[#cda873] text-[20px]">{money(total)}</span>
            </div>
          </div>
        ) : (
          <div className="border-t border-white/10 mt-6 pt-5 flex flex-col gap-3">
            {services.map((s) => (
              <div key={s.id} className="flex justify-between">
                <span className="gotham text-white/80 text-[16px]">{s.name}</span>
                <span className="gotham text-white text-[16px]">
                  {s.is_consultation && consultationQuote
                    ? consultationQuote.free
                      ? FREE_FOLLOW_UP_LABEL
                      : money(consultationQuote.price)
                    : servicePrice(s.current_price, s.price_by_consultation)}
                </span>
              </div>
            ))}
            {consultationQuote?.free && consultationQuote.for_booking && (
              <p className="gotham text-[#cba660] text-[14px]">
                Free follow-up consultation, included with your booking{" "}
                {consultationQuote.for_booking.booking_reference}.
              </p>
            )}
            {services.some((s) => !s.is_consultation) && (
              <div className="flex justify-between">
                <span className="gotham text-[#cba660] text-[16px]">{SHORT_CONSULTATION_NOTE}</span>
                <span className="gotham text-[#cba660] text-[16px]">Free</span>
              </div>
            )}
            <div className="flex justify-between border-t border-white/10 pt-3">
              <span className="gotham text-white/60 text-[16px]">Subtotal</span>
              <span className="gotham text-white text-[16px]">{money(subtotal)}</span>
            </div>
            {memberDiscount > 0 && (
              <div className="flex justify-between">
                <span className="gotham text-[#cda873] text-[16px]">
                  Member discount ({Math.round(memberRate * 100)}%)
                </span>
                <span className="gotham text-[#cda873] text-[16px]">−{money(memberDiscount)}</span>
              </div>
            )}
            {discount > 0 && (
              <div className="flex justify-between">
                <span className="gotham text-[#cda873] text-[16px]">
                  Loyalty discount ({pointsUsed} pts)
                </span>
                <span className="gotham text-[#cda873] text-[16px]">−{money(discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="gotham font-bold text-white text-[20px]">Total</span>
              <span className="gotham font-bold text-[#cda873] text-[20px]">{money(total)}</span>
            </div>
            {services.some((s) => s.price_by_consultation) && (
              <p className="gotham text-white/50 text-[14px] leading-relaxed">{CONSULTATION_NOTE}</p>
            )}
          </div>
        )}
      </div>

      {/* Loyalty redemption */}
      <div className="bg-[#1d1d1d] border border-white/15 rounded-[22px] p-8 mb-6">
        <h3 className="gotham font-bold text-[#cba660] text-[14px] uppercase tracking-[0.25em] mb-2">
          Loyalty Points
        </h3>
        {loyalty?.locked ? (
          <p className="gotham text-white/70 text-[15px] leading-relaxed">
            This email has a registered account with saved loyalty points.{" "}
            <span className="text-[#cda873]">Sign in with your password</span> to view and redeem
            them — guest bookings can&apos;t touch your saved balance.
          </p>
        ) : loyalty ? (
          <>
            <p className="gotham text-white/70 text-[16px]">
              You have <span className="font-bold text-white">{loyalty.balance}</span> points
              {rate > 0 && <> — each worth {money(rate)}</>}.
            </p>
            {maxRedeemable > 0 ? (
              <div className="mt-5">
                <input
                  type="range"
                  min={0}
                  max={maxRedeemable}
                  value={pointsUsed}
                  onChange={(e) => onPointsChange(Number(e.target.value))}
                  className="w-full accent-[#cba660]"
                />
                <div className="flex justify-between mt-2">
                  <span className="gotham text-white/50 text-[14px]">0 pts</span>
                  <span className="gotham text-[#cda873] text-[16px] font-bold">
                    Redeem {pointsUsed} pts = {money(discount)} off
                  </span>
                  <span className="gotham text-white/50 text-[14px]">{maxRedeemable} pts</span>
                </div>
              </div>
            ) : (
              <p className="gotham text-white/40 text-[14px] mt-2">
                Earn points with every visit and social shoutout.
              </p>
            )}
          </>
        ) : (
          <p className="gotham text-white/40 text-[15px]">Loading balance…</p>
        )}
      </div>

      {/* Payment method */}
      <div className="bg-[#1d1d1d] border border-white/15 rounded-[22px] p-8 mb-6">
        <h3 className="gotham font-bold text-[#cba660] text-[14px] uppercase tracking-[0.25em] mb-5">
          Payment Method
        </h3>
        <div className="flex flex-col md:flex-row gap-4">
          {(
            [
              { value: "card", label: "Card", hint: "Pay securely now" },
              { value: "pay_upon_arrival", label: "Pay Upon Arrival", hint: "Settle at the salon" },
            ] as const
          ).map((opt) => (
            <label
              key={opt.value}
              className={`flex-1 flex items-center gap-4 rounded-[18px] border px-6 py-5 cursor-pointer transition-colors ${
                paymentMethod === opt.value
                  ? "border-[#cba660] bg-[#cba660]/10"
                  : "border-white/15 hover:border-white/40"
              }`}
            >
              <input
                type="radio"
                name="payment_method"
                value={opt.value}
                checked={paymentMethod === opt.value}
                onChange={() => onPaymentMethodChange(opt.value)}
                className="accent-[#cba660] w-5 h-5"
              />
              <span>
                <span className="gotham font-bold text-white text-[17px] block">{opt.label}</span>
                <span className="gotham text-white/50 text-[14px]">{opt.hint}</span>
              </span>
            </label>
          ))}
        </div>

        {needsCard && (
          <div className="mt-6">
            <SquareCardField ref={cardRef} onReadyChange={setCardReady} />
          </div>
        )}
      </div>

      {/* Notes */}
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Anything we should know? (optional)"
        rows={3}
        className="w-full bg-[#1d1d1d] border border-white/15 rounded-[22px] px-6 py-4 text-white gotham text-[16px] placeholder:text-white/35 focus:border-[#cba660] focus:outline-none transition-colors mb-6"
      />

      {(cardError || createAppointment.error) && (
        <p className="gotham text-red-400 text-center text-[15px] mb-4">
          {cardError ?? createAppointment.error?.message}
        </p>
      )}

      <button
        onClick={confirm}
        disabled={busy || (needsCard && !cardReady)}
        className="w-full bg-[#cba660] hover:bg-[#b8934e] disabled:opacity-50 text-black gotham font-bold text-[19px] rounded-full py-5 transition-colors cursor-pointer"
      >
        {tokenizing
          ? "Verifying your card…"
          : createAppointment.isPending
            ? needsCard
              ? "Processing payment…"
              : "Securing your slot…"
            : needsCard
              ? `Pay & Confirm · ${money(total)}`
              : `Confirm Booking · ${money(total)}`}
      </button>
    </div>
  );
}
