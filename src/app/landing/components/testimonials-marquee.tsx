"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { WIPE_OPEN, WIPE_X, fs } from "./shared";

/** The client words already on the homepage slider. */
const QUOTES = [
  {
    text: "Jhavuanna Peterson is truly amazing at what she does. She helped me find the perfect wig that matched my style and confidence. I walked out feeling beautiful and empowered.",
    name: "Melissa T.",
  },
  {
    text: "The experience was absolutely wonderful. The attention to detail and care provided was unmatched. I have never felt more confident with my look before.",
    name: "Sarah W.",
  },
  {
    text: "A truly luxurious and personalized experience. The team understands exactly what you need and delivers results that exceed expectations every single time.",
    name: "Jessica R.",
  },
];

const Stars = () => (
  <div className="flex gap-1 text-[#C0A062]" aria-label="5 out of 5 stars">
    {Array.from({ length: 5 }).map((_, i) => (
      <svg key={i} viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.007 5.404.433c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.433 2.082-5.006z" />
      </svg>
    ))}
  </div>
);

function Row({ reverse }: { reverse?: boolean }) {
  // Two identical halves so the -50% loop is seamless.
  const half = (hidden: boolean) => (
    <div className="flex shrink-0 gap-[clamp(14px,11.09px_+_0.777vw,26px)] pr-[clamp(14px,11.09px_+_0.777vw,26px)]" aria-hidden={hidden}>
      {[...QUOTES, ...QUOTES].map((q, i) => (
        <figure
          key={`${q.name}-${i}`}
          className="w-[min(82vw,440px)] shrink-0 rounded-[24px] bg-white border border-black/8 p-[clamp(20px,16.12px_+_1.036vw,36px)] flex flex-col gap-4 shadow-[0_14px_40px_rgba(0,0,0,0.06)] transition-transform duration-500 hover:-translate-y-1"
        >
          <Stars />
          <blockquote className="gotham text-black/75 text-[15px] leading-[1.75]">“{q.text}”</blockquote>
          <figcaption className="valturin text-black text-[24px] mt-auto">{q.name}</figcaption>
        </figure>
      ))}
    </div>
  );
  return (
    <div className="landing-quotes overflow-hidden w-full">
      <div className={`landing-quotes-track flex w-max ${reverse ? "landing-quotes-reverse" : ""}`}>
        {half(false)}
        {half(true)}
      </div>
    </div>
  );
}

/**
 * Two rows of client words gliding in opposite directions; hover a row to
 * hold it still and read.
 */
export default function TestimonialsMarquee() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.set(rowsRef.current, { opacity: 0, y: 60 });
      gsap
        .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top 80%", end: "top 25%", scrub: 1 } })
        .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to(rowsRef.current, { opacity: 1, y: 0, duration: 1 }, "<0.3");
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className="relative bg-[#F7F3EC] py-[var(--space-section-y)] overflow-hidden">
      <div ref={headRef} className="flex flex-col items-center text-center px-[var(--space-section-x)]" style={{ clipPath: WIPE_X }}>
        <h2 className={`andrea ${fs.script} text-black leading-[1.8]`}>Refined Results.</h2>
        <h3 className={`valturin ${fs.accent} text-[#9C6D51] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>Trusted By Many Clients</h3>
      </div>
      <div ref={rowsRef} className="flex flex-col gap-[clamp(14px,11.09px_+_0.777vw,26px)] mt-[var(--space-56)]">
        <Row />
        <Row reverse />
      </div>
    </section>
  );
}
