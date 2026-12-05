import { useAuth } from "@/hooks/useAuth";
import { useEffect, lazy } from "react";
import ScrollCoupleHero from "@/components/ScrollCoupleHero";
import ParallaxBackground from "@/components/ParallaxBackground";
import AnimatedFeatures from "@/components/AnimatedFeatures";
import CallToAction from "@/components/CallToAction";
import StructuredData from "@/components/StructuredData";
import LazySection from "@/components/LazySection";

// Lazy load below-the-fold components
const InteractiveMemoryDemo = lazy(() => import("@/components/InteractiveMemoryDemo"));
const Timeline = lazy(() => import("@/components/Timeline"));
// the last block: "Got questions?" + Explore FAQ + ways to get in touch (replaces the plain FAQSection line of text)
const ContactSection = lazy(() => import("@/components/ContactSection"));

const Index = () => {
  const { loading } = useAuth();

  // Enhanced SEO setup
  useEffect(() => {
    document.title = "CoupleConnect - Your Love Story Journal | Create Beautiful Memories Together";
    
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', 'Create, share and cherish your love story with CoupleConnect. A private journal for couples with timeline views, secure chat, mood tracking and more. Start preserving your beautiful memories today!');
    }

    // Add canonical URL
    const existingCanonical = document.querySelector('link[rel="canonical"]');
    if (existingCanonical) {
      existingCanonical.remove();
    }
    
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = window.location.origin + window.location.pathname;
    document.head.appendChild(canonical);

    return () => {
      // Cleanup canonical link on unmount
      const canonicalToRemove = document.querySelector('link[rel="canonical"]');
      if (canonicalToRemove) {
        canonicalToRemove.remove();
      }
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-primary/20 rounded-full animate-bounce"></div>
          <div className="text-primary font-serif text-lg animate-fade-in">Loading your love story...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-sunset min-h-screen bg-background text-foreground relative">
      <StructuredData />
      
      {/* Parallax Background */}
      <ParallaxBackground />
      
      {/* Scroll-driven hero. Lives outside .home-zoom (CSS zoom would shrink its 100svh stage). */}
      <div className="relative z-10">
        <ScrollCoupleHero />
      </div>

      {/* Main Content */}
      <main id="home-content" className="relative z-10 home-zoom">
        {/* Each section paints its own background so the page flows
            hero -> dusk -> peach -> cream -> sunset -> cream without seams. */}
        <AnimatedFeatures />

        <LazySection>
          <InteractiveMemoryDemo />
        </LazySection>

        <LazySection>
          <Timeline />
        </LazySection>

        <CallToAction />

        <LazySection>
          <ContactSection />
        </LazySection>
      </main>
    </div>
  );
};

export default Index;
