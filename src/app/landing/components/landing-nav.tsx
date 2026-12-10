"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ShoppingBag, Heart } from "lucide-react";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";
import { BOOK_HREF, scrollToId } from "./shared";

export const NAV_LINKS = [
  { id: "story", label: "Our Story" },
  { id: "menu", label: "The Menu" },
  { id: "services", label: "Services" },
  { id: "collection", label: "Collection" },
  { id: "packages", label: "Packages" },
  { id: "journey", label: "Experience" },
  { id: "visit", label: "Visit" },
];

/**
 * The landing page's own header: logo, in-page anchors that light up for the
 * section in view, the bag / wishlist, and a gold scroll-progress hairline.
 * It turns solid once the hero has scrolled away.
 */
export default function LandingNav() {
  const barRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string>("");
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const { itemCount, openCart } = useCart();
  const { wishlistCount, openWishlist } = useWishlist();

  useGSAP(() => {
    // Fade the bar in with the hero, after the preloader lifts.
    gsap.set(barRef.current, { yPercent: -100, opacity: 0 });
    const show = () => gsap.to(barRef.current, { yPercent: 0, opacity: 1, duration: 0.8, ease: "power3.out" });
    if ((window as Window & { __preloaderDone?: boolean }).__preloaderDone) show();
    else window.addEventListener("preloader:done", show, { once: true });

    // Whole-page progress hairline.
    gsap.set(progressRef.current, { scaleX: 0, transformOrigin: "left center" });
    ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => gsap.set(progressRef.current, { scaleX: self.progress }),
    });

    // Solid background once past the first screen.
    ScrollTrigger.create({
      start: () => window.innerHeight * 0.6,
      end: "max",
      onToggle: (self) => setSolid(self.isActive),
    });

    // Active anchor: whichever section spans the middle of the viewport.
    NAV_LINKS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: "top center",
        end: "bottom center",
        onToggle: (self) => self.isActive && setActive(id),
      });
    });

    return () => window.removeEventListener("preloader:done", show);
  });

  // Escape closes the mobile panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    scrollToId(id);
  };

  const iconBtn =
    "relative w-[clamp(38px,36.54px_+_0.389vw,44px)] h-[clamp(38px,36.54px_+_0.389vw,44px)] rounded-full border border-[#cba660]/60 text-[#cba660] flex items-center justify-center transition-all duration-300 hover:bg-[#cba660] hover:text-white cursor-pointer";

  return (
    <div ref={barRef} className="fixed top-0 left-0 w-full z-[9000]">
      <div
        className={`w-full transition-colors duration-500 ${
          solid || open ? "bg-[#111111]/85 backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <div className="flex items-center justify-between gap-[var(--space-24)] px-[var(--space-section-x)] py-[clamp(10px,8.54px_+_0.389vw,16px)]">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="w-[clamp(120px,100.58px_+_5.178vw,200px)] h-[clamp(34px,30.12px_+_1.036vw,50px)] shrink-0 cursor-pointer"
            aria-label="October Glory — back to top"
          >
            <img
              src="/images/logo.svg"
              alt="October Glory"
              className={`object-contain object-left transition-all duration-500 ${solid || open ? "brightness-0 invert" : ""}`}
            />
          </button>

          <nav className="hidden xl:flex items-center gap-[clamp(14px,4.29px_+_1.036vw,30px)]" aria-label="Landing sections">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => go(link.id)}
                className={`gotham text-[15px] tracking-wide relative pb-1 cursor-pointer transition-colors duration-300 ${
                  active === link.id
                    ? "text-[#C0A062]"
                    : solid
                      ? "text-white/75 hover:text-white"
                      : "text-black/75 hover:text-black"
                }`}
              >
                {link.label}
                <span
                  className={`absolute left-0 bottom-0 h-px w-full bg-[#C0A062] origin-left transition-transform duration-500 ${
                    active === link.id ? "scale-x-100" : "scale-x-0"
                  }`}
                />
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-[clamp(8px,7.03px_+_0.259vw,12px)]">
            <button type="button" onClick={openWishlist} aria-label="View saved wishlist" className={`${iconBtn} hidden sm:flex`}>
              <Heart size={18} className={wishlistCount > 0 ? "fill-current" : ""} />
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#c0a062] text-black text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button type="button" onClick={openCart} aria-label="View shopping bag" className={iconBtn}>
              <ShoppingBag size={18} />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#c0a062] text-black text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </button>
            <Link
              href={BOOK_HREF}
              className="hidden md:flex gotham text-[15px] items-center rounded-full bg-[#C0A062] text-black px-[clamp(16px,13.09px_+_0.777vw,28px)] h-[clamp(38px,36.54px_+_0.389vw,44px)] hover:bg-white transition-colors duration-300"
            >
              Reserve Your Seat
            </Link>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? "Close sections menu" : "Open sections menu"}
              className={`xl:hidden flex flex-col justify-center gap-[5px] w-[clamp(38px,36.54px_+_0.389vw,44px)] h-[clamp(38px,36.54px_+_0.389vw,44px)] items-center cursor-pointer ${
                solid || open ? "text-white" : "text-black"
              }`}
            >
              <span className={`block w-6 h-[2px] bg-current transition-transform duration-300 ${open ? "translate-y-[7px] rotate-45" : ""}`} />
              <span className={`block w-6 h-[2px] bg-current transition-opacity duration-300 ${open ? "opacity-0" : ""}`} />
              <span className={`block w-6 h-[2px] bg-current transition-transform duration-300 ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
            </button>
          </div>
        </div>

        {/* Mobile / tablet panel */}
        <div
          className={`xl:hidden overflow-hidden transition-[max-height] duration-500 ease-in-out ${open ? "max-h-[80dvh]" : "max-h-0"}`}
        >
          <nav className="flex flex-col px-[var(--space-section-x)] pb-[var(--space-24)]" aria-label="Landing sections">
            {NAV_LINKS.map((link, i) => (
              <button
                key={link.id}
                type="button"
                onClick={() => go(link.id)}
                className={`flex items-baseline gap-4 py-3 border-b border-white/10 text-left cursor-pointer ${
                  active === link.id ? "text-[#C0A062]" : "text-white"
                }`}
              >
                <span className="gotham text-xs text-white/40">{String(i + 1).padStart(2, "0")}</span>
                <span className="valturin text-[26px] leading-none">{link.label}</span>
              </button>
            ))}
            <Link
              href={BOOK_HREF}
              className="md:hidden mt-[var(--space-24)] gotham text-[15px] flex items-center justify-center rounded-full bg-[#C0A062] text-black h-12"
            >
              Reserve Your Seat
            </Link>
          </nav>
        </div>
      </div>

      {/* Scroll progress hairline */}
      <div className="h-[2px] w-full bg-transparent">
        <div ref={progressRef} className="h-full w-full bg-gradient-to-r from-[#9C6D51] via-[#C0A062] to-[#f1dcaa]" />
      </div>
    </div>
  );
}
