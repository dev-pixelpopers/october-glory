"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowLink, WIPE_OPEN, WIPE_X, fs, scrollToId } from "./shared";

const MANIFESTO =
  "October Glory was created to redefine the salon experience. True luxury is personal attention, expert knowledge, healthy hair practices — and leaving feeling seen, valued and confident.";

/** Words that pick up the gold accent as they light up. */
const ACCENT = new Set(["luxury", "personal", "healthy", "confident."]);

/**
 * Tall parent + sticky 100vh stage. The giant O and G drift apart while the
 * manifesto lights up word by word, scrubbed to the scroll, then the closing
 * line and CTA wipe in.
 */
export default function Manifesto() {
  const sectionRef = useRef<HTMLElement>(null);
  const oRef = useRef<HTMLDivElement>(null);
  const gRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLHeadingElement>(null);
  const closingRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const words = gsap.utils.toArray<HTMLElement>(".mf-word", sectionRef.current);
      gsap.set(words, { opacity: 0.12 });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: sectionRef.current, start: "top top", end: "bottom bottom", scrub: 1 },
      });

      tl.to(eyebrowRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to(oRef.current, { xPercent: -45, rotate: -8, duration: 4, ease: "none" }, 0)
        .to(gRef.current, { xPercent: 45, rotate: 8, duration: 4, ease: "none" }, 0)
        .to(words, { opacity: 1, stagger: 0.1, duration: 0.4, ease: "none" }, 0.6)
        .to(closingRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to({}, { duration: 0.3 }); // a short hold before the section releases
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} id="story" className="relative bg-[#1B1B1B] h-[320dvh]">
      <div className="sticky top-0 h-dvh w-full overflow-hidden flex flex-col items-center justify-center px-[var(--space-section-x)]">
        {/* Background letters — decorative layers, so absolute. */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
          <div ref={oRef} className="valturin text-[58vw] leading-none text-white/[0.04] -mr-[6vw]">
            O
          </div>
          <div ref={gRef} className="valturin text-[58vw] leading-none text-[#C0A062]/[0.06] -ml-[6vw]">
            G
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center text-center max-w-[1180px]">
          <h2
            ref={eyebrowRef}
            className={`andrea ${fs.script} text-white leading-[1.8]`}
            style={{ clipPath: WIPE_X }}
          >
            Our Promise
          </h2>

          <p className="valturin text-[length:clamp(24px,16.23px_+_2.071vw,56px)] leading-[1.25] mt-[var(--space-24)]">
            {MANIFESTO.split(" ").map((word, i) => (
              <span
                key={`${word}-${i}`}
                className={`mf-word inline-block mr-[0.28em] ${ACCENT.has(word.toLowerCase()) ? "text-[#C0A062]" : "text-white"}`}
              >
                {word}
              </span>
            ))}
          </p>

          <div
            ref={closingRef}
            className="flex flex-col sm:flex-row items-center gap-[var(--space-24)] mt-[var(--space-48)]"
            style={{ clipPath: WIPE_X }}
          >
            <span className="gotham text-white/60 text-[length:clamp(14px,13.03px_+_0.259vw,18px)] uppercase tracking-[0.3em]">
              Brooklyn&apos;s Luxury Boutique Hair Salon
            </span>
            <span className="hidden sm:block w-16 h-px bg-white/30" />
            <ArrowLink onClick={() => scrollToId("menu")}>See What We Offer</ArrowLink>
          </div>
        </div>
      </div>
    </section>
  );
}
