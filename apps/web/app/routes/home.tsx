import type { Route } from "./+types/home";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { VisualShowcase } from "../components/VisualShowcase";
import { InstallMatrix } from "../components/InstallMatrix";
import { IgnorePipeline } from "../components/IgnorePipeline";
import { FeatureGrid } from "../components/FeatureGrid";
import { ConfigExamples } from "../components/ConfigExamples";
import { ComparisonTable } from "../components/ComparisonTable";
import { Footer } from "../components/Footer";
import { SITE_URL } from "../data/siteData";

export function meta(_args: Route.MetaArgs) {
  const title = "treeloc — Clean code trees, right-aligned line counts";
  const description =
    "Fast Rust CLI that prints clean code-only directory trees with right-aligned line counts, per-language LOC totals, 3-layer ignores, LLM token estimates, and automatic file-size warnings.";

  return [
    { title },
    { name: "description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:url", content: SITE_URL },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Hero />
        <VisualShowcase />
        <InstallMatrix />
        <IgnorePipeline />
        <FeatureGrid />
        <ConfigExamples />
        <ComparisonTable />
      </main>
      <Footer />
    </div>
  );
}
