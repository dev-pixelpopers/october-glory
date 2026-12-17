"use client";

import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import { Lock } from "lucide-react";
import {
  loadSquareSdk,
  usePaymentConfig,
  type SquareCard,
  type SquareVerificationDetails,
} from "@/lib/payments/square";

export interface SquareCardFieldHandle {
  /**
   * Tokenize the entered card (runs 3-D Secure / SCA when the issuer asks
   * for it) and resolve with a single-use token for the backend to charge.
   * Rejects with a buyer-readable Error message.
   */
  tokenize(details: Omit<SquareVerificationDetails, "currencyCode" | "intent" | "customerInitiated" | "sellerKeyedIn">): Promise<string>;
}

interface Props {
  ref?: React.Ref<SquareCardFieldHandle>;
  /** Fires when the card form becomes usable (or stops being usable). */
  onReadyChange?: (ready: boolean) => void;
}

/**
 * Style for Square's card iframe. The input box itself is light with dark
 * text: Square (and Chrome's card autofill) can paint the box white
 * regardless of the backgroundColor we pass, so light-on-dark text would
 * become invisible. The hint/error line renders on our dark page, so it
 * keeps light colours.
 */
const CARD_STYLE = {
  ".input-container": { borderColor: "#3d3d3d", borderRadius: "10px" },
  ".input-container.is-focus": { borderColor: "#c0a062" },
  ".input-container.is-error": { borderColor: "#f87171" },
  input: { backgroundColor: "#ffffff", color: "#1a1712", fontSize: "15px" },
  "input.is-error": { color: "#b91c1c" },
  "input::placeholder": { color: "#8a8a8a" },
  ".message-text": { color: "#9a9a9a" },
  ".message-icon": { color: "#9a9a9a" },
  ".message-text.is-error": { color: "#f87171" },
  ".message-icon.is-error": { color: "#f87171" },
};

/**
 * Square-hosted card form. Card numbers are typed into Square's iframe and
 * never touch our frontend or API — we only ever see the token.
 */
export default function SquareCardField({ ref, onReadyChange }: Props) {
  const { data: config, error: configError, isLoading: configLoading } = usePaymentConfig();
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<SquareCard | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const onReadyRef = useRef(onReadyChange);
  useEffect(() => {
    onReadyRef.current = onReadyChange;
  });

  const notConfigured = !!config && (!config.enabled || !config.application_id || !config.location_id);

  useEffect(() => {
    if (!config || notConfigured || !containerRef.current) return;

    let cancelled = false;
    let card: SquareCard | null = null;
    const container = containerRef.current;

    (async () => {
      try {
        const Square = await loadSquareSdk(config.sdk_url);
        const payments = Square.payments(config.application_id!, config.location_id!);
        card = await payments.card({ style: CARD_STYLE });
        if (cancelled) {
          await card.destroy();
          return;
        }
        await card.attach(container);
        if (cancelled) return;
        cardRef.current = card;
        setStatus("ready");
        onReadyRef.current?.(true);
      } catch (e) {
        if (cancelled) return;
        console.error("Square card form failed to load", e);
        setStatus("error");
        setLoadError(e instanceof Error ? e.message : "Could not load the secure card form.");
        onReadyRef.current?.(false);
      }
    })();

    return () => {
      cancelled = true;
      cardRef.current = null;
      onReadyRef.current?.(false);
      card?.destroy().catch(() => {});
    };
  }, [config, notConfigured, attempt]);

  useImperativeHandle(
    ref,
    () => ({
      async tokenize(details) {
        const card = cardRef.current;
        if (!card) throw new Error("The card form is still loading. Please wait a moment.");

        const result = await card.tokenize({
          ...details,
          currencyCode: config?.currency ?? "USD",
          intent: "CHARGE",
          customerInitiated: true,
          sellerKeyedIn: false,
        });

        if (result.status === "OK" && result.token) return result.token;

        const message = result.errors?.map((e) => e.message).filter(Boolean).join(" ");
        throw new Error(message || "Please check your card details and try again.");
      },
    }),
    [config],
  );

  const fatal = configError
    ? "Could not load payment settings. Please refresh the page."
    : notConfigured
      ? "Card payments are not configured yet. Please choose another payment option."
      : loadError;

  const retry = () => {
    setStatus("loading");
    setLoadError(null);
    setAttempt((n) => n + 1);
  };

  return (
    <div className="space-y-2">
      {config?.environment === "sandbox" && (
        <p className="gotham text-[11px] uppercase tracking-wider text-amber-300/90 bg-amber-500/10 border border-amber-400/20 rounded-md px-3 py-2">
          Sandbox mode: no real charge. Test card 4111 1111 1111 1111, CVV 111, any future date, any ZIP.
        </p>
      )}

      <div
        ref={containerRef}
        className={fatal ? "hidden" : "min-h-[90px]"}
        aria-busy={status === "loading"}
      />

      {(status === "loading" || configLoading) && !fatal && (
        <p className="gotham text-xs text-gray-400">Loading secure card form…</p>
      )}

      {fatal && (
        <div className="gotham text-xs text-red-300 flex items-center justify-between gap-3">
          <span>{fatal}</span>
          {!configError && !notConfigured && (
            <button
              type="button"
              onClick={retry}
              className="underline text-[#cda873] cursor-pointer shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {status === "ready" && (
        <p className="gotham text-[11px] text-gray-500 flex items-center gap-1.5">
          <Lock size={11} /> Card details are encrypted and processed by Square.
        </p>
      )}
    </div>
  );
}
