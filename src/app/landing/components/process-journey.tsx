"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { WIPE_OPEN, WIPE_X, fs } from "./shared";

const STEPS = [
  {
    title: "Consultation",
    text: "We start by listening — your hair history, your lifestyle and the look you're after — before anything touches your hair.",
    image: "/images/about-img.png",
  },
  {
    title: "Preparation",
    text: "Cleansing, treatment and a healthy foundation: whatever your hair needs first, so the finish lasts and your hair stays strong.",
    image: "/images/hairsclapimg.webp",
  },
  {
    title: "The Craft",
    text: "Precision work by expert stylists — silk press, colour, cut, sew-in or a custom unit, tailored to you.",
    image: "/images/silk-press-img.png",
  },
  {
    title: "The Reveal",
    text: "You leave confident, with a finish that's unmistakably yours and a care plan to keep it looking its best.",
    image: "/images/perfect-image.png",
  },
];

/**
 * "Your Glory Journey": tall parent, sticky stage. A gold line draws itself
 * across the four steps as you scroll; each step lights up as the line
 * reaches it and its photo wipes in over the last.
 */
export default function ProcessJourney() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const lineXRef = useRef<HTMLDivElement>(null);
  const lineYRef = useRef<HTMLDivElement>(null);
  const bigNumRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // Only the step copy moves/fades — the dots stay locked on the line.
      const texts = gsap.utils.toArray<HTMLElement>(".jr-text", sectionRef.current);
      const dots = gsap.utils.toArray<HTMLElement>(".jr-dot", sectionRef.current);
      const photos = gsap.utils.toArray<HTMLElement>(".jr-photo", sectionRef.current);
      const lineX = lineXRef.current!;
      const lineY = lineYRef.current!;

      // Fraction of each track at which dot i's centre sits, measured live so
      // the line always arrives exactly on the dot (re-measured on refresh).
      const dotOnX = (i: number) => () => {
        const t = lineX.parentElement!.getBoundingClientRect();
        const d = dots[i].getBoundingClientRect();
        return t.width ? gsap.utils.clamp(0, 1, (d.left + d.width / 2 - t.left) / t.width) : 0;
      };
      const dotOnY = (i: number) => () => {
        const t = lineY.parentElement!.getBoundingClientRect();
        const d = dots[i].getBoundingClientRect();
        return t.height ? gsap.utils.clamp(0, 1, (d.top + d.height / 2 - t.top) / t.height) : 0;
      };

      gsap.set(texts, { opacity: 0.25, y: 20 });
      gsap.set(photos.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });
      gsap.set(lineX, { scaleX: 0 });
      gsap.set(lineY, { scaleY: 0 });

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          invalidateOnRefresh: true,
        },
      });

      tl.to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 });

      STEPS.forEach((_, i) => {
        const at = 1 + i * 1.5;
        const arrive = at + 0.6; // the line touches dot i here — everything for step i fires together
        // Line draws to this dot (both orientations; CSS shows one).
        tl.to(lineX, { scaleX: dotOnX(i), duration: 0.6 }, at)
          .to(lineY, { scaleY: dotOnY(i), duration: 0.6 }, at)
          .to(dots[i], { backgroundColor: "#C0A062", scale: 1.4, duration: 0.3 }, arrive)
          .to(texts[i], { opacity: 1, y: 0, duration: 0.6 }, arrive)
          // yPercent is relative to the whole column of numbers, so one step = 1/n of it.
          .to(bigNumRef.current, { yPercent: (-100 / STEPS.length) * i, duration: 0.6, ease: "power1.inOut" }, arrive);
        if (i > 0) tl.to(photos[i], { clipPath: WIPE_OPEN, duration: 0.8 }, arrive - 0.2);
        if (i > 0) tl.to(texts[i - 1], { opacity: 0.45, duration: 0.6 }, arrive);
      });
      tl.to(lineX, { scaleX: 1, duration: 0.6 }).to(lineY, { scaleY: 1, duration: 0.6 }, "<");
      tl.to({}, { duration: 0.4 });
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} id="journey" className="relative bg-[#F7F3EC] h-[450dvh]">
      <div className="sticky top-0 h-dvh w-full overflow-hidden flex flex-col justify-center gap-[var(--space-24)] lg:gap-[var(--space-40)] px-[var(--space-section-x)] pt-[clamp(70px,60px_+_2vw,100px)] pb-[var(--space-24)]">
        <div className="flex items-end justify-between gap-6">
          <div ref={headRef} style={{ clipPath: WIPE_X }}>
            <h2 className={`andrea ${fs.script} text-black leading-[1.8] -mb-[0.3em]`}>Your Glory</h2>
            <h3 className={`valturin ${fs.accent} text-[#9C6D51] ml-[clamp(30px,13.01px_+_4.53vw,100px)] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>
              Journey
            </h3>
          </div>
          {/* Rolling step number */}
          <div className="h-[clamp(60px,40.58px_+_5.178vw,140px)] overflow-hidden" aria-hidden="true">
            <div ref={bigNumRef} className="flex flex-col">
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className="valturin text-[length:clamp(60px,40.58px_+_5.178vw,140px)] leading-none h-[clamp(60px,40.58px_+_5.178vw,140px)] text-transparent [-webkit-text-stroke:1.5px_#9C6D51]"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-[var(--space-40)] items-stretch min-h-0">
          {/* Photos stack over one another — absolute by necessity */}
          <div className="hidden md:block relative lg:w-[32%] h-[38dvh] lg:h-[50dvh] rounded-[26px] overflow-hidden bg-[#e8dfd2] shrink-0">
            {STEPS.map((s, i) => (
              <img key={s.title} src={s.image} alt="" className="jr-photo absolute inset-0 object-cover object-top" style={{ zIndex: i }} />
            ))}
          </div>

          <div className="flex-1 flex flex-col justify-center">
            {/* Horizontal line (desktop) */}
            <div className="hidden lg:block relative h-px bg-black/15 mb-[var(--space-40)]">
              <div ref={lineXRef} className="absolute inset-0 bg-[#C0A062] origin-left" />
            </div>

            <div className="flex flex-col lg:flex-row gap-[14px] md:gap-[var(--space-24)] lg:gap-[var(--space-32)] relative">
              {/* Vertical line (mobile / tablet) */}
              <div className="lg:hidden absolute left-[7px] top-2 bottom-2 w-px bg-black/15">
                <div ref={lineYRef} className="absolute inset-0 bg-[#C0A062] origin-top" />
              </div>

              {STEPS.map((s, i) => (
                <div key={s.title} className="jr-step relative flex lg:flex-col gap-4 lg:gap-3 lg:flex-1 pl-0">
                  <span className="jr-dot relative z-10 w-[15px] h-[15px] rounded-full bg-black/20 border-[3px] border-[#F7F3EC] shrink-0 mt-1 lg:-mt-[calc(var(--space-40)+8px)] lg:mb-[var(--space-16)]" />
                  <div className="jr-text flex flex-col gap-1 lg:gap-2">
                    <span className="gotham text-[12px] tracking-[0.3em] text-[#9C6D51]">STEP {String(i + 1).padStart(2, "0")}</span>
                    <h4 className="valturin text-black text-[length:clamp(22px,19.09px_+_0.777vw,34px)] leading-[1.1]">{s.title}</h4>
                    <p className="gotham text-black/65 text-[13px] lg:text-[15px] leading-[1.55] lg:leading-[1.7] line-clamp-3 lg:line-clamp-none">
                      {s.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
