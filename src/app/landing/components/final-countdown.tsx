"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { BOOK_HREF, INSTAGRAM_HREF, PillButton, WIPE_OPEN, WIPE_X, pad, useCountdown } from "./shared";

/**
 * The send-off: "See you on" wipes in, the date rises letter-block by
 * letter-block, the O and G close in from the edges, and the live countdown
 * ticks underneath. Tall parent, sticky stage.
 */
export default function FinalCountdown() {
  const sectionRef = useRef<HTMLElement>(null);
  const scriptRef = useRef<HTMLHeadingElement>(null);
  const oRef = useRef<HTMLDivElement>(null);
  const gRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const countdown = useCountdown();

  useGSAP(
    () => {
      const chars = gsap.utils.toArray<HTMLElement>(".fc-char", sectionRef.current);
      gsap.set(chars, { yPercent: 110 });
      gsap.set(oRef.current, { xPercent: -60, opacity: 0 });
      gsap.set(gRef.current, { xPercent: 60, opacity: 0 });
      gsap.set([countRef.current, ctaRef.current], { y: 40, opacity: 0 });

      gsap
        .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top top", end: "bottom bottom", scrub: 1 } })
        .to(oRef.current, { xPercent: 0, opacity: 1, duration: 2 }, 0)
        .to(gRef.current, { xPercent: 0, opacity: 1, duration: 2 }, 0)
        .to(scriptRef.current, { clipPath: WIPE_OPEN, duration: 1 }, 0.2)
        .to(chars, { yPercent: 0, stagger: 0.06, duration: 0.6, ease: "power3.out" }, 0.8)
        .to(countRef.current, { y: 0, opacity: 1, duration: 0.8 })
        .to(ctaRef.current, { y: 0, opacity: 1, duration: 0.8 }, "<0.2")
        .to({}, { duration: 0.4 });
    },
    { scope: sectionRef },
  );

  const units = countdown
    ? [
        { v: countdown.days, l: "Days" },
        { v: countdown.hours, l: "Hrs" },
        { v: countdown.minutes, l: "Min" },
        { v: countdown.seconds, l: "Sec" },
      ]
    : [];

  return (
    <section ref={sectionRef} className="relative bg-[#111111] h-[260dvh]">
      <div className="sticky top-0 h-dvh w-full overflow-hidden flex flex-col items-center justify-center px-[var(--space-section-x)]">
        <div className="absolute inset-0 flex items-center justify-between pointer-events-none" aria-hidden="true">
          <div ref={oRef} className="valturin text-[48vw] leading-none text-white/[0.035] -ml-[8vw]">
            O
          </div>
          <div ref={gRef} className="valturin text-[48vw] leading-none text-[#C0A062]/[0.05] -mr-[8vw]">
            G
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center text-center">
          <h2
            ref={scriptRef}
            className="andrea text-white text-[length:clamp(40px,23.5px_+_4.401vw,108px)] leading-[1.8]"
            style={{ clipPath: WIPE_X }}
          >
            See You On
          </h2>
          <div className="flex overflow-hidden valturin text-[length:clamp(44px,20.21px_+_6.343vw,142px)] leading-[1.05] text-transparent bg-gradient-to-b from-[#f1dcaa] via-[#C0A062] to-[#7d5538] bg-clip-text">
            {"19.01.2027".split("").map((ch, i) => (
              <span key={i} className="fc-char inline-block">
                {ch}
              </span>
            ))}
          </div>

          <div ref={countRef} className="flex gap-[clamp(14px,9.15px_+_1.295vw,34px)] mt-[var(--space-40)]" aria-label="Countdown to opening">
            {(units.length ? units : [{ v: 0, l: "Days" }, { v: 0, l: "Hrs" }, { v: 0, l: "Min" }, { v: 0, l: "Sec" }]).map((u) => (
              <div key={u.l} className="flex flex-col items-center min-w-[clamp(54px,44.29px_+_2.589vw,94px)]">
                <span className="valturin text-white text-[length:clamp(28px,21.2px_+_1.812vw,56px)] leading-none tabular-nums">
                  {countdown ? pad(u.v) : "--"}
                </span>
                <span className="gotham text-white/45 text-[11px] uppercase tracking-[0.3em] mt-2">{u.l}</span>
              </div>
            ))}
          </div>

          <div ref={ctaRef} className="flex flex-col sm:flex-row items-center gap-[var(--space-20)] mt-[var(--space-48)]">
            <PillButton href={BOOK_HREF} tone="gold">
              Reserve Your Seat
            </PillButton>
            <PillButton href={INSTAGRAM_HREF} tone="light">
              Follow the Countdown
            </PillButton>
          </div>
        </div>
      </div>
    </section>
  );
}
