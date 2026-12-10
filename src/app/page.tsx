import type { Metadata } from "next";
import LandingPage from "./landing/components/landing-page";
import LandingFooter from "./landing/components/landing-footer";
import "./landing/landing.css";

/**
 * Pre-launch homepage: the grand-opening landing page.
 * The full site homepage lives at /home (src/app/home/page.tsx) until the
 * launch on 19 January 2027 — swap it back here on launch day.
 */
export const metadata: Metadata = {
  title: "October Glory | Grand Opening 19 January 2027 — Brooklyn Luxury Hair Salon",
  description:
    "October Glory opens its doors in Brooklyn on 19 January 2027. Explore the full menu of silk presses, custom wigs, color, cuts, treatments and curated packages — and reserve your seat today.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "October Glory — The Doors Open 19.01.2027",
    description: "Brooklyn's luxury boutique hair salon. Explore the menu and reserve your seat.",
    images: ["/images/hero-girls.png"],
  },
};

export default function Home() {
  return (
    <div className="landing-app bg-[#1B1B1B] w-full">
      <LandingPage />
      <LandingFooter />
    </div>
  );
}
