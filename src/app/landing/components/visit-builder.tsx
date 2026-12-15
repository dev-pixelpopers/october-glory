"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Plus, Check, Trash2 } from "lucide-react";
import { useCategories, useServices } from "@/lib/api/hooks/catalog";
import {
  CONSULTATION_NOTE,
  SHORT_CONSULTATION_NOTE,
  durationLabel,
  isBookable,
  money,
  servicePriceLabel,
} from "@/lib/format";
import { BOOK_HREF, Shimmer, WIPE_OPEN, WIPE_X, fs, useRefreshOnChange } from "./shared";

/**
 * "Plan Your Visit": pick any services from the live menu and see the visit's
 * time and estimated total add up as you go — the same prices the booking
 * flow will charge.
 */
export default function VisitBuilder() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  const shownTotal = useRef({ v: 0 });

  const { data: categories } = useCategories();
  const { data: services, isLoading } = useServices();
  // null = nothing clicked yet → the first family (e.g. Silk Press) is shown.
  const [family, setFamily] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);

  const families = useMemo(
    () => (categories ?? []).filter((c) => c.kind === "services" && services?.some((s) => s.category_id === c.id)),
    [categories, services],
  );
  const activeFamily = family ?? families[0]?.id ?? null;
  const list = useMemo(
    () => (services ?? []).filter((s) => s.category_id === activeFamily),
    [services, activeFamily],
  );
  // Only bookable services count, even if one lost its price after being picked.
  const chosen = useMemo(
    () => (services ?? []).filter((s) => picked.includes(s.id) && isBookable(s)),
    [services, picked],
  );

  const total = chosen.reduce((sum, s) => sum + (s.price_by_consultation ? 0 : parseFloat(s.current_price)), 0);
  const minutes = chosen.reduce((sum, s) => sum + s.duration_minutes, 0);
  const hasConsultation = chosen.some((s) => s.price_by_consultation);
  const firstSlug = chosen.find((s) => s.slug)?.slug;

  useRefreshOnChange(`${list.length}-${chosen.length}`);

  // Pro Consult is booked on its own: other services already include a short
  // consultation. Adding a service drops a picked Pro Consult.
  const consultationIds = useMemo(
    () => new Set((services ?? []).filter((s) => s.is_consultation).map((s) => s.id)),
    [services],
  );
  const hasServices = chosen.some((s) => !s.is_consultation);
  const toggle = (id: number) =>
    setPicked((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (consultationIds.has(id)) return hasServices ? p : [...p, id];
      return [...p.filter((x) => !consultationIds.has(x)), id];
    });

  // Roll the total to its new value instead of snapping.
  useGSAP(
    () => {
      gsap.to(shownTotal.current, {
        v: total,
        duration: 0.6,
        ease: "power2.out",
        onUpdate: () => {
          if (totalRef.current) totalRef.current.textContent = money(shownTotal.current.v);
        },
      });
    },
    { dependencies: [total] },
  );

  useGSAP(
    () => {
      gsap.set(bodyRef.current, { y: 70, opacity: 0 });
      gsap
        .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top 80%", end: "top 20%", scrub: 1 } })
        .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to(bodyRef.current, { y: 0, opacity: 1, duration: 1 }, "<0.3");
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className="relative bg-white px-[var(--space-section-x)] py-[var(--space-section-y)]">
      <div ref={headRef} className="flex flex-col items-center text-center" style={{ clipPath: WIPE_X }}>
        <h2 className={`andrea ${fs.script} text-black leading-[1.8]`}>Plan Your</h2>
        <h3 className={`valturin ${fs.accent} text-[#9C6D51] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>First Visit</h3>
        <p className={`gotham ${fs.body} text-black/60 max-w-[560px] leading-[1.7] mt-[var(--space-16)]`}>
          Tap the services you&apos;re dreaming of — we&apos;ll add up your time in the chair and your estimate as you go.
        </p>
      </div>

      <div ref={bodyRef} className="flex flex-col lg:flex-row gap-[var(--space-40)] mt-[var(--space-56)] items-start">
        {/* Picker */}
        <div className="w-full lg:flex-1 min-w-0">
          <div className="flex flex-wrap gap-2 mb-[var(--space-24)]">
            {families.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFamily(f.id)}
                aria-pressed={activeFamily === f.id}
                className={`gotham text-[14px] rounded-full px-5 h-10 border transition-colors cursor-pointer ${
                  activeFamily === f.id ? "bg-black text-white border-black" : "border-black/20 text-black/70 hover:border-black"
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>

          {/* Even cards that fill the row: 1 / 2 / 3 per row (flex, no grid). */}
          <div className="flex flex-wrap gap-3 max-h-[600px] overflow-y-auto pr-1">
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <Shimmer key={i} className="h-[88px] basis-full sm:basis-[calc(50%-6px)] xl:basis-[calc(33.333%-8px)] bg-black/[0.06]" />
              ))}
            {list.map((s) => {
              const on = picked.includes(s.id);
              // Pro Consult next to picked services: already included with them.
              const includedAlready = s.is_consultation && hasServices;
              // No price set in the database: listed, but can't be added.
              const available = isBookable(s) && !includedAlready;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggle(s.id)}
                  disabled={!available}
                  aria-pressed={on}
                  className={`basis-full sm:basis-[calc(50%-6px)] xl:basis-[calc(33.333%-8px)] min-w-0 flex items-center gap-4 rounded-[20px] border p-3 pr-4 min-h-[88px] text-left transition-all duration-300 ${
                    !available
                      ? "border-black/8 opacity-50 cursor-not-allowed"
                      : on
                        ? "border-[#9C6D51] bg-[#9C6D51]/10 cursor-pointer"
                        : "border-black/12 hover:border-black/40 cursor-pointer"
                  }`}
                >
                  <span className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 bg-black/5">
                    {s.image && <img src={s.image} alt="" className="object-cover" />}
                  </span>
                  <span className="flex-1 min-w-0 flex flex-col gap-1">
                    <span className="gotham text-[16px] text-black leading-snug">{s.name}</span>
                    <span className="gotham text-[13px] text-black/55">
                      {includedAlready
                        ? `${SHORT_CONSULTATION_NOTE} with your services`
                        : `${servicePriceLabel(s)} · ${durationLabel(s.duration_minutes)}`}
                    </span>
                  </span>
                  {available && (
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        on ? "bg-[#9C6D51] text-white" : "bg-black/5 text-black/60"
                      }`}
                    >
                      {on ? <Check size={16} /> : <Plus size={16} />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary */}
        <aside className="w-full lg:w-[380px] shrink-0 lg:sticky lg:top-[110px] rounded-[26px] bg-[#1B1B1B] text-white p-[clamp(20px,16.12px_+_1.036vw,36px)] flex flex-col gap-[var(--space-16)]">
          <div className="flex items-center justify-between">
            <span className="gotham text-[12px] uppercase tracking-[0.25em] text-white/50">Your visit</span>
            {chosen.length > 0 && (
              <button
                type="button"
                onClick={() => setPicked([])}
                className="gotham text-[12px] text-white/60 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Clear
              </button>
            )}
          </div>

          {chosen.length === 0 ? (
            <p className="gotham text-white/50 text-[14px] leading-[1.7] py-4">
              Nothing picked yet. Choose a service on the left to start building your visit.
            </p>
          ) : (
            <ul className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
              {chosen.map((s) => (
                <li key={s.id} className="landing-fade-in flex items-start justify-between gap-3 gotham text-[14px]">
                  <span className="text-white/85">{s.name}</span>
                  <span className="text-white/60 whitespace-nowrap">{servicePriceLabel(s)}</span>
                </li>
              ))}
            </ul>
          )}

          {hasServices && (
            <div className="flex items-start justify-between gap-3 gotham text-[14px]">
              <span className="text-[#C0A062]">{SHORT_CONSULTATION_NOTE}</span>
              <span className="text-[#C0A062] whitespace-nowrap">Free</span>
            </div>
          )}

          <div className="h-px bg-white/10" />
          <div className="flex items-center justify-between gotham text-[14px] text-white/70">
            <span>Time in the chair</span>
            <span className="text-white">{minutes ? durationLabel(minutes) : "—"}</span>
          </div>
          <div className="flex items-end justify-between">
            <span className="gotham text-[14px] text-white/70">Estimated total</span>
            <span ref={totalRef} className="valturin text-[#C0A062] text-[40px] leading-none tabular-nums">
              {money(0)}
            </span>
          </div>
          {hasConsultation && <p className="gotham text-[12px] text-white/50 leading-[1.6]">{CONSULTATION_NOTE}</p>}

          <Link
            href={firstSlug ? `${BOOK_HREF}?service=${firstSlug}` : BOOK_HREF}
            className={`gotham text-[13px] uppercase tracking-[0.18em] rounded-full h-12 flex items-center justify-center transition-colors ${
              chosen.length ? "bg-[#C0A062] text-black hover:bg-white" : "bg-white/10 text-white/60 hover:bg-white/20"
            }`}
          >
            {chosen.length ? "Reserve this visit" : "Reserve a consultation"}
          </Link>
          <p className="gotham text-[11px] text-white/40 leading-[1.6] text-center">
            Estimates use today&apos;s menu prices. Your stylist confirms everything at check-in.
          </p>
        </aside>
      </div>
    </section>
  );
}
