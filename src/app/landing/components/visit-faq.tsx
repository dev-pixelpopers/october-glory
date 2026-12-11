"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { MapPin, Phone, Clock, Plus } from "lucide-react";
import { ADDRESS_LABEL, ArrowLink, MAP_HREF, PHONE_HREF, PHONE_LABEL, WIPE_OPEN, WIPE_X, fs } from "./shared";

const FAQS = [
  {
    q: "When does October Glory open?",
    a: "Our doors open on Tuesday, 19 January 2027. The countdown at the top of this page runs to the minute.",
  },
  {
    q: "Can I book before opening day?",
    a: "Yes — reserve your seat now. Choose a service or package, pick a specialist (or any available stylist) and a time, and your appointment is held for you.",
  },
  {
    q: "How are custom wig units priced?",
    a: "Custom units are priced at your consultation. Your stylist confirms the exact price with you before any work begins.",
  },
  {
    q: "How can I pay?",
    a: "Pay securely by card when you reserve, or choose to pay upon arrival at the salon.",
  },
  {
    q: "Do you take walk-ins?",
    a: "We work by appointment only, so every guest gets our full, unhurried attention. Booking ahead guarantees your chair.",
  },
  {
    q: "Is there a loyalty programme?",
    a: "Yes. Every completed booking earns Glory Points you can redeem on future visits, and approved social shout-outs earn a bonus on top.",
  },
];

const HOURS = [
  { day: "Mon – Fri", time: "10:00am – 3:00pm" },
  { day: "Saturday", time: "7:00am – 2:00pm" },
];

/**
 * Where to find us and the questions guests ask first. The accordion
 * re-measures the page after each toggle, since it changes the page height.
 */
export default function VisitFaq() {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(0);

  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>(".faq-item", sectionRef.current);
      gsap.set(items, { y: 30, opacity: 0 });
      gsap.set(infoRef.current, { clipPath: "inset(100% 0% 0% 0%)" });
      gsap
        .timeline({ scrollTrigger: { trigger: sectionRef.current, start: "top 80%", end: "top 15%", scrub: 1 } })
        .to(headRef.current, { clipPath: WIPE_OPEN, duration: 1 })
        .to(infoRef.current, { clipPath: WIPE_OPEN, duration: 1 }, "<0.2")
        .to(items, { y: 0, opacity: 1, stagger: 0.12, duration: 0.8 }, "<0.2");
    },
    { scope: sectionRef },
  );

  const toggle = (i: number) => {
    setOpen((cur) => (cur === i ? null : i));
    // After the height transition, re-measure everything below.
    window.setTimeout(() => ScrollTrigger.refresh(), 450);
  };

  return (
    <section ref={sectionRef} id="visit" className="relative bg-white px-[var(--space-section-x)] py-[var(--space-section-y)]">
      <div className="flex flex-col lg:flex-row gap-[var(--space-56)]">
        {/* Visit info */}
        <div className="lg:w-[40%] flex flex-col gap-[var(--space-32)]">
          <div ref={headRef} style={{ clipPath: WIPE_X }}>
            <h2 className={`andrea ${fs.script} text-black leading-[1.8]`}>Visit Us</h2>
            <h3 className={`valturin ${fs.accent} text-[#9C6D51] ml-[clamp(30px,13.01px_+_4.53vw,100px)] -mt-[clamp(4px,2.06px_+_0.518vw,12px)]`}>
              In Brooklyn
            </h3>
          </div>

          <div ref={infoRef} className="rounded-[26px] overflow-hidden bg-[#1B1B1B] text-white flex flex-col">
            <div className="relative h-[clamp(180px,155.73px_+_6.472vw,280px)] overflow-hidden">
              <img src="/images/salon-image.jpg" alt="Inside the October Glory salon" className="object-cover object-center" />
              <span className="absolute left-4 bottom-4 gotham text-[11px] uppercase tracking-[0.2em] bg-black/60 backdrop-blur px-3 py-1.5 rounded-full">
                By appointment only
              </span>
            </div>
            <div className="flex flex-col gap-5 p-[clamp(20px,16.12px_+_1.036vw,36px)]">
              <a href={MAP_HREF} target="_blank" rel="noopener noreferrer" className="flex gap-4 group">
                <MapPin size={20} className="text-[#C0A062] shrink-0 mt-0.5" />
                <span className="gotham text-[15px] leading-[1.6] group-hover:text-[#C0A062] transition-colors">{ADDRESS_LABEL}</span>
              </a>
              <a href={PHONE_HREF} className="flex gap-4 group">
                <Phone size={20} className="text-[#C0A062] shrink-0 mt-0.5" />
                <span className="gotham text-[15px] group-hover:text-[#C0A062] transition-colors">{PHONE_LABEL}</span>
              </a>
              <div className="flex gap-4">
                <Clock size={20} className="text-[#C0A062] shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1.5 flex-1">
                  {HOURS.map((h) => (
                    <div key={h.day} className="flex justify-between gap-4 gotham text-[15px]">
                      <span className="text-white/60">{h.day}</span>
                      <span>{h.time}</span>
                    </div>
                  ))}
                </div>
              </div>
              <ArrowLink href={MAP_HREF} external className="mt-2">
                Get directions
              </ArrowLink>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="flex-1 flex flex-col">
          <p className="gotham text-[12px] uppercase tracking-[0.3em] text-black/45 mb-[var(--space-16)]">Good to know</p>
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="faq-item border-b border-black/10">
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-6 py-[clamp(16px,13.09px_+_0.777vw,28px)] text-left cursor-pointer group"
                >
                  <span className="valturin text-[#000] text-[length:clamp(19px,17.06px_+_0.518vw,27px)] leading-[1.2] group-hover:text-[#9C6D51] transition-colors">
                    {f.q}
                  </span>
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-all duration-300 ${
                      isOpen ? "bg-black text-white border-black rotate-45" : "border-black/25 text-black"
                    }`}
                  >
                    <Plus size={16} />
                  </span>
                </button>
                <div className={`overflow-hidden transition-[max-height] duration-400 ease-in-out ${isOpen ? "max-h-[300px]" : "max-h-0"}`}>
                  <p className="gotham text-black/65 text-[15px] leading-[1.8] pb-[clamp(16px,13.09px_+_0.777vw,28px)] pr-12">{f.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
