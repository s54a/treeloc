import {
  CLI_FLAGS,
  TOML_CONFIG_EXAMPLE,
  TREEIGNORE_EXAMPLE,
} from "../data/siteData";
import { CopyButton } from "./CopyButton";

function HighlightedTreeignore() {
  const lines = TREEIGNORE_EXAMPLE.split("\n");
  return (
    <pre className="terminal-scroll overflow-x-auto font-mono text-xs leading-[1.7] sm:text-[13px]">
      {lines.map((line, i) => {
        if (line.startsWith("#")) {
          return (
            <div key={i} style={{ color: "#6c7a8d" }}>
              {line}
            </div>
          );
        }
        if (line.startsWith("!")) {
          return (
            <div key={i} style={{ color: "#4ad295" }}>
              {line}
            </div>
          );
        }
        return (
          <div key={i} style={{ color: "#f08a5d" }}>
            {line || " "}
          </div>
        );
      })}
    </pre>
  );
}

function HighlightedToml() {
  const lines = TOML_CONFIG_EXAMPLE.split("\n");
  return (
    <pre className="terminal-scroll overflow-x-auto font-mono text-xs leading-[1.7] sm:text-[13px]">
      {lines.map((line, i) => {
        const eqIdx = line.indexOf(" = ");
        if (eqIdx === -1) return <div key={i}>{line}</div>;
        const key = line.slice(0, eqIdx);
        const rest = line.slice(eqIdx + 3);
        const hashIdx = rest.indexOf(" #");
        const val = hashIdx === -1 ? rest : rest.slice(0, hashIdx);
        const comment = hashIdx === -1 ? "" : rest.slice(hashIdx);
        const valColor =
          val.trim().startsWith('"') || val.trim().startsWith("[")
            ? "#4ad295"
            : val.trim() === "true" || val.trim() === "false"
              ? "#f0b849"
              : "#f08a5d";

        return (
          <div key={i}>
            <span style={{ color: "#39d0d8" }}>{key}</span>
            <span style={{ color: "#6c7a8d" }}> = </span>
            <span style={{ color: valColor }}>{val}</span>
            {comment && <span style={{ color: "#6c7a8d" }}>{comment}</span>}
          </div>
        );
      })}
    </pre>
  );
}

export function ConfigExamples() {
  return (
    <section
      id="config"
      className="scroll-mt-20 border-b py-20 sm:py-24"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--yellow)" }}>
            Configuration
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--text)" }}>
            Commit your repo defaults
          </h2>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Drop either file into your project root. Both are optional, and CLI flags
            always take precedence over <code className="font-mono text-[0.9em]" style={{ color: "var(--text-secondary)" }}>treeloc.toml</code>.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {/* .treeignore */}
          <div
            className="flex flex-col overflow-hidden rounded-xl border"
            style={{
              backgroundColor: "var(--code-bg)",
              borderColor: "var(--term-border)",
            }}
          >
            <div
              className="flex items-center justify-between gap-2 border-b px-4 py-2.5"
              style={{
                borderColor: "var(--term-border)",
                backgroundColor: "var(--term-header)",
              }}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold" style={{ color: "#e6edf3" }}>
                  .treeignore
                </span>
                <span className="font-mono text-[11px]" style={{ color: "#8492a6" }}>
                  root or nested
                </span>
              </div>
              <CopyButton text={TREEIGNORE_EXAMPLE} variant="dark" />
            </div>
            <div className="flex-1 p-4 sm:p-5">
              <HighlightedTreeignore />
            </div>
          </div>

          {/* treeloc.toml */}
          <div
            className="flex flex-col overflow-hidden rounded-xl border"
            style={{
              backgroundColor: "var(--code-bg)",
              borderColor: "var(--term-border)",
            }}
          >
            <div
              className="flex items-center justify-between gap-2 border-b px-4 py-2.5"
              style={{
                borderColor: "var(--term-border)",
                backgroundColor: "var(--term-header)",
              }}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold" style={{ color: "#e6edf3" }}>
                  treeloc.toml
                </span>
                <span className="font-mono text-[11px]" style={{ color: "#8492a6" }}>
                  strict TOML schema
                </span>
              </div>
              <CopyButton text={TOML_CONFIG_EXAMPLE} variant="dark" />
            </div>
            <div className="flex-1 p-4 sm:p-5">
              <HighlightedToml />
            </div>
          </div>
        </div>

        {/* Quick CLI flags strip */}
        <div
          className="mt-6 rounded-xl border p-5 sm:p-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="font-mono text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Handy CLI flags
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CLI_FLAGS.map((item) => (
              <div
                key={item.flag}
                className="rounded-lg border px-3 py-2.5"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface-elevated)",
                }}
              >
                <code className="block font-mono text-xs font-semibold" style={{ color: "var(--cyan)" }}>
                  {item.flag}
                </code>
                <span className="mt-1 block text-xs" style={{ color: "var(--text-muted)" }}>
                  {item.desc}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
