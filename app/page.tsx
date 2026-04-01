import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { ModelsSection } from "@/components/landing/models-section";
import { PricingSection } from "@/components/landing/pricing-section";
import { Zap } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <ModelsSection />
        <PricingSection />
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" fill="currentColor" />
            <span className="font-semibold text-foreground">VibeCode</span>
            <span>· AI-powered app builder</span>
          </div>
          <p>© {new Date().getFullYear()} VibeCode. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
