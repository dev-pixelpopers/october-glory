"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

// SSR-safe plugin registration (no `window` access at module eval on the server).
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

/**
 * Grand opening: Tuesday 19 January 2027, 10:00am in Brooklyn (EST, UTC-5).
 * The salon's weekday hours start at 10am (see the footer), so the doors
 * open with the first appointment slot of the day.
 */
export const LAUNCH_DATE = new Date("2027-02-01T10:00:00-05:00");
export const LAUNCH_LABEL = "01 · 02 · 2027";

export const BOOK_HREF = "/dashboard/book";
export const INSTAGRAM_HREF = "https://www.instagram.com/october_glory/";
export const PHONE_HREF = "tel:+17186141118";
export const PHONE_LABEL = "+1 (718)-614-1118";
export const MAP_HREF = "https://maps.app.goo.gl/8VKQg67rFqdjs9V19";
export const ADDRESS_LABEL = "1381 Bedford Avenue, Brooklyn, NY 11216";

/** Hidden states shared by every scroll reveal — the same wipes the homepage uses. */
export const WIPE_X = "inset(0% 100% 0% 0%)"; // wipes left -> right
export const WIPE_Y = "inset(100% 0% 0% 0%)"; // wipes bottom -> top
export const WIPE_OPEN = "inset(0% 0% 0% 0%)";

/** Fluid type sizes lifted from the homepage sections, so headings match. */
export const fs = {
  script: "text-[length:clamp(32px,17.92px_+_3.754vw,90px)]",
  accent: "text-[length:clamp(28px,18.78px_+_2.46vw,66px)]",
  body: "text-[length:clamp(16px,15.03px_+_0.259vw,20px)]",
  small: "text-[length:clamp(13px,12.27px_+_0.194vw,16px)]",
};

/* ------------------------------- Countdown ------------------------------- */

export type Countdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
};

const diff = (target: Date): Countdown => {
  const ms = Math.max(0, target.getTime() - Date.now());
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    done: ms === 0,
  };
};

/**
 * Live countdown to the launch. Returns null until mounted so the server
 * render and the first client render agree (no hydration mismatch).
 */
export function useCountdown(target: Date = LAUNCH_DATE): Countdown | null {
  const [value, setValue] = useState<Countdown | null>(null);
  useEffect(() => {
    const tick = () => setValue(diff(target));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [target]);
  return value;
}

export const pad = (n: number) => String(n).padStart(2, "0");

/* ----------------------------- ScrollTrigger ----------------------------- */

/**
 * Sections below an API-driven block move when its data arrives, so every
 * trigger's start/end must be re-measured. Call with anything that changes
 * when the content does (e.g. a list length).
 */
export function useRefreshOnChange(dep: unknown) {
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [dep]);
}

/**
 * Smooth-scroll to an in-page section by id. Waits a beat first: picking a
 * category re-renders a section, which triggers ScrollTrigger.refresh(), and a
 * refresh mid-scroll restores the old position and cancels the smooth scroll.
 */
export function scrollToId(id: string) {
  window.setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: "smooth" });
  }, 150);
}

/* --------------------------------- CTAs ---------------------------------- */

const ArrowIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    className="w-[clamp(18px,17.51px_+_0.13vw,20px)] h-[clamp(18px,17.51px_+_0.13vw,20px)]"
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
  </svg>
);

type ArrowLinkProps = {
  children: React.ReactNode;
  tone?: "light" | "dark";
  href?: string;
  onClick?: () => void;
  external?: boolean;
  className?: string;
};

/** The circle-arrow CTA from the homepage, as a link or a button. */
export function ArrowLink({ children, tone = "light", href, onClick, external, className = "" }: ArrowLinkProps) {
  const circle =
    tone === "light"
      ? "border-gray-400 text-gray-300 group-hover:bg-white group-hover:text-black"
      : "border-black text-[#000] group-hover:bg-black group-hover:text-white";
  const label = tone === "light" ? "text-white" : "text-black";

  const inner = (
    <>
      <span
        className={`w-[clamp(44px,43.03px_+_0.259vw,48px)] h-[clamp(44px,43.03px_+_0.259vw,48px)] shrink-0 rounded-full border flex items-center justify-center transition-colors duration-300 ${circle}`}
      >
        <ArrowIcon />
      </span>
      <span className={`gotham text-[length:clamp(17px,16.27px_+_0.194vw,20px)] ${label}`}>{children}</span>
    </>
  );

  const cls = `flex items-center gap-[clamp(10px,8.54px_+_0.389vw,16px)] group w-max cursor-pointer ${className}`;

  if (href) {
    return external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    ) : (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/** The pill "Book Your Visit" button from the homepage hero. */
export function PillButton({
  children,
  href,
  target,
  tone = "dark",
  className = "",
}: {
  children: React.ReactNode;
  href: string;
  target?: string;
  tone?: "dark" | "light" | "gold";
  className?: string;
}) {
  const tones = {
    dark: "border-black text-[#000] hover:bg-black hover:text-[#9C6D51]",
    light: "border-white text-[#fff] hover:bg-white hover:text-black",
    gold: "border-[#C0A062] bg-[#C0A062] text-[#000] hover:bg-transparent hover:text-[#C0A062]",
  };
  return (
    <Link
      href={href}
      target={target}
      className={`book-btn flex gap-[clamp(6px,5.03px_+_0.259vw,10px)] items-center border rounded-4xl py-[clamp(3px,2.76px_+_0.065vw,4px)] pl-[clamp(3px,2.51px_+_0.13vw,5px)] pr-[clamp(16px,13.81px_+_0.583vw,25px)] justify-center text-[length:clamp(15px,14.27px_+_0.194vw,18px)] gotham transition-colors duration-300 w-max ${tones[tone]} ${className}`}
    >
      <span className="btn-icon w-[clamp(34px,31.81px_+_0.583vw,43px)] h-[clamp(34px,31.81px_+_0.583vw,43px)] shrink-0">
        <img src="/images/btn-arrow.svg" alt="" className={tone === "light" ? "brightness-100" : ""} />
      </span>
      {children}
    </Link>
  );
}

/** Loading placeholder that keeps a card's footprint while the API answers. */
export function Shimmer({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-white/[0.06] ${className}`} />;
}
