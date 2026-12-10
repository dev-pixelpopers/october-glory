"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { BOOK_HREF, LAUNCH_LABEL, PillButton, WIPE_OPEN, pad, scrollToId, useCountdown } from "./shared";

const UNITS = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Minutes" },
  { key: "seconds", label: "Seconds" },
] as const;

/**
 * First screen: the team image wipes up, the launch date wipes in, the live
 * countdown rises digit-block by digit-block, then the CTAs fade in — the
 * homepage hero's intro, played after the preloader lifts. Scrolling away
 * drifts the image and copy apart for a little depth.
 */
export default function LaunchHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLParagraphElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const countdown = useCountdown();

  useGSAP(
    () => {
      const blocks = gsap.utils.toArray<HTMLElement>(".hero-count-block", countRef.current);
      gsap.set(blocks, { yPercent: 60, opacity: 0 });
      gsap.set(eyebrowRef.current, { y: 12 });

      const tl = gsap.timeline({ paused: true });
      tl.to(imageRef.current, { clipPath: WIPE_OPEN, duration: 1, ease: "power2.inOut" })
        .to(eyebrowRef.current, { opacity: 1, y: 0, duration: 0.6 }, "-=0.3")
        .to(headingRef.current, { clipPath: WIPE_OPEN, duration: 1, ease: "power2.inOut" }, "<")
        .to(blocks, { yPercent: 0, opacity: 1, stagger: 0.12, duration: 0.6, ease: "power3.out" }, "-=0.3")
        .to(ctaRef.current, { opacity: 1, duration: 0.8 }, "-=0.2");

      // Parallax on the way out (separate properties from the intro above).
      gsap
        .timeline({
          scrollTrigger: { trigger: sectionRef.current, start: "top top", end: "bottom top", scrub: 1 },
        })
        .to(imageRef.current, { yPercent: 12, scale: 1.06, ease: "none" }, 0)
        .to(copyRef.current, { yPercent: -30, opacity: 0, ease: "none" }, 0);

      if ((window as Window & { __preloaderDone?: boolean }).__preloaderDone) {
        tl.play();
        return;
      }
      const play = () => tl.play();
      window.addEventListener("preloader:done", play, { once: true });
      return () => window.removeEventListener("preloader:done", play);
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      className="relative h-dvh min-h-[640px] w-full overflow-hidden flex flex-col"
      style={{ backgroundImage: "url('/images/hero-bg.png')", backgroundSize: "cover", backgroundPosition: "center" }}
    >
      {/* Team image — layered behind the copy, so it has to be absolute. */}
      <div
        ref={imageRef}
        className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[min(max(100%,1000px),150dvh)] pointer-events-none"
        style={{ clipPath: "inset(100% 0% 0% 0%)" }}
      >
        <img src="/images/hero-girls.png" alt="The October Glory team" className="h-auto" />
      </div>

      {/* Light fade so the launch copy reads cleanly over the photo. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[58%] pointer-events-none bg-gradient-to-t from-white via-white/85 to-transparent"
      />

      {/* Copy sits in normal flow, pushed to the bottom by the flex column. */}
      <div
        ref={copyRef}
        className="relative z-10 mt-auto w-full flex flex-col items-center text-center px-[var(--space-section-x)] pb-[clamp(18px,13.15px_+_1.295vw,38px)]"
      >
        <p
          ref={eyebrowRef}
          className="gotham uppercase tracking-[0.35em] text-[11px] sm:text-[13px] text-black/70 mb-[clamp(6px,5.03px_+_0.259vw,10px)] opacity-0"
        >
          Grand Opening · Brooklyn, New York
        </p>

        <div ref={headingRef} className="flex flex-col items-center" style={{ clipPath: "inset(0% 100% 0% 0%)" }}>
          <span className="andrea text-[length:clamp(34px,21.86px_+_3.236vw,84px)] text-[#9C6D51] leading-[1.8]">
            The Doors Open
          </span>
          <h1 className="valturin text-[length:clamp(34px,18.47px_+_4.142vw,98px)] leading-[1.05] text-black">{LAUNCH_LABEL}</h1>
        </div>

        {/* Live countdown */}
        <div
          ref={countRef}
          className="flex items-stretch justify-center gap-[clamp(6px,3.57px_+_0.648vw,16px)] mt-[clamp(12px,9.09px_+_0.777vw,24px)]"
          aria-live="polite"
          aria-label="Countdown to the grand opening"
        >
          {UNITS.map((u, i) => (
            <div key={u.key} className="flex items-center gap-[clamp(6px,3.57px_+_0.648vw,16px)] overflow-hidden">
              <div className="hero-count-block flex flex-col items-center min-w-[clamp(58px,45.86px_+_3.236vw,108px)] rounded-2xl bg-white/70 backdrop-blur-md border border-black/10 shadow-[0_10px_30px_rgba(0,0,0,0.08)] py-[clamp(8px,6.06px_+_0.518vw,16px)] px-[clamp(6px,4.54px_+_0.389vw,12px)]">
                <span className="valturin text-[length:clamp(26px,18.23px_+_2.071vw,58px)] leading-none text-black tabular-nums">
                  {countdown ? pad(countdown[u.key]) : "--"}
                </span>
                <span className="gotham uppercase tracking-[0.2em] text-[9px] sm:text-[11px] text-black/60 mt-1">{u.label}</span>
              </div>
              {i < UNITS.length - 1 && <span className="valturin text-[length:clamp(20px,15.15px_+_1.295vw,40px)] text-[#9C6D51]">:</span>}
            </div>
          ))}
        </div>

        <div
          ref={ctaRef}
          className="flex flex-col sm:flex-row items-center gap-[clamp(10px,8.06px_+_0.518vw,18px)] mt-[clamp(14px,11.09px_+_0.777vw,26px)] opacity-0"
        >
          <PillButton href={BOOK_HREF}>Reserve Your Seat</PillButton>
          <button
            type="button"
            onClick={() => scrollToId("story")}
            className="gotham text-[length:clamp(15px,14.27px_+_0.194vw,18px)] text-black underline underline-offset-4 hover:text-[#9C6D51] transition-colors cursor-pointer"
          >
            Discover October Glory
          </button>
        </div>
      </div>

      {/* Scroll cue */}
      <div className="hidden md:flex absolute right-[var(--space-section-x)] bottom-[clamp(18px,13.15px_+_1.295vw,38px)] z-10 flex-col items-center gap-2">
        <span className="gotham text-[11px] uppercase tracking-[0.3em] text-black/60 [writing-mode:vertical-rl]">Scroll</span>
        <span className="relative block w-px h-14 bg-black/15 overflow-hidden">
          <span className="landing-scroll-cue absolute left-0 top-0 w-full h-1/2 bg-black" />
        </span>
      </div>
    </section>
  );
}
