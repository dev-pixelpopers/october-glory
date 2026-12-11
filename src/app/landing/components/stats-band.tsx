"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useCategories, usePackages, useProducts, useServices } from "@/lib/api/hooks/catalog";
import { WIPE_OPEN, WIPE_X, fs } from "./shared";

/**
 * Four headline numbers counted straight from the live catalog, so they stay
 * true as the salon adds services, packages and units in the dashboard. When
 * the band comes into view the figures all count up together, once.
 */
export default function StatsBand() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const { data: services } = useServices();
  const { data: categories } = useCategories();
  const { data: packages } = usePackages();
  const { data: products } = useProducts("Wigs");

  const stats = [
    { value: services?.length ?? 0, label: "Signature services", note: "On the opening menu" },
    {
      value: categories?.filter((c) => c.kind === "services").length ?? 0,
      label: "Service families",
      note: "From silk press to treatments",
    },
    { value: packages?.length ?? 0, label: "Curated packages", note: "Maintenance, glorious & bridal" },
    { value: products?.length ?? 0, label: "Custom wig units", note: "In the Glory Collection" },
  ];
  const key = stats.map((s) => s.value).join("-");

  useGSAP(
    () => {
      const nums = gsap.utils.toArray<HTMLElement>(".stat-num", sectionRef.current);
      const cells = gsap.utils.toArray<HTMLElement>(".stat-cell", sectionRef.current);
      gsap.set(cells, { y: 60, opacity: 0 });

      // Not scrubbed: once the band is in view the whole thing plays through
      // on its own, and every number counts up together.
      const tl = gsap.timeline({
        scrollTrigger: { trigger: sectionRef.current, start: "top 70%", once: true },
      });
      tl.to(headRef.current, { clipPath: WIPE_OPEN, duration: 0.9, ease: "power2.inOut" })
        .to(cells, { y: 0, opacity: 1, stagger: 0.08, duration: 0.7, ease: "power2.out" }, "-=0.4")
        .addLabel("count", "-=0.5");

      nums.forEach((el) => {
        const target = Number(el.dataset.value ?? 0);
        const counter = { v: 0 };
        tl.to(
          counter,
          {
            v: target,
            duration: 1.8,
            ease: "power2.out",
            onUpdate: () => {
              el.textContent = String(Math.round(counter.v)).padStart(2, "0");
            },
          },
          "count",
        );
      });
    },
    { scope: sectionRef, dependencies: [key], revertOnUpdate: true },
  );

  return (
    <section
      ref={sectionRef}
      className="relative bg-[#151515] px-[var(--space-section-x)] py-[var(--space-section-y)] overflow-hidden"
    >
      <div ref={headRef} className="flex flex-col items-center text-center" style={{ clipPath: WIPE_X }}>
        <h2 className={`andrea ${fs.script} text-white leading-[1.8]`}>Opening Day</h2>
        <h3 className={`valturin ${fs.accent} text-[#C0A062] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>By The Numbers</h3>
      </div>

      <div className="flex flex-wrap justify-center mt-[var(--space-64)] border-t border-white/10">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`stat-cell w-1/2 lg:w-1/4 flex flex-col items-center text-center py-[var(--space-40)] px-[var(--space-16)] border-b lg:border-b-0 border-white/10 ${
              i % 2 === 0 ? "border-r" : "lg:border-r"
            } ${i === 3 ? "lg:border-r-0" : ""}`}
          >
            <span
              className="stat-num valturin text-[length:clamp(54px,35.56px_+_4.919vw,130px)] leading-none bg-gradient-to-b from-[#f1dcaa] to-[#9C6D51] bg-clip-text text-transparent tabular-nums"
              data-value={s.value}
            >
              00
            </span>
            <span className="gotham text-white text-[length:clamp(15px,14.27px_+_0.194vw,18px)] mt-[var(--space-16)] uppercase tracking-[0.2em]">
              {s.label}
            </span>
            <span className="gotham text-white/45 text-[13px] mt-2">{s.note}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
