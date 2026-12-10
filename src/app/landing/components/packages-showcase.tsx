"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Check, Clock, Sparkles } from "lucide-react";
import { usePackages } from "@/lib/api/hooks/catalog";
import type { Package } from "@/lib/api/types";
import { durationLabel, money } from "@/lib/format";
import { BOOK_HREF, Shimmer, WIPE_OPEN, WIPE_X, fs, useRefreshOnChange } from "./shared";

type Props = {
  activeCollection: string | null;
  onChange: (collection: string) => void;
};

const whole = (v: string | number) => money(v).replace(/\.00$/, "");

/**
 * Packages from the API, grouped by their `collection` (maintenance,
 * glorious, bridal, silk-press …). Tabs with a sliding gold pill switch the
 * collection; each card shows the bundle price, what it saves against the
 * services bought separately, and what's included.
 */
export default function PackagesShowcase({ activeCollection, onChange }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  const { data: packages, isLoading, isError } = usePackages();

  /** Collections in the order the API first lists them, labelled by their category. */
  const collections = useMemo(() => {
    const map = new Map<string, { key: string; label: string; items: Package[] }>();
    for (const p of packages ?? []) {
      const key = p.collection ?? p.category?.slug ?? "other";
      if (!map.has(key)) map.set(key, { key, label: p.category?.name ?? key, items: [] });
      map.get(key)!.items.push(p);
    }
    return Array.from(map.values());
  }, [packages]);

  const current = collections.find((c) => c.key === activeCollection) ?? collections[0];

  useRefreshOnChange(`${current?.key}-${current?.items.length}`);

  // Slide the gold pill under the active tab.
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const pill = pillRef.current;
    if (!tabs || !pill || !current) return;
    const btn = tabs.querySelector<HTMLButtonElement>(`[data-key="${current.key}"]`);
    if (!btn) return;
    gsap.to(pill, { x: btn.offsetLeft, width: btn.offsetWidth, duration: 0.5, ease: "power3.out" });
  }, [current, collections.length]);

  // Re-deal the cards when the collection changes.
  useEffect(() => {
    const cards = cardsRef.current?.querySelectorAll(".pkg-card");
    if (!cards?.length) return;
    gsap.fromTo(cards, { y: 50, opacity: 0, rotate: 2 }, { y: 0, opacity: 1, rotate: 0, stagger: 0.08, duration: 0.7, ease: "power3.out" });
  }, [current?.key, packages?.length]);

  useGSAP(
    () => {
      gsap.set(tabsRef.current, { y: 40, opacity: 0 });
      gsap
        .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top 80%", end: "top 20%", scrub: 1 } })
        .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to(tabsRef.current, { y: 0, opacity: 1, duration: 1 }, "<0.4");
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="packages"
      className="relative px-[var(--space-section-x)] py-[var(--space-section-y)] overflow-hidden"
      style={{ backgroundImage: "linear-gradient(160deg, #2D2018 0%, #1B1B1B 45%, #1B1B1B 70%, #3a271b 100%)" }}
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-[var(--space-24)]">
        <div ref={headRef} style={{ clipPath: WIPE_X }}>
          <h2 className={`andrea ${fs.script} text-white leading-[1.8]`}>Curated</h2>
          <h3 className={`valturin ${fs.accent} text-[#C0A062] ml-[clamp(30px,13.01px_+_4.53vw,100px)] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>
            Glory Packages
          </h3>
        </div>
        <p className={`gotham ${fs.body} text-white/60 max-w-[460px] leading-[1.7]`}>
          Bundled visits priced as one — complete care for your natural hair, your unit, or your big day.
        </p>
      </div>

      {/* Tabs */}
      <div className="mt-[var(--space-48)] overflow-x-auto [scrollbar-width:none] -mx-[var(--space-section-x)] px-[var(--space-section-x)]">
        <div ref={tabsRef} className="relative flex w-max gap-1 p-1 rounded-full border border-white/15 bg-white/[0.03]">
          <span ref={pillRef} className="absolute left-0 top-1 bottom-1 rounded-full bg-[#C0A062]" style={{ width: 0 }} aria-hidden="true" />
          {isLoading && <Shimmer className="h-11 w-[420px] rounded-full" />}
          {collections.map((c) => (
            <button
              key={c.key}
              data-key={c.key}
              type="button"
              onClick={() => onChange(c.key)}
              className={`relative z-10 gotham text-[14px] whitespace-nowrap rounded-full px-[clamp(14px,11.09px_+_0.777vw,24px)] h-11 transition-colors duration-300 cursor-pointer ${
                current?.key === c.key ? "text-black" : "text-white/70 hover:text-white"
              }`}
            >
              {c.label}
              <span className="ml-2 text-[11px] opacity-60">{c.items.length}</span>
            </button>
          ))}
        </div>
      </div>

      {isError && <p className="gotham text-white/60 mt-10">Packages are being refreshed — please check back in a moment.</p>}

      {/* Cards */}
      <div ref={cardsRef} className="flex flex-wrap gap-[clamp(16px,12.12px_+_1.036vw,32px)] mt-[var(--space-40)]">
        {isLoading &&
          Array.from({ length: 3 }).map((_, i) => (
            <Shimmer key={i} className="w-full md:w-[calc(50%-16px)] xl:w-[calc(33.333%-22px)] h-[560px]" />
          ))}
        {current?.items.map((p) => <PackageCard key={p.id} pkg={p} />)}
      </div>
    </section>
  );
}

function PackageCard({ pkg }: { pkg: Package }) {
  const [open, setOpen] = useState(false);
  const saving = parseFloat(pkg.services_total) - parseFloat(pkg.price);
  const includes = pkg.includes ?? [];
  const shown = open ? includes : includes.slice(0, 3);
  useRefreshOnChange(open); // the card grows, so later sections move

  return (
    <article className="pkg-card group w-full md:w-[calc(50%-16px)] xl:w-[calc(33.333%-22px)] flex flex-col rounded-[26px] overflow-hidden bg-[#F7F3EC] text-black">
      <div className="relative h-[clamp(200px,170.87px_+_7.767vw,320px)] overflow-hidden">
        {pkg.image && (
          <img src={pkg.image} alt={pkg.name} className="object-cover transition-transform duration-700 group-hover:scale-105" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <div className="absolute left-4 top-4 right-4 flex justify-between gap-2">
          {pkg.is_featured ? (
            <span className="gotham text-[11px] uppercase tracking-[0.18em] bg-[#C0A062] text-black rounded-full px-3 py-1.5 flex items-center gap-1.5">
              <Sparkles size={12} /> Most loved
            </span>
          ) : (
            <span />
          )}
          {saving > 0 && (
            <span className="gotham text-[11px] uppercase tracking-[0.18em] bg-white/90 text-black rounded-full px-3 py-1.5">
              Save {whole(saving)}
            </span>
          )}
        </div>
        <div className="absolute left-5 bottom-4 right-5 flex items-end justify-between text-white">
          <span className="valturin text-[length:clamp(30px,26.12px_+_1.036vw,46px)] leading-none">{whole(pkg.price)}</span>
          {pkg.duration_minutes > 0 && (
            <span className="gotham text-[13px] flex items-center gap-1.5 opacity-90">
              <Clock size={13} /> {durationLabel(pkg.duration_minutes)}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col flex-1 gap-3 p-[clamp(18px,15.09px_+_0.777vw,30px)]">
        <h4 className="valturin text-[length:clamp(22px,19.57px_+_0.647vw,32px)] leading-[1.1]">{pkg.name}</h4>
        {pkg.tagline && <p className="gotham text-[14px] text-[#9C6D51]">{pkg.tagline}</p>}

        {shown.length > 0 && (
          <ul className="flex flex-col gap-2 mt-1">
            {shown.map((item) => (
              <li key={item} className="flex gap-2.5 gotham text-[14px] leading-[1.55] text-black/75">
                <Check size={16} className="text-[#9C6D51] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
        {includes.length > 3 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="gotham text-[13px] text-black underline underline-offset-4 w-max cursor-pointer"
          >
            {open ? "Show less" : `+ ${includes.length - 3} more included`}
          </button>
        )}
        {includes.length === 0 && pkg.services.length > 0 && (
          <p className="gotham text-[14px] text-black/70">Includes: {pkg.services.map((s) => s.name).join(", ")}</p>
        )}
        {pkg.best_for && open && <p className="gotham text-[13px] text-black/55 leading-[1.6] italic">Best for: {pkg.best_for}</p>}

        <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-black/10">
          {saving > 0 ? (
            <span className="gotham text-[12px] text-black/50">
              <s>{whole(pkg.services_total)}</s> separately
            </span>
          ) : (
            <span />
          )}
          <Link
            href={`${BOOK_HREF}?package=${pkg.slug}`}
            className="gotham text-[13px] uppercase tracking-[0.15em] bg-black text-white rounded-full px-5 h-11 flex items-center hover:bg-[#9C6D51] transition-colors"
          >
            Book package
          </Link>
        </div>
      </div>
    </article>
  );
}
