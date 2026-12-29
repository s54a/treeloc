import {
  AlertTriangle,
  Cpu,
  FileCode2,
  FileJson2,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { FEATURES, type FeatureItem } from "../data/siteData";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  parallel: Cpu,
  warnings: AlertTriangle,
  tokens: Layers,
  ci: ShieldAlert,
  config: FileCode2,
  formats: FileJson2,
};

const ACCENT_STYLES: Record<FeatureItem["accent"], { color: string; bg: string }> = {
  cyan: { color: "var(--cyan)", bg: "var(--cyan-soft)" },
  green: { color: "var(--green)", bg: "var(--green-soft)" },
  yellow: { color: "var(--yellow)", bg: "var(--yellow-soft)" },
  red: { color: "var(--red)", bg: "var(--red-soft)" },
  rust: { color: "var(--rust)", bg: "var(--rust-soft)" },
};

export function FeatureGrid() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-b py-20 sm:py-24"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--bg-subtle)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--green)" }}>
            Features
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--text)" }}>
            Small binary. Serious auditing.
          </h2>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Designed for fast local checks, PR reviews, CI guardrails, and packing clean
            repository maps for LLM context windows.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = ICONS[feature.id] ?? Cpu;
            const accent = ACCENT_STYLES[feature.accent];
            return (
              <article
                key={feature.id}
                className="section-card flex flex-col justify-between rounded-xl p-6"
              >
                <div>
                  <div
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: accent.bg, color: accent.color }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <h3 className="mt-4 text-lg font-semibold" style={{ color: "var(--text)" }}>
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {feature.description}
                  </p>
                </div>

                <div
                  className="mt-5 border-t pt-3 font-mono text-xs"
                  style={{ borderColor: "var(--border)", color: accent.color }}
                >
                  {feature.detail}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
