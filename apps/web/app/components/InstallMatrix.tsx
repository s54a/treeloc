import { useState } from "react";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { INSTALL_METHODS, RELEASES_URL } from "../data/siteData";
import { CopyButton } from "./CopyButton";

export function InstallMatrix() {
  const [activeId, setActiveId] = useState(INSTALL_METHODS[0].id);
  const method =
    INSTALL_METHODS.find((m) => m.id === activeId) ?? INSTALL_METHODS[0];

  return (
    <section
      id="install"
      className="scroll-mt-20 border-b py-20 sm:py-24"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--bg-subtle)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--rust)" }}>
            Install
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--text)" }}>
            Install your way
          </h2>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Start with the shell script or Cargo today. Prebuilt packages for npm/bunx,
            Debian/Ubuntu, Homebrew, and VS Code / Open VSX follow on the tagged release.
          </p>
        </div>

        <div
          className="mt-10 overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          {/* Tab strip */}
          <div
            role="tablist"
            aria-label="Installation methods"
            className="terminal-scroll flex overflow-x-auto border-b"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface-elevated)",
            }}
          >
            {INSTALL_METHODS.map((item) => {
              const isActive = item.id === activeId;
              const isReady = item.status === "ready";
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveId(item.id)}
                  className="relative flex shrink-0 cursor-pointer items-center gap-2 border-r px-4 py-3 font-mono text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#39d0d8]/60 sm:text-[13px]"
                  style={{
                    borderColor: "var(--border)",
                    color: isActive ? "var(--text)" : "var(--text-muted)",
                    backgroundColor: isActive ? "var(--surface)" : "transparent",
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: isReady ? "var(--green)" : "var(--yellow)",
                    }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px]"
                      style={{ backgroundColor: "var(--cyan)" }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active panel */}
          <div role="tabpanel" className="p-5 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-xl font-semibold" style={{ color: "var(--text)" }}>
                    {method.label}
                  </h3>
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium"
                    style={
                      method.status === "ready"
                        ? {
                            borderColor: "var(--green)",
                            backgroundColor: "var(--green-soft)",
                            color: "var(--green)",
                          }
                        : {
                            borderColor: "var(--yellow)",
                            backgroundColor: "var(--yellow-soft)",
                            color: "var(--yellow)",
                          }
                    }
                  >
                    {method.status === "ready" ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3 w-3" aria-hidden="true" />
                    )}
                    {method.statusLabel}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed sm:text-[15px]" style={{ color: "var(--text-muted)" }}>
                  {method.summary}
                </p>
              </div>

              {method.id === "script" && (
                <div
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px]"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-elevated)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--green)" }} aria-hidden="true" />
                  SHA-256 verified
                </div>
              )}
            </div>

            <div className="mt-6 space-y-4">
              {method.commands.map((cmd, idx) => (
                <div key={idx}>
                  {cmd.label && (
                    <div
                      className="mb-1.5 font-mono text-[11px] uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {cmd.label}
                    </div>
                  )}
                  <div
                    className="flex items-start justify-between gap-3 rounded-lg border p-3.5 sm:px-4"
                    style={{
                      backgroundColor: "var(--code-bg)",
                      borderColor: "var(--term-border)",
                    }}
                  >
                    <pre className="terminal-scroll overflow-x-auto font-mono text-xs leading-relaxed sm:text-[13px]" style={{ color: "#e6edf3" }}>
                      <code>{cmd.code}</code>
                    </pre>
                    <CopyButton text={cmd.code} variant="dark" />
                  </div>
                </div>
              ))}
            </div>

            <div
              className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
            >
              <span>{method.note}</span>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="font-mono font-medium underline decoration-[#39d0d8]/50 underline-offset-4 hover:opacity-80"
                style={{ color: "var(--cyan)" }}
              >
                GitHub Releases →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
