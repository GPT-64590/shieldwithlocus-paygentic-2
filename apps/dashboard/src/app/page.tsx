import { LandingNav } from "@/components/landing/landing-nav";
import { PageEdgeGuides } from "@/components/landing/page-edge-guides";
import { Hero } from "@/components/landing/hero";
import { ProductTiles } from "@/components/landing/product-tiles";
import { ProductStory } from "@/components/landing/product-story";
import { CoverageSection } from "@/components/landing/coverage-section";
import { FAQ } from "@/components/landing/faq";
import { FinalCTA } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";

export default function LandingPage() {
  return (
    <div className="relative">
      <PageEdgeGuides />
      <LandingNav />
      <div className="relative z-10">
        <Hero />
        <ProductTiles />
        <ProductStory />
        <CoverageSection />
        <FAQ />
        <FinalCTA />
        <Footer />
      </div>
    </div>
  );
}
