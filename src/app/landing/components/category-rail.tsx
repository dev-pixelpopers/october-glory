"use client";

import { useMemo, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useCategories, usePackages, useServices } from "@/lib/api/hooks/catalog";
import type { ServiceCategory } from "@/lib/api/types";
import { Shimmer, WIPE_OPEN, WIPE_X, fs, useRefreshOnChange } from "./shared";

type Props = {
  /** A service family was picked: open it in the services explorer. */
  onPickServices: (slug: string) => void;
  /** A package family was picked: open that collection in the packages showcase. */
  onPickPackages: (collection: string) => void;
};

type RailCard = {
  category: ServiceCategory;
  image: string;
  count: number;
  countLabel: string;
  collection?: string;
};

/**
 * "The Menu": every category from the API on one horizontal track. The
 * section is a tall parent with a sticky 100vh stage; scrolling down slides
 * the track sideways (no pinning). Each card jumps to its services or
 * packages further down the page.
 */
export default function CategoryRail({ onPickServices, onPickPackages }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const { data: categories, isLoading } = useCategories();
  const { data: services } = useServices();
  const { data: packages } = usePackages();

  const cards = useMemo<RailCard[]>(() => {
    if (!categories) return [];
    return categories
      .map((category) => {
        if (category.kind === "packages") {
          const own = packages?.filter((p) => p.category_id === category.id) ?? [];
          return {
            category,
            image: category.image ?? own.find((p) => p.image)?.image ?? "/images/GLORIOUS-PACKAGES-01.webp",
            count: own.length,
            countLabel: own.length === 1 ? "package" : "packages",
            collection: own[0]?.collection ?? undefined,
          };
        }
        const own = services?.filter((s) => s.category_id === category.id) ?? [];
        return {
          category,
          image: category.image ?? own.find((s) => s.image)?.image ?? "/images/salon-image.jpg",
          count: own.length,
          countLabel: own.length === 1 ? "service" : "services",
        };
      })
      // An empty family has nothing to show further down; hide it once data is in.
      .filter((c) => (services && packages ? c.count > 0 : true));
  }, [categories, services, packages]);

  useRefreshOnChange(cards.length);

  useGSAP(
    () => {
      const track = trackRef.current;
      const stage = stageRef.current;
      if (!track || !stage) return;

      // How far the track must travel for its last card to reach the right edge.
      const distance = () => Math.max(0, track.scrollWidth - stage.clientWidth);

      gsap.set(".rail-img", { xPercent: -7 });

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

      tl.to(headRef.current, { clipPath: WIPE_OPEN, duration: 0.6 })
        .to(track, { x: () => -distance(), duration: 4 })
        .to(ghostRef.current, { xPercent: -35, duration: 4 }, "<")
        .to(barRef.current, { scaleX: 1, duration: 4 }, "<")
        .to(".rail-img", { xPercent: 7, duration: 4 }, "<");
    },
    { scope: sectionRef, dependencies: [cards.length], revertOnUpdate: true },
  );

  const pick = (card: RailCard) => {
    if (card.category.kind === "packages") onPickPackages(card.collection ?? card.category.slug);
    else onPickServices(card.category.slug);
  };

  return (
    <section ref={sectionRef} id="menu" className="relative h-[420dvh] bg-[#1B1B1B]">
      <div ref={stageRef} className="sticky top-0 h-dvh w-full overflow-hidden flex flex-col justify-center gap-[var(--space-40)]">
        {/* Oversized ghost word drifting behind the cards. */}
        <div
          ref={ghostRef}
          aria-hidden="true"
          className="absolute left-0 bottom-[4dvh] valturin whitespace-nowrap text-[22vw] leading-none text-transparent pointer-events-none [-webkit-text-stroke:1px_rgba(192,160,98,0.18)]"
        >
          The Glory Menu · The Glory Menu
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-[var(--space-16)] px-[var(--space-section-x)]">
          <div ref={headRef} style={{ clipPath: WIPE_X }}>
            <h2 className={`andrea ${fs.script} text-white leading-[1.8]`}>The Menu</h2>
            <h3 className={`valturin ${fs.accent} text-[#C0A062] ml-[clamp(30px,13.01px_+_4.53vw,100px)] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>
              Every Way To Glow
            </h3>
          </div>
          <p className={`gotham ${fs.body} text-white/60 max-w-[420px] leading-[1.7]`}>
            Keep scrolling to browse every family on our opening menu — tap one to jump straight to its prices.
          </p>
        </div>

        <div ref={trackRef} className="relative z-10 flex gap-[clamp(16px,12.12px_+_1.036vw,32px)] w-max px-[var(--space-section-x)] will-change-transform">
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <Shimmer key={i} className="w-[min(78vw,380px)] h-[min(56dvh,520px)]" />
            ))}

          {cards.map((card, i) => (
            <button
              key={card.category.id}
              type="button"
              onClick={() => pick(card)}
              className="group relative w-[min(78vw,380px)] h-[min(56dvh,520px)] rounded-[26px] overflow-hidden text-left cursor-pointer flex flex-col justify-end shrink-0 bg-[#2a2420]"
            >
              {/* Image fills the card behind the caption — absolute by necessity. */}
              <div className="absolute inset-0 overflow-hidden">
                <img
                  src={card.image}
                  alt=""
                  className="rail-img w-[120%] max-w-none h-full object-cover -ml-[10%] transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
              </div>

              <div className="relative flex flex-col gap-2 p-[clamp(18px,14.12px_+_1.036vw,34px)]">
                <div className="flex items-center justify-between">
                  <span className="gotham text-[12px] tracking-[0.3em] text-[#C0A062]">{String(i + 1).padStart(2, "0")}</span>
                  <span className="gotham text-[11px] uppercase tracking-[0.2em] text-white/70 border border-white/25 rounded-full px-3 py-1">
                    {card.category.kind === "packages" ? "Package" : "Service"}
                  </span>
                </div>
                <h4 className="valturin text-white text-[length:clamp(26px,21.63px_+_1.165vw,44px)] leading-[1.05]">
                  {card.category.name}
                </h4>
                {card.category.description && (
                  <p className="gotham text-white/70 text-[14px] leading-[1.6] line-clamp-3">{card.category.description}</p>
                )}
                <div className="flex items-center justify-between mt-2 pt-3 border-t border-white/15">
                  <span className="gotham text-white text-[14px]">
                    {card.count > 0 ? `${card.count} ${card.countLabel}` : "Coming soon"}
                  </span>
                  <span className="w-10 h-10 rounded-full border border-white/40 flex items-center justify-center text-white transition-all duration-300 group-hover:bg-[#C0A062] group-hover:border-[#C0A062] group-hover:text-black -rotate-45 group-hover:rotate-0">
                    →
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Progress rail */}
        <div className="relative z-10 mx-[var(--space-section-x)] h-px bg-white/15">
          <div ref={barRef} className="h-full w-full bg-[#C0A062] origin-left scale-x-0" />
        </div>
      </div>
    </section>
  );
}
