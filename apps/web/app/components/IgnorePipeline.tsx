import { useState } from "react";
import { ArrowRight, Check, Filter, RotateCcw, X } from "lucide-react";
import { IGNORE_LAYERS, PIPELINE_SIM_FILES } from "../data/siteData";

const ACCENT_MAP = {
  cyan: { fg: "var(--cyan)", bg: "var(--cyan-soft)" },
  rust: { fg: "var(--rust)", bg: "var(--rust-soft)" },
  green: { fg: "var(--green)", bg: "var(--green-soft)" },
} as const;

export function IgnorePipeline() {
  const [filter, setFilter] = useState<"all" | "kept" | "dropped" | "rescued">("all");

  const visibleFiles =
    filter === "all"
      ? PIPELINE_SIM_FILES
      : PIPELINE_SIM_FILES.filter((f) => f.status === filter);

  return (
    <section
      className="border-b py-20 sm:py-24"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--cyan)" }}>
            3-Layer Ignore Pipeline
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--text)" }}>
            Signal first. Noise gone.
          </h2>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Every path flows through three composable gitignore layers — and{" "}
            <code className="font-mono text-[0.9em]" style={{ color: "var(--green)" }}>
              !pattern
            </code>{" "}
            in <code className="font-mono text-[0.9em]" style={{ color: "var(--text-secondary)" }}>.treeignore</code>{" "}
            can rescue anything hidden earlier.
          </p>
        </div>

        {/* 3 layer cards connected by arrows */}
        <div className="mt-10 grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-stretch">
          {IGNORE_LAYERS.map((layer, index) => {
            const colors = ACCENT_MAP[layer.accent];
            return (
              <div key={layer.step} className="contents">
                <div className="section-card flex flex-col justify-between rounded-xl p-5 sm:p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-md px-2 py-0.5 font-mono text-xs font-bold"
                        style={{ backgroundColor: colors.bg, color: colors.fg }}
                      >
                        LAYER {layer.step}
                      </span>
                      <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {layer.tag}
                      </span>
                    </div>

                    <h3 className="mt-4 font-mono text-xl font-bold" style={{ color: "var(--text)" }}>
                      {layer.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      {layer.description}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-1.5 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                    {layer.examples.map((ex) => {
                      const isUnignore = ex.startsWith("!");
                      return (
                        <code
                          key={ex}
                          className="rounded border px-2 py-0.5 font-mono text-[11px]"
                          style={{
                            borderColor: isUnignore ? "var(--green)" : "var(--border)",
                            backgroundColor: isUnignore ? "var(--green-soft)" : "var(--surface-elevated)",
                            color: isUnignore ? "var(--green)" : "var(--text-secondary)",
                          }}
                        >
                          {ex}
                        </code>
                      );
                    })}
                  </div>
                </div>

                {index < IGNORE_LAYERS.length - 1 && (
                  <div
                    className="hidden items-center justify-center lg:flex"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-5 w-5" style={{ color: "var(--text-muted)" }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Interactive pipeline filter preview */}
        <div
          className="mt-6 overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface-elevated)",
            }}
          >
            <div className="flex items-center gap-2 font-mono text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              <Filter className="h-3.5 w-3.5" style={{ color: "var(--cyan)" }} aria-hidden="true" />
              <span>Trace paths through the pipeline</span>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter pipeline paths">
              {(
                [
                  { id: "all", label: "All (8)" },
                  { id: "dropped", label: "Filtered (5)" },
                  { id: "rescued", label: "Rescued ! (2)" },
                  { id: "kept", label: "Kept (1)" },
                ] as const
              ).map((btn) => {
                const active = filter === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setFilter(btn.id)}
                    className="cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors"
                    style={{
                      borderColor: active ? "var(--cyan)" : "var(--border)",
                      backgroundColor: active ? "var(--cyan-soft)" : "var(--surface)",
                      color: active ? "var(--cyan)" : "var(--text-muted)",
                    }}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-px sm:grid-cols-2" style={{ backgroundColor: "var(--border)" }}>
            {visibleFiles.map((file) => {
              const isDropped = file.status === "dropped";
              const isRescued = file.status === "rescued";
              return (
                <div
                  key={file.path}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 font-mono text-xs sm:px-5"
                  style={{ backgroundColor: "var(--surface)" }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {isDropped ? (
                      <X className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--red)" }} aria-hidden="true" />
                    ) : isRescued ? (
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--green)" }} aria-hidden="true" />
                    ) : (
                      <Check className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--cyan)" }} aria-hidden="true" />
                    )}
                    <span
                      className={`truncate ${isDropped ? "line-through opacity-60" : ""}`}
                      style={{ color: isRescued ? "var(--green)" : "var(--text)" }}
                    >
                      {file.path}
                    </span>
                  </div>
                  <span
                    className="shrink-0 text-[11px]"
                    style={{
                      color: isRescued
                        ? "var(--green)"
                        : isDropped
                          ? "var(--text-muted)"
                          : "var(--cyan)",
                    }}
                  >
                    {file.reason}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
