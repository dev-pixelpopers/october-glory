import Link from "next/link";
import { ADDRESS_LABEL, INSTAGRAM_HREF, MAP_HREF, PHONE_HREF, PHONE_LABEL } from "./shared";

/** A flex-only footer for the landing page (the site footer uses CSS grid). */
export default function LandingFooter() {
  return (
    <footer className="w-full bg-[#111111] p-[clamp(16px,8.23px_+_2.072vw,48px)] pt-0">
      <div className="bg-white rounded-[2rem] px-[clamp(20px,10.29px_+_2.59vw,60px)] pt-[clamp(40px,25.44px_+_3.883vw,100px)] pb-[clamp(20px,17.57px_+_0.648vw,30px)] flex flex-col gap-[var(--space-48)]">
        <div className="flex flex-col md:flex-row gap-[var(--space-40)] md:gap-0">
          <div className="md:w-1/3 flex flex-col gap-[var(--space-16)] md:pr-[var(--space-40)] md:border-r border-black/10">
            <div className="w-[clamp(150px,125.73px_+_6.472vw,250px)] h-[70px]">
              <img src="/images/logo.svg" alt="October Glory" className="object-contain object-left" />
            </div>
            <p className="gotham text-black/60 text-[15px] leading-[1.7] max-w-[320px]">
              Brooklyn&apos;s luxury boutique hair salon. Opening 19 January 2027.
            </p>
          </div>

          <div className="md:w-1/3 flex flex-col gap-3 md:px-[var(--space-40)] md:border-r border-black/10">
            <h3 className="gotham font-bold text-[#C0A062] text-[length:clamp(20px,19.03px_+_0.259vw,24px)]">Contact</h3>
            <a href={PHONE_HREF} className="gotham text-black/80 text-[16px] hover:text-[#9C6D51] transition-colors">
              {PHONE_LABEL}
            </a>
            <a href={MAP_HREF} target="_blank" rel="noopener noreferrer" className="gotham text-black/80 text-[16px] hover:text-[#9C6D51] transition-colors">
              {ADDRESS_LABEL}
            </a>
            <a href={INSTAGRAM_HREF} target="_blank" rel="noopener noreferrer" className="gotham text-black/80 text-[16px] hover:text-[#9C6D51] transition-colors">
              Instagram · @october_glory
            </a>
          </div>

          <div className="md:w-1/3 flex flex-col gap-3 md:pl-[var(--space-40)]">
            <h3 className="gotham font-bold text-[#C0A062] text-[length:clamp(20px,19.03px_+_0.259vw,24px)]">Opening Hours</h3>
            <div className="flex gap-5 gotham text-[16px]">
              <span className="text-black/80 w-20">Mon – Fri</span>
              <span className="text-black/60">10:00am – 3:00pm</span>
            </div>
            <div className="flex gap-5 gotham text-[16px]">
              <span className="text-black/80 w-20">Saturday</span>
              <span className="text-black/60">7:00am – 2:00pm</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-[var(--space-16)] pt-[var(--space-24)] border-t border-black/10">
          <p className="gotham text-black text-[15px]">© {new Date().getFullYear()} October Glory</p>
          <div className="flex gap-[var(--space-24)]">
            <Link href="/terms" className="gotham text-black/70 hover:text-[#C0A062] text-[15px] transition-colors">
              Terms
            </Link>
            <Link href="/privacy" className="gotham text-black/70 hover:text-[#C0A062] text-[15px] transition-colors">
              Privacy
            </Link>
            <Link href="/returns" className="gotham text-black/70 hover:text-[#C0A062] text-[15px] transition-colors">
              Returns
            </Link>
          </div>
          <div className="h-6 w-[260px]">
            <img src="/images/Payment-Logo.png" alt="Accepted payment methods" className="object-contain object-right" />
          </div>
        </div>
      </div>
    </footer>
  );
}
