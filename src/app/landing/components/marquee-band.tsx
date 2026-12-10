"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useCategories } from "@/lib/api/hooks/catalog";

const FALLBACK = ["Silk Press", "Custom Wigs", "Relaxers & Colors", "Haircuts & Styles", "Treatments", "Bridal"];

/**
 * A gold ribbon of everything on the menu. The words come from the API's
 * service categories; the ribbon leans into the direction you scroll and
 * pauses under the cursor.
 */
export default function MarqueeBand({ tone = "gold" }: { tone?: "gold" | "dark" }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const skewRef = useRef<HTMLDivElement>(null);
  const { data: categories } = useCategories();

  // Unique names (the API lists "Silk Press" as both a service page and a package page).
  const words = categories?.length
    ? Array.from(new Set(categories.map((c) => c.name)))
    : FALLBACK;
  const items = ["Grand Opening 19.01.2027", ...words];

  useGSAP(
    () => {
      const skewTo = gsap.quickTo(skewRef.current, "skewX", { duration: 0.4, ease: "power3" });
      const st = ScrollTrigger.create({
        trigger: rootRef.current,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => skewTo(gsap.utils.clamp(-12, 12, self.getVelocity() / -250)),
        onLeave: () => skewTo(0),
        onLeaveBack: () => skewTo(0),
      });
      return () => st.kill();
    },
    { scope: rootRef },
  );

  const gold = tone === "gold";
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden}>
      {items.map((word, i) => (
        <span key={`${word}-${i}`} className="flex items-center">
          <span
            className={`valturin whitespace-nowrap text-[length:clamp(26px,19.2px_+_1.812vw,54px)] leading-none px-[clamp(14px,10.6px_+_0.906vw,28px)] ${
              gold ? "text-black" : i % 2 ? "text-[#C0A062]" : "text-white"
            }`}
          >
            {word}
          </span>
          <span className={`text-[length:clamp(14px,12.06px_+_0.518vw,22px)] ${gold ? "text-black/70" : "text-[#C0A062]"}`}>✦</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`landing-marquee relative w-full overflow-hidden py-[clamp(14px,10.6px_+_0.906vw,28px)] ${
        gold ? "bg-gradient-to-r from-[#b8945a] via-[#e3c88f] to-[#b8945a]" : "bg-[#111111] border-y border-white/10"
      }`}
    >
      <div ref={skewRef}>
        <div className="landing-marquee-track flex w-max">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </div>
  );
}
