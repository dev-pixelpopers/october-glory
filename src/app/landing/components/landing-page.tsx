"use client";

import { useState } from "react";
import LandingNav from "./landing-nav";
import LaunchHero from "./launch-hero";
import MarqueeBand from "./marquee-band";
import Manifesto from "./manifesto";
import StatsBand from "./stats-band";
import CategoryRail from "./category-rail";
import ServicesExplorer from "./services-explorer";
import CollectionsStack from "./collections-stack";
import PackagesShowcase from "./packages-showcase";
import VisitBuilder from "./visit-builder";
import ProcessJourney from "./process-journey";
import VideoReveal from "./video-reveal";
import TestimonialsMarquee from "./testimonials-marquee";
import PerksFan from "./perks-fan";
import VisitFaq from "./visit-faq";
import FinalCountdown from "./final-countdown";
import { scrollToId } from "./shared";

/**
 * Client shell for the pre-launch landing page. It owns the two selections
 * that sections share: a card in "The Menu" rail opens its family in the
 * services explorer, or its collection in the packages showcase.
 */
export default function LandingPage() {
  const [serviceSlug, setServiceSlug] = useState<string | null>(null);
  const [collection, setCollection] = useState<string | null>(null);

  return (
    <>
      <LandingNav />
      <main className="w-full overflow-x-clip">
        <LaunchHero />
        <MarqueeBand />
        <Manifesto />
        <StatsBand />
        <CategoryRail
          onPickServices={(slug) => {
            setServiceSlug(slug);
            scrollToId("services");
          }}
          onPickPackages={(key) => {
            setCollection(key);
            scrollToId("packages");
          }}
        />
        <ServicesExplorer activeSlug={serviceSlug} onChange={setServiceSlug} />
        <MarqueeBand tone="dark" />
        <CollectionsStack />
        <PackagesShowcase activeCollection={collection} onChange={setCollection} />
        <VisitBuilder />
        <ProcessJourney />
        <VideoReveal />
        <TestimonialsMarquee />
        <PerksFan />
        <VisitFaq />
        <FinalCountdown />
      </main>
    </>
  );
}
