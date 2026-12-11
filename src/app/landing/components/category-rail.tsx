"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useCategories, usePackages } from "@/lib/api/hooks/catalog";
import type { Package, ServiceCategory } from "@/lib/api/types";
import { money } from "@/lib/format";
import { Shimmer, WIPE_OPEN, WIPE_X, fs, useRefreshOnChange } from "./shared";

type Props = {
  /** A collection was picked: open it in the packages showcase. */
  onPickPackages: (collection: string) => void;
};

type Collection = {
  category: ServiceCategory;
  collection: string;
  image: string;
  packages: Package[];
  from: number;
  /** Biggest saving vs. booking the bundled services one by one (0 = none). */
  maxSave: number;
};

const FALLBACK_IMAGE = "/images/GLORIOUS-PACKAGES-01.webp";

/**
 * "The Menu": the salon's package collections as expanding panels. Tall
 * parent + sticky 100vh stage (no pinning): scrolling opens each collection in
 * turn, and clicking / tapping a panel opens it directly. Only packages are
 * fetched here — services live in their own explorer further down.
 */
export default function CategoryRail({ onPickPackages }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const scrollIndex = useRef(0);
  const [active, setActive] = useState(0);

  const { data: categories, isLoading: loadingCategories } = useCategories();
  const { data: packages, isLoading: loadingPackages } = usePackages();
  const isLoading = loadingCategories || loadingPackages;

  const collections = useMemo<Collection[]>(() => {
    if (!categories || !packages) return [];
    return categories
      .filter((c) => c.kind === "packages")
      .map((category) => {
        const own = packages
          .filter((p) => p.category_id === category.id)
          .sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
        const prices = own.map((p) => parseFloat(p.price));
        const saves = own.map((p) => parseFloat(p.services_total) - parseFloat(p.price));
        return {
          category,
          collection: own[0]?.collection ?? category.slug,
          image: category.image ?? own.find((p) => p.image)?.image ?? FALLBACK_IMAGE,
          packages: own,
          from: prices.length ? Math.min(...prices) : 0,
          maxSave: Math.max(0, ...saves),
        };
      })
      .filter((c) => c.packages.length > 0);
  }, [categories, packages]);

  const count = collections.length;
  useRefreshOnChange(count);

  useGSAP(
    () => {
      if (!count) return;
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          // Scroll position picks the open panel; only a change re-renders.
          onUpdate: (self: ScrollTrigger) => {
            const i = Math.min(count - 1, Math.floor(self.progress * count));
            if (i !== scrollIndex.current) {
              scrollIndex.current = i;
              setActive(i);
            }
          },
        },
      });
      tl.to(headRef.current, { clipPath: WIPE_OPEN, duration: 0.15 }, 0)
        .to(ghostRef.current, { xPercent: -30, duration: 1 }, 0)
        .to(barRef.current, { scaleX: 1, duration: 1 }, 0);
    },
    { scope: sectionRef, dependencies: [count], revertOnUpdate: true },
  );

  return (
    <section
      ref={sectionRef}
      id="menu"
      className="relative bg-[#1B1B1B]"
      // One viewport per collection on top of the stage itself.
      style={{ height: `${100 + Math.max(count, 3) * 70}dvh` }}
    >
      <div className="sticky top-0 h-dvh w-full overflow-hidden flex flex-col gap-[var(--space-24)] px-[var(--space-section-x)] pt-[clamp(76px,64px_+_2vw,104px)] pb-[var(--space-24)]">
        {/* Oversized ghost word drifting behind the panels. */}
        <div
          ref={ghostRef}
          aria-hidden="true"
          className="absolute left-0 bottom-[2dvh] valturin whitespace-nowrap text-[18vw] leading-none text-transparent pointer-events-none [-webkit-text-stroke:1px_rgba(192,160,98,0.14)]"
        >
          Signature Collections · Signature Collections
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-[var(--space-16)] shrink-0">
          <div ref={headRef} style={{ clipPath: WIPE_X }}>
            <h2 className={`andrea ${fs.script} text-white leading-[1.8] -mb-[0.3em]`}>The Menu</h2>
            <h3 className={`valturin ${fs.accent} text-[#C0A062] ml-[clamp(30px,13.01px_+_4.53vw,100px)]`}>
              Signature Collections
            </h3>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <p className={`gotham ${fs.small} text-white/60 max-w-[400px] leading-[1.7] md:text-right hidden sm:block`}>
              Our services bundled into curated experiences. Scroll through the collections, then open one to see every
              package and price.
            </p>
            {count > 0 && (
              <span className="gotham text-[13px] tracking-[0.3em] text-white/50 tabular-nums">
                <span className="text-[#C0A062]">{String(active + 1).padStart(2, "0")}</span> / {String(count).padStart(2, "0")}
              </span>
            )}
          </div>
        </div>

        {/* Panels: a row on desktop, a column on phones. Flex-grow does the expanding. */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row gap-[clamp(8px,6.06px_+_0.518vw,16px)]">
          {isLoading &&
            Array.from({ length: 4 }).map((_, i) => <Shimmer key={i} className="flex-1 rounded-[26px]" />)}

          {collections.map((c, i) => (
            <Panel
              key={c.category.id}
              data={c}
              index={i}
              total={count}
              open={i === active}
              onOpen={() => setActive(i)}
              onExplore={() => onPickPackages(c.collection)}
            />
          ))}
        </div>

        {/* Progress rail */}
        <div className="relative z-10 h-px bg-white/15 shrink-0">
          <div ref={barRef} className="h-full w-full bg-[#C0A062] origin-left scale-x-0" />
        </div>
      </div>
    </section>
  );
}

