import { ArrowRight, Terminal } from "lucide-react";
import { INSTALL_SCRIPT_CMD, REPO_URL } from "../data/siteData";
import { CopyButton } from "./CopyButton";
import { TerminalDemo } from "./TerminalDemo";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b" style={{ borderColor: "var(--border)" }}>
      {/* Subtle architectural grid backdrop */}
      <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      {/* Ambient soft radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 35% 40%, #39d0d8 0%, rgba(240,138,93,0.45) 45%, transparent 72%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pt-20">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left editorial column */}
          <div className="lg:col-span-5 lg:pt-6">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-medium"
              style={{
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--surface)",
                color: "var(--text-secondary)",
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--rust)" }}
                aria-hidden="true"
              />
              <span>Built in Rust · Edition 2024</span>
            </div>

            <h1
              className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:leading-[1.08]"
              style={{ color: "var(--text)" }}
            >
              Clean code trees,{" "}
              <span style={{ color: "var(--cyan)" }}>right-aligned</span> line counts.
            </h1>

            <p
              className="mt-5 text-base leading-relaxed sm:text-lg"
              style={{ color: "var(--text-muted)" }}
            >
              A fast Rust CLI that prints your repository without{" "}
              <code className="font-mono text-[0.92em]" style={{ color: "var(--text-secondary)" }}>
                node_modules
              </code>
              , lockfiles, or binary noise — complete with per-language LOC totals,
              optional LLM token estimates, and automatic file-size warnings.
            </p>

            {/* Primary one-line install pill */}
            <div className="mt-8">
              <div
                className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                <Terminal className="h-3.5 w-3.5" style={{ color: "var(--rust)" }} aria-hidden="true" />
                <span>Quick install (Linux &amp; macOS)</span>
              </div>

              <div
                className="flex items-center justify-between gap-2 rounded-xl border p-2 pl-3.5"
                style={{
                  backgroundColor: "var(--term-bg)",
                  borderColor: "var(--term-border)",
                  boxShadow: "0 10px 30px -12px rgba(0,0,0,0.45)",
                }}
              >
                <code className="terminal-scroll overflow-x-auto whitespace-nowrap font-mono text-xs sm:text-[12.5px]" style={{ color: "#e6edf3" }}>
                  <span style={{ color: "#4ad295" }}>$ </span>
                  {INSTALL_SCRIPT_CMD}
                </code>
                <CopyButton text={INSTALL_SCRIPT_CMD} variant="dark" />
              </div>
            </div>

            {/* CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#install"
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: "var(--cyan)",
                  color: "#071014",
                }}
              >
                <span>All install options</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors"
                style={{
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--surface)",
                  color: "var(--text)",
                }}
              >
                <span>View source</span>
              </a>
            </div>

            {/* Key semantic legend */}
            <dl
              className="mt-10 grid grid-cols-3 gap-4 border-t pt-6"
              style={{ borderColor: "var(--border)" }}
            >
              <div>
                <dt className="font-mono text-sm font-bold tabular-nums" style={{ color: "var(--green)" }}>
                  &le; 500
                </dt>
                <dd className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                  Healthy file
                </dd>
              </div>
              <div>
                <dt className="font-mono text-sm font-bold tabular-nums" style={{ color: "var(--yellow)" }}>
                  ▲ &gt; 500
                </dt>
                <dd className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                  Getting long
                </dd>
              </div>
              <div>
                <dt className="font-mono text-sm font-bold tabular-nums" style={{ color: "var(--red)" }}>
                  ● &gt; 1000
                </dt>
                <dd className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                  Split hint
                </dd>
              </div>
            </dl>
          </div>

          {/* Right interactive terminal */}
          <div className="lg:col-span-7">
            <TerminalDemo />
          </div>
        </div>
      </div>
    </section>
  );
}
