"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Gem, Megaphone, Crown, CreditCard } from "lucide-react";
import { BOOK_HREF, PillButton, WIPE_OPEN, WIPE_X, fs } from "./shared";

const PERKS = [
  {
    icon: Gem,
    title: "Glory Points",
    text: "Every completed booking earns loyalty points you can redeem against a future visit.",
  },
  {
    icon: Megaphone,
    title: "Shout-Out Bonus",
    text: "Share your new look and tag us — approved shout-outs add bonus points to your balance.",
  },
  {
    icon: Crown,
    title: "Member Pricing",
    text: "Members book every service at an exclusive member rate, applied automatically at checkout.",
  },
  {
    icon: CreditCard,
    title: "Pay Your Way",
    text: "Pay securely by card when you reserve, or simply pay upon arrival at the salon.",
  },
];

/** Final resting tilt of each card in the fan. */
const FAN = [-6, -2, 2, 6];

/**
 * "Opening Privileges": four cards dealt up from below into a fan, scrubbed
 * to the scroll inside a sticky stage. Each card carries a soft spotlight
 * that follows the cursor.
 */
export default function PerksFan() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>(".perk-card", sectionRef.current);
      const mm = gsap.matchMedia();
      gsap.set(ctaRef.current, { y: 20 });

      mm.add("(min-width: 1024px)", () => {
        gsap.set(cards, { yPercent: 140, rotate: (i) => FAN[i] * 4 });
        gsap
          .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top top", end: "bottom bottom", scrub: 1 } })
          .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
          .to(cards, { yPercent: 0, rotate: (i) => FAN[i], stagger: 0.35, duration: 1.4, ease: "power2.out" })
          .to(ctaRef.current, { opacity: 1, y: 0, duration: 0.8 })
          .to({}, { duration: 0.3 });
      });

      mm.add("(max-width: 1023px)", () => {
        gsap.set(cards, { y: 50, opacity: 0 });
        gsap
          .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top 75%", end: "center 60%", scrub: 1 } })
          .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
          .to(cards, { y: 0, opacity: 1, stagger: 0.2, duration: 1 })
          .to(ctaRef.current, { opacity: 1, y: 0, duration: 0.6 });
      });
    },
    { scope: sectionRef },
  );

  const spotlight = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <section ref={sectionRef} className="relative bg-[#1B1B1B] lg:h-[240dvh]">
      <div className="lg:sticky lg:top-0 lg:h-dvh w-full overflow-hidden flex flex-col items-center justify-center gap-[var(--space-48)] px-[var(--space-section-x)] py-[var(--space-section-y)] lg:pt-[90px] lg:pb-0">
        <div ref={headRef} className="flex flex-col items-center text-center" style={{ clipPath: WIPE_X }}>
          <h2 className={`andrea ${fs.script} text-white leading-[1.8]`}>Opening</h2>
          <h3 className={`valturin ${fs.accent} text-[#C0A062] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>Privileges</h3>
          <p className={`gotham ${fs.body} text-white/60 max-w-[560px] leading-[1.7] mt-[var(--space-16)]`}>
            Create your account when you book and every visit starts giving back from day one.
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap justify-center gap-[clamp(14px,11.09px_+_0.777vw,26px)] w-full max-w-[1400px]">
          {PERKS.map(({ icon: Icon, title, text }, i) => (
            <article
              key={title}
              onMouseMove={spotlight}
              className="perk-card group relative w-full sm:w-[calc(50%-13px)] lg:w-1/4 min-h-[clamp(240px,210.87px_+_7.767vw,360px)] rounded-[26px] p-[clamp(20px,16.12px_+_1.036vw,36px)] flex flex-col justify-between overflow-hidden border border-white/10 bg-gradient-to-b from-[#2b231d] to-[#171412] origin-bottom"
              style={{ zIndex: i }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                style={{ background: "radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), rgba(192,160,98,0.22), transparent 70%)" }}
              />
              <div className="relative flex items-start justify-between">
                <span className="w-14 h-14 rounded-2xl bg-[#C0A062]/15 text-[#C0A062] flex items-center justify-center">
                  <Icon size={24} strokeWidth={1.5} />
                </span>
                <span className="gotham text-white/30 text-[13px] tracking-[0.3em]">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="relative flex flex-col gap-3 mt-[var(--space-40)]">
                <h4 className="valturin text-white text-[length:clamp(24px,21.09px_+_0.777vw,36px)] leading-[1.05]">{title}</h4>
                <p className="gotham text-white/60 text-[15px] leading-[1.7]">{text}</p>
              </div>
            </article>
          ))}
        </div>

        <div ref={ctaRef} className="opacity-0">
          <PillButton href={BOOK_HREF} tone="gold">
            Reserve &amp; Start Earning
          </PillButton>
        </div>
      </div>
    </section>
  );
}