function Panel({
  data,
  index,
  total,
  open,
  onOpen,
  onExplore,
}: {
  data: Collection;
  index: number;
  total: number;
  open: boolean;
  onOpen: () => void;
  onExplore: () => void;
}) {
  const { category, image, packages, from, maxSave } = data;
  const num = String(index + 1).padStart(2, "0");

  return (
    <div
      // Click/tap only: hover-to-open would fight the scroll, since panels
      // resize under a resting cursor.
      onClick={onOpen}
      role={open ? undefined : "button"}
      tabIndex={open ? undefined : 0}
      aria-label={open ? undefined : `Open ${category.name}`}
      onKeyDown={(e) => {
        if (!open && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpen();
        }
      }}
      data-open={open}
      // Phones: closed panels are fixed 56px rows and the open one takes the rest.
      // Desktop: every panel shares the row, the open one 6× wider.
      className={`group relative min-w-0 min-h-0 rounded-[20px] lg:rounded-[26px] overflow-hidden bg-[#2a2420] flex flex-col justify-end transition-[flex-grow,flex-basis] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] ${
        open ? "grow-[6] basis-0 cursor-default" : "grow-0 shrink-0 basis-[56px] lg:grow lg:shrink lg:basis-0 cursor-pointer"
      }`}
    >
      {/* Photo fills the panel behind the copy — absolute by necessity. */}
      <img
        src={image}
        alt=""
        loading="lazy"
        decoding="async"
        className={`absolute inset-0 object-cover transition-[transform,filter] duration-1000 ${
          open ? "scale-100 grayscale-0" : "scale-110 grayscale-[60%] group-hover:grayscale-0"
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/15" />
      {/* Side shade behind the copy column so it reads on bright photos too. */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
      {/* Extra tint while closed so the number and name read on any photo. */}
      <div
        className={`absolute inset-0 bg-black/45 transition-opacity duration-700 ${
          open ? "opacity-0" : "opacity-100 group-hover:opacity-60"
        }`}
      />

      {/* Closed state: number + name, vertical on desktop, a row on phones. */}
      <div
        aria-hidden={open}
        className={`absolute inset-0 flex lg:flex-col items-center justify-between gap-3 px-5 lg:px-0 lg:py-7 transition-opacity duration-300 ${
          open ? "opacity-0 pointer-events-none" : "opacity-100 delay-300"
        }`}
      >
        <span className="gotham text-[12px] tracking-[0.3em] text-[#C0A062]">{num}</span>
        <span className="valturin text-white text-[length:clamp(18px,16.06px_+_0.518vw,26px)] whitespace-nowrap lg:[writing-mode:vertical-rl] lg:rotate-180 flex-1 lg:flex-none text-left">
          {category.name}
        </span>
        <span className="gotham text-[12px] text-white/60 whitespace-nowrap">{packages.length} pkg</span>
      </div>

      {/* Open state: the full collection card. */}
      <div
        inert={!open}
        className={`relative flex flex-col gap-[clamp(8px,6.06px_+_0.518vw,16px)] p-[clamp(18px,14.12px_+_1.036vw,34px)] transition-[opacity,translate] duration-500 ${
          open ? "opacity-100 translate-y-0 delay-300" : "opacity-0 translate-y-6 pointer-events-none"
        }`}
      >
        <div className="hidden sm:flex items-center gap-3">
          <span className="gotham text-[12px] tracking-[0.3em] text-[#C0A062]">
            {num} / {String(total).padStart(2, "0")}
          </span>
          <span className="h-px w-10 bg-[#C0A062]/60" />
        </div>

        <h4 className="valturin text-white text-[length:clamp(28px,22.18px_+_1.553vw,52px)] leading-[1.05]">
          {category.name}
        </h4>
        {category.description && (
          <p className="hidden sm:block gotham text-white/70 text-[14px] lg:text-[15px] leading-[1.6] max-w-[520px] line-clamp-2">
            {category.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 gotham text-[13px] text-white/60">
          <span>
            From <span className="valturin text-[#C0A062] text-[22px] align-middle">{money(from)}</span>
          </span>
          <span>
            {packages.length} {packages.length === 1 ? "package" : "packages"}
          </span>
          {maxSave > 0 && (
            <span className="rounded-full bg-[#C0A062]/15 text-[#C0A062] px-3 py-1">Save up to {money(maxSave)}</span>
          )}
        </div>

        {/* Top packages — 2 on phones, 3 on larger screens. */}
        <ul className="flex flex-col border-t border-white/15 max-w-[560px]">
          {packages.slice(0, 3).map((p, k) => (
            <li
              key={p.id}
              className={`flex items-center justify-between gap-4 py-2 border-b border-white/10 gotham text-[14px] ${
                k === 2 ? "hidden sm:flex" : ""
              }`}
            >
              <span className="text-white/85 truncate">{p.name}</span>
              <span className="text-white/60 tabular-nums shrink-0">{money(p.price)}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExplore();
          }}
          className="group/cta flex items-center gap-3 w-max mt-1 cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full border border-white/40 flex items-center justify-center text-[#fff] transition-all duration-300 group-hover/cta:bg-[#C0A062] group-hover/cta:border-[#C0A062] group-hover/cta:text-black -rotate-45 group-hover/cta:rotate-0">
            →
          </span>
          <span className="gotham text-[15px] text-[#fff] group-hover/cta:text-[#C0A062] transition-colors">
            Explore the collection
          </span>
        </button>
      </div>
    </div>
  );
}
