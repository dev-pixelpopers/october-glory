"use client";

import React, { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { usePackages } from "@/lib/api/hooks/catalog";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const BOOKING_URL = "/dashboard/book";

// Used when a package has no image set in the dashboard, and while the API
// loads. Case-exact: the files are upper-case, and production is case-sensitive.
const FALLBACK_IMAGES = [
  "/images/GLORIOUS-PACKAGES-01.webp",
  "/images/GLORIOUS-PACKAGES-02.webp",
  "/images/GLORIOUS-PACKAGES-03.webp",
  "/images/GLORIOUS-PACKAGES-04.webp",
];

// Shown while the API loads. Names only: prices come from the database.
const FALLBACK_SERVICES: { name: string; slug: string; price?: string; image: string }[] = [
  { name: "GLORIOUS RODSET", slug: "glorious-rodset", image: FALLBACK_IMAGES[0] },
  { name: "GLORIOUS SILK PRESS", slug: "glorious-silk-press", image: FALLBACK_IMAGES[1] },
  { name: "GLORIOUS BOOST", slug: "glorious-boost", image: FALLBACK_IMAGES[2] },
  { name: "WIG PREP", slug: "wig-prep", image: FALLBACK_IMAGES[3] },
];

/** "230.00" -> "$230". */
function priceLabel(price: string): string {
  const n = parseFloat(price);
  return Number.isFinite(n) ? `$${n.toLocaleString("en-US")}` : price;
}

export default function GloriousPackagesGallery() {
  const { data: packages } = usePackages("glorious");

  const services =
    packages && packages.length > 0
      ? packages
          .filter((p) => p.is_active)
          .map((p, i) => ({
            name: p.name.toUpperCase(),
            slug: p.slug,
            price: priceLabel(p.price),
            image: p.image || FALLBACK_IMAGES[i % FALLBACK_IMAGES.length],
          }))
      : FALLBACK_SERVICES;

  const sectionRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>(".glorious-card", sectionRef.current);
      if (cards.length === 0) return;

      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (reduced) {
        gsap.set(cards, { opacity: 1, y: 0 });
        return;
      }

      cards.forEach((card, i) => {
        gsap.killTweensOf(card);

        const rect = card.getBoundingClientRect();
        const inView =
          typeof window !== "undefined" && rect.top < window.innerHeight * 0.95;

        if (inView) {
          gsap.fromTo(
            card,
            { y: 30, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.7,
              delay: (i % 4) * 0.08,
              ease: "power3.out",
            }
          );
        } else {
          gsap.fromTo(
            card,
            { y: 50, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.8,
              delay: (i % 4) * 0.1,
              ease: "power3.out",
              scrollTrigger: {
                trigger: card,
                start: "top 92%",
                toggleActions: "play none none none",
              },
            }
          );
        }
      });

      // Recalculate ScrollTrigger triggers for newly placed cards / rows
      ScrollTrigger.refresh();
    },
    {
      scope: sectionRef,
      dependencies: [services.map((s) => s.slug).join("|"), services.length],
    }
  );

  return (
    <section
      ref={sectionRef}
      className="relative w-full bg-[#1B1B1B] py-[var(--space-section-y)] px-[var(--space-section-x)]"
    >
      {/* Section Header */}
      <div className="text-center mb-[var(--space-64)]">
        <p className="gotham text-[#ccb884] text-[length:var(--fs-small)] tracking-[6px] uppercase mb-[var(--space-16)]">
          Our Signature Services
        </p>
        <h2 className="andrea text-white text-[length:var(--fs-h2)] leading-[1.1]">
          Curated For You
        </h2>
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-[var(--space-32)]">
        {services.map((service, index) => {
          const bookingHref = `/dashboard/book?package=${encodeURIComponent(
            service.slug ?? service.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")
          )}`;
          return (
            <Link
              key={service.name}
              href={bookingHref}
              className="glorious-card group relative rounded-[20px] overflow-hidden cursor-pointer block"
              style={{ opacity: 0 }}
            >
            {/* Image */}
            <div className="aspect-square overflow-hidden bg-[#2a2a2a]">
              <img
                src={service.image}
                alt={service.name}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
              />
            </div>

              {/* Price Badge */}
              {service.price && (
                <span className="absolute top-5 right-5 bg-[#ccb884] text-[#1B1B1B] gotham font-bold text-[14px] px-[var(--space-16)] py-2 rounded-full shadow-lg z-20">
                  {service.price}
                </span>
              )}

              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex flex-col justify-end p-[var(--space-24)] z-10 pointer-events-none">
                <h3 className="valturin text-white text-[length:var(--fs-h3)] mb-3 translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                  {service.name}
                </h3>

                <div className="inline-flex items-center gap-2 text-[#ccb884] gotham font-bold text-[14px] tracking-[2px] uppercase translate-y-4 group-hover:translate-y-0 transition-transform duration-500 delay-75 group-hover:text-white z-10">
                  <span>Book Package Now</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3"
                    />
                  </svg>
                </div>
              </div>

              {/* Default label bar (visible when not hovered, pointer-events-none so clicks hit the link) */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-[var(--space-20)] group-hover:opacity-0 transition-opacity duration-300 pointer-events-none z-0">
                <div className="flex items-center justify-between">
                  <h3 className="valturin text-white text-[length:clamp(18px,15.94px_+_0.882vw,26px)]">
                    {service.name}
                  </h3>
                  {service.price && (
                    <span className="gotham text-[#ccb884] text-[16px] font-medium">
                      {service.price}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
