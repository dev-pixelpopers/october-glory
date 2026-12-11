"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowLink, INSTAGRAM_HREF, WIPE_OPEN, WIPE_X } from "./shared";

/**
 * "Behind The Chair": the salon film starts as a small framed window and,
 * scrubbed to the scroll, opens out to fill the screen while the two halves
 * of the title slide apart. Tall parent, sticky 100vh stage.
 */
export default function VideoReveal() {
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        { desktop: "(min-width: 768px)", mobile: "(max-width: 767px)" },
        (ctx) => {
          const { desktop } = ctx.conditions as { desktop: boolean };
          const frame = frameRef.current!;

          // Tween plain numbers and build the clip-path ourselves. Tweening the
          // clip-path string directly breaks: the browser shortens
          // "inset(26% 34% 26% 34%)" to "inset(26% 34%)", GSAP then pairs the
          // wrong numbers and only the top/right edges animate (the frame
          // jumps to the bottom-left instead of growing from the centre).
          const box = desktop ? { y: 26, x: 34, r: 28 } : { y: 30, x: 14, r: 22 };
          const draw = () => {
            frame.style.clipPath = `inset(${box.y}% ${box.x}% ${box.y}% ${box.x}% round ${box.r}px)`;
          };
          draw();
          gsap.set(shadeRef.current, { opacity: 0 });

          gsap
            .timeline({
              defaults: { ease: "none" },
              scrollTrigger: { trigger: sectionRef.current, start: "top top", end: "bottom bottom", scrub: 1 },
            })
            .to(box, { y: 0, x: 0, r: 0, duration: 2, onUpdate: draw })
            .to(leftRef.current, { xPercent: -120, opacity: 0, duration: 1.6 }, 0)
            .to(rightRef.current, { xPercent: 120, opacity: 0, duration: 1.6 }, 0)
            .to(shadeRef.current, { opacity: 1, duration: 0.6 }, 1.6)
            .to(captionRef.current, { clipPath: WIPE_OPEN, duration: 1 }, 2)
            .to({}, { duration: 0.5 });
        },
      );
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className="relative h-[320dvh] bg-[#111111]">
      <div className="sticky top-0 h-dvh w-full overflow-hidden flex items-center justify-center">
        {/* Film — fills the stage behind the title, so absolute */}
        <div ref={frameRef} className="absolute inset-0">
          <video
            src="/images/1-video.mp4"
            poster="/videos-posters/1-video.webp"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
            aria-label="Inside October Glory"
          />
          <div ref={shadeRef} className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
        </div>

        {/* Split title */}
        <div className="relative z-10 w-full flex items-center justify-between px-[var(--space-section-x)] pointer-events-none">
          <div ref={leftRef} className="andrea text-white text-[length:clamp(40px,23.5px_+_4.401vw,108px)] leading-[1.8]">
            Behind
          </div>
          <div ref={rightRef} className="valturin text-[#C0A062] text-[length:clamp(34px,20.41px_+_3.625vw,90px)] leading-none text-right">
            The Chair
          </div>
        </div>

        {/* Caption once the film is full-screen */}
        <div
          ref={captionRef}
          className="absolute z-10 left-0 bottom-[8dvh] w-full px-[var(--space-section-x)] flex flex-col md:flex-row md:items-end justify-between gap-[var(--space-24)]"
          style={{ clipPath: WIPE_X }}
        >
          <div>
            <p className="gotham uppercase tracking-[0.3em] text-[12px] text-white/70">Real clients · Real installs · Real results</p>
            <h3 className="valturin text-white text-[length:clamp(28px,20.23px_+_2.071vw,60px)] leading-[1.05] mt-3 max-w-[760px]">
              Every appointment, a little ceremony.
            </h3>
          </div>
          <ArrowLink href={INSTAGRAM_HREF} external>
            Follow @october_glory
          </ArrowLink>
        </div>
      </div>
    </section>
  );
}
