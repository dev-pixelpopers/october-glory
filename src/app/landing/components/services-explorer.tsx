"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Search, Clock, X } from "lucide-react";
import { useCategories, useServices } from "@/lib/api/hooks/catalog";
import type { Service } from "@/lib/api/types";
import { durationLabel, isBookable, servicePriceLabel } from "@/lib/format";
import { BOOK_HREF, Shimmer, WIPE_OPEN, WIPE_X, fs, useRefreshOnChange } from "./shared";

type Props = {
  activeSlug: string | null;
  onChange: (slug: string) => void;
};

/**
 * The live service menu. Families on the left, their services (name,
 * duration, price — straight from the API) in the middle, and a preview of
 * whichever row you hover on the right. A search box looks across the whole
 * menu at once.
 */
export default function ServicesExplorer({ activeSlug, onChange }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [hovered, setHovered] = useState<Service | null>(null);

  const { data: categories } = useCategories();
  const { data: services, isLoading, isError } = useServices();

  const families = useMemo(
    () =>
      (categories ?? [])
        .filter((c) => c.kind === "services")
        .map((c) => ({ ...c, count: services?.filter((s) => s.category_id === c.id).length ?? 0 }))
        .filter((c) => !services || c.count > 0),
    [categories, services],
  );

  const current = families.find((f) => f.slug === activeSlug) ?? families[0];
  const q = query.trim().toLowerCase();

  const rows = useMemo(() => {
    if (!services) return [];
    if (q) {
      return services.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description?.toLowerCase().includes(q) ||
          s.category?.name.toLowerCase().includes(q),
      );
    }
    return current ? services.filter((s) => s.category_id === current.id) : [];
  }, [services, current, q]);

  const preview = hovered ?? rows[0] ?? null;

  // The list's height changes with the family / search, which moves every
  // section below — re-measure their triggers.
  useRefreshOnChange(rows.length);

  // A new family or search re-deals the rows.
  useEffect(() => {
    const items = listRef.current?.querySelectorAll("li");
    if (!items?.length) return;
    gsap.fromTo(items, { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.04, duration: 0.5, ease: "power2.out" });
    setHovered(null);
  }, [current?.id, q, services?.length]);

  // Scroll reveal, scrubbed like the homepage sections.
  useGSAP(
    () => {
      gsap.set(panelRef.current, { y: 80, opacity: 0 });
      gsap
        .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top 80%", end: "top 15%", scrub: 1 } })
        .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to(panelRef.current, { y: 0, opacity: 1, duration: 1 }, "<0.3");
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="services"
      className="relative bg-[#F7F3EC] px-[var(--space-section-x)] py-[var(--space-section-y)] overflow-hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-[var(--space-24)]">
        <div ref={headRef} style={{ clipPath: WIPE_X }}>
          <h2 className={`andrea ${fs.script} text-black leading-[1.8]`}>Explore</h2>
          <h3 className={`valturin ${fs.accent} text-[#9C6D51] ml-[clamp(30px,13.01px_+_4.53vw,100px)] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>
            Our Services
          </h3>
        </div>

        <label className="flex items-center gap-3 w-full lg:w-[380px] border-b border-black/25 focus-within:border-black pb-2 transition-colors">
          <Search size={18} className="text-black/50 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the menu — e.g. silk press, color, trim"
            className="gotham flex-1 bg-transparent outline-none text-[15px] text-black placeholder:text-black/40"
            aria-label="Search services"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="cursor-pointer text-black/50 hover:text-black">
              <X size={16} />
            </button>
          )}
        </label>
      </div>

      <div ref={panelRef} className="flex flex-col lg:flex-row gap-[var(--space-40)] mt-[var(--space-56)]">
        {/* Families */}
        <div className="lg:w-[24%] shrink-0">
          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 -mx-[var(--space-section-x)] px-[var(--space-section-x)] lg:mx-0 lg:px-0 [scrollbar-width:none]">
            {isLoading && Array.from({ length: 6 }).map((_, i) => <Shimmer key={i} className="h-12 min-w-[160px] bg-black/[0.06]" />)}
            {families.map((f) => {
              const on = !q && current?.id === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setQuery("");
                    onChange(f.slug);
                  }}
                  className={`group flex items-center justify-between gap-4 shrink-0 rounded-full lg:rounded-none border lg:border-x-0 lg:border-t-0 px-5 lg:px-0 py-3 lg:py-4 text-left cursor-pointer transition-colors duration-300 ${
                    on
                      ? // text-[#fff], not text-white: globals.css defines an unlayered
                        // .text-white that would beat lg:text-black.
                        "bg-black text-[#fff] lg:bg-transparent lg:text-black border-black lg:border-black"
                      : "border-black/15 text-black/55 hover:text-black"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`hidden lg:block h-px bg-[#9C6D51] transition-all duration-500 ${on ? "w-8" : "w-0 group-hover:w-4"}`}
                    />
                    <span className="valturin text-[length:clamp(17px,15.06px_+_0.518vw,25px)] whitespace-nowrap">{f.name}</span>
                  </span>
                  <span className="gotham text-[12px] opacity-60">{String(f.count).padStart(2, "0")}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Rows */}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between mb-[var(--space-16)]">
            <p className="gotham text-[13px] uppercase tracking-[0.25em] text-black/50">
              {q ? `${rows.length} result${rows.length === 1 ? "" : "s"} for “${query.trim()}”` : current?.description ?? " "}
            </p>
          </div>

          {isError && (
            <p className="gotham text-black/60 py-10">The menu is being refreshed — please check back in a moment.</p>
          )}
          {isLoading && (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Shimmer key={i} className="h-[72px] bg-black/[0.06]" />
              ))}
            </div>
          )}
          {!isLoading && !isError && rows.length === 0 && (
            <p className="gotham text-black/60 py-10">Nothing matches that yet — try another word, or ask us at your consultation.</p>
          )}

          <ul ref={listRef} className="flex flex-col">
            {rows.map((s) => (
              <li key={s.id}>
                <div
                  onMouseEnter={() => setHovered(s)}
                  onFocus={() => setHovered(s)}
                  className={`group flex items-center gap-[var(--space-16)] py-[clamp(14px,12.06px_+_0.518vw,22px)] border-b border-black/10 transition-colors duration-300 ${
                    preview?.id === s.id ? "lg:bg-black/[0.03]" : ""
                  }`}
                >
                  <div className="lg:hidden w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-black/5">
                    {s.image && <img src={s.image} alt="" className="object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-[var(--space-24)] lg:pl-3">
                    <div className="min-w-0">
                      <h4 className="valturin text-black text-[length:clamp(18px,16.06px_+_0.518vw,26px)] leading-[1.15]">{s.name}</h4>
                      <span className="gotham text-[13px] text-black/50 flex items-center gap-1.5 mt-1">
                        <Clock size={13} /> {durationLabel(s.duration_minutes)}
                        {q && s.category ? ` · ${s.category.name}` : ""}
                      </span>
                    </div>
                    <span
                      className={`gotham text-[length:clamp(15px,14.27px_+_0.194vw,18px)] whitespace-nowrap ${
                        isBookable(s) ? "text-black" : "text-black/45 italic"
                      }`}
                    >
                      {servicePriceLabel(s)}
                    </span>
                  </div>
                  {isBookable(s) ? (
                    <Link
                      href={s.slug ? `${BOOK_HREF}?service=${s.slug}` : BOOK_HREF}
                      aria-label={`Book ${s.name}`}
                      className="w-10 h-10 shrink-0 rounded-full border border-black/30 flex items-center justify-center text-[#000] transition-all duration-300 hover:bg-black hover:text-white group-hover:border-black -rotate-45 group-hover:rotate-0 lg:mr-3"
                    >
                      →
                    </Link>
                  ) : (
                    // Keeps the row aligned with its bookable neighbours.
                    <span aria-hidden="true" className="w-10 h-10 shrink-0 lg:mr-3" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Preview (desktop) */}
        <aside className="hidden lg:flex lg:w-[28%] shrink-0 flex-col">
          <div className="sticky top-[110px] flex flex-col gap-[var(--space-16)]">
            <div className="relative w-full aspect-[4/5] rounded-[24px] overflow-hidden bg-black/5">
              {preview?.image && (
                <img key={preview.id} src={preview.image} alt={preview.name} className="landing-fade-in object-cover" />
              )}
              {preview && (
                <span className="absolute left-4 top-4 gotham text-[12px] uppercase tracking-[0.2em] bg-white/85 backdrop-blur px-3 py-1.5 rounded-full text-black">
                  {preview.category?.name ?? current?.name}
                </span>
              )}
            </div>
            {preview && (
              <div key={`t-${preview.id}`} className="landing-fade-in">
                <h4 className="valturin text-black text-[28px] leading-[1.1]">{preview.name}</h4>
                {preview.description && <p className="gotham text-black/65 text-[15px] leading-[1.7] mt-2">{preview.description}</p>}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
