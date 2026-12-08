"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useReveal } from "../service-detail/use-reveal";
import { tone as palette, type Tone } from "../service-detail/tone";
import { wigServicesPage } from "@/data/wig-services";
import type { Package } from "@/lib/api/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

type PackageCardItem = {
  key: string;
  label?: string;
  title: string;
  price?: string;
  body?: string;
  includes?: string[];
  equivalentTier?: string;
  featured?: boolean;
  cta: { label: string; href: string };
};

/** "200.00" -> "$200". Returns undefined when empty or zero. */
function formatPrice(price?: string | number): string | undefined {
  if (price === undefined || price === null || price === "") return undefined;
  const n = typeof price === "number" ? price : parseFloat(String(price));
  if (!Number.isFinite(n)) return String(price);
  return n > 0 ? `$${n.toLocaleString("en-US")}` : undefined;
}

function mapApiPackage(pack: Package, index: number): PackageCardItem {
  const hasIncludes = Array.isArray(pack.includes) && pack.includes.length > 0;
  return {
    key: String(pack.id || pack.slug || pack.name),
    label: pack.tagline ?? `Package ${index + 1}`,
    title: pack.name,
    price: formatPrice(pack.price),
    body: hasIncludes ? undefined : (pack.description ?? undefined),
    includes: hasIncludes ? pack.includes : undefined,
    featured: pack.is_featured,
    cta: {
      label: "Book Package",
      href: `/dashboard/book?package=${encodeURIComponent(pack.slug)}`,
    },
  };
}

/**
 * The three maintenance packages and the services bookable on their own.
 *
 * Both blocks are card grids with the same anatomy, so one component renders
 * either — `variant` only changes whether a card can carry the featured
 * treatment and how prominent the heading is.
 *
 * When `variant === "packages"`, live maintenance packages are loaded from the
 * backend (`collection=maintenance`) with SSR `initialPackages` support and a
 * graceful fallback to static `wigServicesPage.packages.items` if unavailable.
 */
