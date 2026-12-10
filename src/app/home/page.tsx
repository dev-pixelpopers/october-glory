import Header from "../components/header";
import HeroSection from "../components/hero-section";
import WelcomeSection from "../components/about-section";
import OfferSection from "../components/services";
import GloryExperience from "../components/video-section";
import CollectionsSection from "../components/collections-section";
import ConfidenceJourneySection from "../components/confidance-section";
import PerfectSection from "../components/perfect-section";
import GuidebookSection from "../components/guide-section";
import TestimonialSlider from "../components/testimonial-slider";
import InstagramSection from "../components/instagram-section";
import Footer from "../components/footer";

export const metadata = {
  title: "October Glory | More Than a Salon — Luxury Hair Experience",
  description:
    "Reserve your seat at October Glory: natural styles, silk presses, weaves and extensions, treatments and color by expert stylists.",
  // Pre-launch: the grand-opening landing page owns "/". This full homepage
  // stays reachable at /home (kept out of search) until launch on
  // 19 January 2027, when it moves back to src/app/page.tsx.
  alternates: { canonical: "/home" },
  robots: { index: false, follow: true },
};

export default function Home() {
  return (
    <div className="main-app bg-[#1B1B1B]">
      <Header />
      <HeroSection />

      <WelcomeSection />

      <OfferSection />

      <GloryExperience />

      <CollectionsSection />

      <ConfidenceJourneySection />

      <PerfectSection />

      <GuidebookSection />

      <TestimonialSlider />

      <InstagramSection />

      <Footer />

    </div>
  );
}
