"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Heart, ShoppingBag, Play } from "lucide-react";
import { useProducts } from "@/lib/api/hooks/catalog";
import { getUnit } from "@/data/units";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";
import { money } from "@/lib/format";
import { Shimmer, WIPE_OPEN, WIPE_X, fs, useRefreshOnChange } from "./shared";

/** Timeline time the heading takes before the deck starts dealing. */
const HEAD = 1;
/** Max cards visible behind the top one. */
const DEPTH = 3;

/** Where a card rests when it is k places from the top of the deck. */
const pose = (k: number) => ({
  x: k * 16,
  y: k * -16,
  scale: 1 - k * 0.05,
  rotate: k === 0 ? 0 : (k % 2 ? 1 : -1) * (2 + k * 1.5),
  opacity: k > DEPTH ? 0 : 1,
});

/**
 * The Glory Collection — the wig units from the shop API as a deck of cards.
 * A tall parent gives the sticky stage one stretch of scroll per unit; each
 * stretch flicks the top card away and the deck steps forward. The panel on
 * the left follows the card on top, and the dots jump to any unit.
 */
export default function CollectionsStack() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const activeRef = useRef(0);
  const [active, setActive] = useState(0);

  const { data: products, isLoading, isError } = useProducts("Wigs");
  const units = products ?? [];
  const n = units.length;
  const unit = units[Math.min(active, Math.max(0, n - 1))];

  const { addItem, openCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  useRefreshOnChange(n);

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>(".unit-card", sectionRef.current);
      cards.forEach((card, i) => gsap.set(card, { zIndex: cards.length - i, ...pose(Math.min(i, DEPTH + 1)) }));

      const tl = gsap.timeline({
        defaults: { ease: "power1.inOut" },
        scrollTrigger: { trigger: sectionRef.current, start: "top top", end: "bottom bottom", scrub: 1 },
        onUpdate: () => {
          const idx = gsap.utils.clamp(0, Math.max(0, cards.length - 1), Math.floor(tl.time() - HEAD + 0.5));
          if (idx !== activeRef.current) {
            activeRef.current = idx;
            setActive(idx);
          }
        },
      });
      tlRef.current = tl;

      tl.to(headRef.current, { clipPath: WIPE_OPEN, duration: HEAD, ease: "none" });

      for (let i = 0; i < cards.length - 1; i++) {
        const t = HEAD + i;
        tl.to(cards[i], { yPercent: -135, xPercent: i % 2 ? 30 : -30, rotate: i % 2 ? 16 : -16, opacity: 0, duration: 1 }, t);
        for (let j = i + 1; j < cards.length; j++) {
          tl.to(cards[j], { ...pose(Math.min(j - i - 1, DEPTH + 1)), duration: 1 }, t);
        }
      }
      tl.to({}, { duration: 0.5 }); // hold on the last unit
    },
    { scope: sectionRef, dependencies: [n], revertOnUpdate: true },
  );

  /** Scroll to the point in the section where unit i sits on top. */
  const jumpTo = (i: number) => {
    const st = tlRef.current?.scrollTrigger;
    const tl = tlRef.current;
    if (!st || !tl) return;
    const y = st.start + (st.end - st.start) * ((HEAD + i) / tl.duration());
    window.scrollTo({ top: y, behavior: "smooth" });
  };

  const inWishlist = unit ? isInWishlist(unit.id) : false;

  return (
    <section
      ref={sectionRef}
      id="collection"
      className="relative bg-[#1B1B1B]"
      style={{ height: `${120 + Math.max(n, 3) * 55}dvh` }}
    >
      <div className="sticky top-0 h-dvh w-full overflow-hidden flex flex-col lg:flex-row items-center justify-center gap-[var(--space-32)] lg:gap-[var(--space-80)] px-[var(--space-section-x)] pt-[clamp(70px,60px_+_2vw,100px)] pb-[var(--space-24)]">
        {/* Glow behind the deck */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(60% 55% at 68% 55%, rgba(156,109,81,0.35) 0%, rgba(27,27,27,0) 70%)" }}
        />

        {/* Info panel */}
        <div className="relative z-10 w-full lg:w-[38%] flex flex-col gap-[var(--space-16)] order-2 lg:order-1">
          <div ref={headRef} style={{ clipPath: WIPE_X }} className="hidden lg:block">
            <h2 className={`andrea ${fs.script} text-white leading-[1.8]`}>The Glory</h2>
            <h3 className={`valturin ${fs.accent} text-[#C0A062] ml-[clamp(30px,13.01px_+_4.53vw,100px)] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>
              Collection
            </h3>
          </div>

          {isLoading && <Shimmer className="h-40 w-full" />}
          {isError && <p className="gotham text-white/60">The collection is being restocked — check back shortly.</p>}

          {unit && (
            <div key={unit.id} className="landing-fade-in flex flex-col gap-[var(--space-16)]">
              <div className="flex items-baseline gap-4">
                <span className="gotham text-[#C0A062] text-[13px] tracking-[0.3em]">
                  {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
                </span>
                <span className="h-px flex-1 bg-white/15" />
              </div>
              <div className="flex items-end justify-between gap-4">
                <h4 className="valturin text-white text-[length:clamp(34px,24.29px_+_2.589vw,74px)] leading-none">{unit.name}</h4>
                <span className="valturin text-[#C0A062] text-[length:clamp(22px,18.6px_+_0.906vw,36px)] whitespace-nowrap">
                  {money(unit.price).replace(/\.00$/, "")}
                </span>
              </div>
              {unit.description && (
                <p className="hidden sm:block gotham text-white/65 text-[15px] leading-[1.7] max-w-[460px]">{unit.description}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {[unit.length, unit.texture, unit.color].filter(Boolean).map((spec) => (
                  <span key={spec} className="gotham text-[12px] uppercase tracking-[0.15em] text-white/80 border border-white/20 rounded-full px-3 py-1.5">
                    {spec}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    addItem(unit, 1);
                    openCart();
                  }}
                  className="gotham text-[13px] uppercase tracking-[0.15em] flex items-center gap-2 bg-[#C0A062] text-black rounded-full px-5 h-11 hover:bg-white transition-colors cursor-pointer"
                >
                  <ShoppingBag size={15} /> Add to Bag
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(unit)}
                  aria-label={inWishlist ? "Remove from wishlist" : "Save to wishlist"}
                  className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    inWishlist ? "bg-white text-black border-white" : "border-white/40 text-white hover:border-white"
                  }`}
                >
                  <Heart size={16} className={inWishlist ? "fill-current" : ""} />
                </button>
                <Link
                  href={getUnit(unit.slug) ? `/wigs/${unit.slug}` : "/shop"}
                  className="gotham text-[14px] text-[#fff] underline underline-offset-4 hover:text-[#C0A062] transition-colors ml-1"
                >
                  View the unit
                </Link>
              </div>
            </div>
          )}

          {/* Jump dots */}
          {n > 1 && (
            <div className="flex flex-wrap gap-1.5 mt-[var(--space-16)]" role="tablist" aria-label="Choose a unit">
              {units.map((u, i) => (
                <button
                  key={u.id}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  aria-label={u.name}
                  onClick={() => jumpTo(i)}
                  className={`h-1.5 rounded-full transition-all duration-500 cursor-pointer ${
                    i === active ? "w-10 bg-[#C0A062]" : "w-4 bg-white/25 hover:bg-white/50"
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Deck */}
        <div className="relative z-10 order-1 lg:order-2 flex flex-col items-center gap-[var(--space-16)]">
          <div className="lg:hidden text-center">
            <h2 className="andrea text-[34px] text-white leading-[1.8]">The Glory</h2>
            <h3 className="valturin text-[26px] text-[#C0A062] -mt-1">Collection</h3>
          </div>
          <div className="unit-deck relative mt-[40px] lg:mt-0 aspect-[3/4]">
            {isLoading && <Shimmer className="absolute inset-0 rounded-[28px]" />}
            {units.map((u, i) => (
              <UnitCard key={u.id} name={u.name} image={u.image} video={u.video ?? null} interactive={i === active} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** One card in the deck — stacked on its siblings, so absolutely positioned. */
function UnitCard({
  name,
  image,
  video,
  interactive,
}: {
  name: string;
  image: string | null;
  video: string | null;
  interactive: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const play = () => {
    if (!video || !interactive) return;
    videoRef.current?.play().catch(() => undefined);
    setPlaying(true);
  };
  const stop = () => {
    videoRef.current?.pause();
    setPlaying(false);
  };

  return (
    <div
      className="unit-card absolute inset-0 rounded-[28px] overflow-hidden bg-gradient-to-b from-[#9C6D51] to-[#3b2416] shadow-[0_30px_60px_rgba(0,0,0,0.55)] border border-white/10 will-change-transform"
      onMouseEnter={play}
      onMouseLeave={stop}
    >
      {image && <img src={image} alt={name} className="object-cover object-top" />}
      {video && interactive && (
        <video
          ref={videoRef}
          src={video}
          muted
          loop
          playsInline
          preload="none"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${playing ? "opacity-100" : "opacity-0"}`}
        />
      )}
      <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between bg-gradient-to-t from-black/70 to-transparent">
        <span className="valturin text-white text-[26px] leading-none">{name}</span>
        {video && interactive && (
          <button
            type="button"
            onClick={() => (playing ? stop() : play())}
            aria-label={playing ? `Pause ${name} video` : `Play ${name} video`}
            className="w-10 h-10 rounded-full bg-white/20 backdrop-blur text-white flex items-center justify-center cursor-pointer"
          >
            <Play size={15} className={playing ? "opacity-40" : ""} />
          </button>
        )}
      </div>
    </div>
  );
}