export default function WigPackages({
  variant = "packages",
  tone = "dark",
  initialPackages,
}: {
  variant?: "packages" | "add-ons";
  tone?: Tone;
  initialPackages?: Package[];
}) {
  const isPackages = variant === "packages";
  const hasInitial = Boolean(initialPackages && initialPackages.length > 0);
  const [clientPackages, setClientPackages] = useState<Package[]>([]);
  const [hasFetched, setHasFetched] = useState<boolean>(false);

  useEffect(() => {
    if (!isPackages || hasInitial) return;

    let cancelled = false;

    async function loadPackages() {
      try {
        const res = await fetch(`${API_BASE}/packages?collection=maintenance`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!res.ok) return;

        const json = await res.json();
        const data: Package[] = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json)
          ? json
          : [];

        if (!cancelled) {
          setClientPackages(data);
        }
      } catch {
        // Fall back to static items when the API is unreachable.
      } finally {
        if (!cancelled) {
          setHasFetched(true);
        }
      }
    }

    void loadPackages();

    return () => {
      cancelled = true;
    };
  }, [isPackages, hasInitial]);

  const packages = hasInitial ? (initialPackages ?? []) : clientPackages;
  const isLoading = isPackages && !hasInitial && !hasFetched;

  const scope = useReveal<HTMLElement>([
    variant,
    packages.length,
    packages.map((p) => p.id).join("|"),
  ]);
  const c = palette[tone];
  const block = isPackages ? wigServicesPage.packages : wigServicesPage.addOns;

  const items: PackageCardItem[] = isPackages
    ? packages.length > 0
      ? packages.map(mapApiPackage)
      : wigServicesPage.packages.items.map((item) => ({
          key: item.title,
          label: item.label,
          title: item.title,
          body: item.body,
          equivalentTier: item.equivalentTier,
          featured: item.featured,
          cta: item.cta,
        }))
    : wigServicesPage.addOns.items.map((item) => ({
        key: item.title,
        title: item.title,
        body: item.body,
        cta: item.cta,
      }));

  return (
    <section
      ref={scope}
      className={`reveal-scope relative w-full ${c.section} py-[var(--space-section-y)] px-[var(--space-section-x)] overflow-hidden`}
    >
      <div className="relative z-10 max-w-[1400px] mx-auto">
        <div className="text-center max-w-[760px] mx-auto mb-[var(--space-64)]">
          <p
            data-reveal
            className={`gotham ${c.eyebrow} text-[length:var(--fs-small)] tracking-[6px] uppercase mb-[var(--space-20)]`}
          >
            {block.eyebrow}
          </p>
          <h2
            data-reveal
            data-reveal-delay="1"
            className={`valturin text-[length:var(--fs-h2)] leading-[1.2] ${c.heading}`}
          >
            {block.heading}
            <span className="andrea text-[#ccb884]"> {block.headingAccent}</span>
          </h2>
          <p
            data-reveal
            data-reveal-delay="2"
            className={`gotham text-[length:var(--fs-body)] leading-[1.8] ${c.body} font-light mt-[var(--space-24)]`}
          >
            {block.intro}
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--space-32)] items-stretch">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`flex flex-col rounded-[20px] border p-[var(--space-40)] ${c.cardBorder} ${c.card} animate-pulse`}
              >
                <div className="w-28 h-4 bg-white/10 rounded mb-4" />
                <div className="w-48 h-8 bg-white/10 rounded mb-4" />
                <div className="w-24 h-6 bg-white/10 rounded mb-6" />
                <div className="space-y-3">
                  <div className="w-full h-4 bg-white/5 rounded" />
                  <div className="w-5/6 h-4 bg-white/5 rounded" />
                  <div className="w-2/3 h-4 bg-white/5 rounded" />
                </div>
                <div className="mt-auto pt-10">
                  <div className="w-36 h-4 bg-white/10 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--space-32)] items-stretch">
            {items.map((item, i) => (
              <div
                key={item.key}
                data-reveal
                data-reveal-delay={String(3 + (i % 3))}
                className={`flex flex-col rounded-[20px] border p-[var(--space-40)] transition-colors duration-500 ${
                  item.featured
                    ? "border-[#ccb884] bg-[#ccb884]/[0.07]"
                    : `${c.cardBorder} ${c.card} hover:border-[#ccb884]/50`
                }`}
              >
                {item.label && (
                  <p
                    className={`gotham ${c.eyebrow} text-[length:var(--fs-small)] tracking-[4px] uppercase mb-[var(--space-16)]`}
                  >
                    {item.label}
                  </p>
                )}

                <h3
                  className={`valturin text-[length:clamp(20px,17.65px_+_0.988vw,28px)] leading-[1.3] ${c.bodyStrong} mb-[var(--space-16)]`}
                >
                  {item.title}
                </h3>

                {item.price && (
                  <p
                    className={`valturin text-[length:var(--fs-h3)] ${c.bodyStrong} mb-[var(--space-20)]`}
                  >
                    {item.price}
                  </p>
                )}

                {item.body && (
                  <p
                    className={`gotham text-[length:var(--fs-body)] leading-[1.8] ${c.body} font-light`}
                  >
                    {item.body}
                  </p>
                )}

                {item.includes && item.includes.length > 0 && (
                  <ul className="flex flex-col gap-[10px]">
                    {item.includes.map((line, idx) => (
                      <li
                        key={`${item.key}-${idx}`}
                        className={`gotham flex gap-[10px] text-[length:var(--fs-body)] leading-[1.7] ${c.body} font-light`}
                      >
                        <span aria-hidden="true" className="text-[#ccb884]">
                          ·
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {item.equivalentTier && (
                  <p
                    className={`gotham text-[length:var(--fs-small)] leading-[1.6] ${c.muted} mt-[var(--space-20)]`}
                  >
                    Listed as {item.equivalentTier} on the packages page.
                  </p>
                )}

                <Link
                  href={item.cta.href}
                  className="mt-auto pt-[var(--space-32)] inline-flex items-center gap-3 gotham text-[length:var(--fs-body)] text-[#ccb884] group"
                >
                  <span className="border-b border-transparent group-hover:border-[#ccb884] transition-colors duration-300">
                    {item.cta.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
