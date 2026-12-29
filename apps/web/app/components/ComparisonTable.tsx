import { Check, Minus } from "lucide-react";
import { COMPARISON_ROWS, type CellState } from "../data/siteData";

function StatusCell({
  cell,
  highlight = false,
}: {
  cell: { state: CellState; label: string };
  highlight?: boolean;
}) {
  if (cell.state === "yes") {
    return (
      <span
        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold"
        style={{ color: highlight ? "var(--green)" : "var(--text-secondary)" }}
      >
        <Check className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--green)" }} aria-hidden="true" />
        <span>{cell.label}</span>
      </span>
    );
  }
  if (cell.state === "no") {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
        <Minus className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
        <span className="sr-only">No</span>
      </span>
    );
  }
  if (cell.state === "partial") {
    return (
      <span
        className="rounded-full border px-2 py-0.5 font-mono text-[11px]"
        style={{
          borderColor: "var(--border-strong)",
          color: "var(--yellow)",
          backgroundColor: "var(--yellow-soft)",
        }}
      >
        {cell.label}
      </span>
    );
  }
  return (
    <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
      {cell.label}
    </span>
  );
}

export function ComparisonTable() {
  return (
    <section
      id="compare"
      className="scroll-mt-20 border-b py-20 sm:py-24"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--bg-subtle)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--cyan)" }}>
            Compare
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--text)" }}>
            How treeloc fits in
          </h2>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Built for the gap between raw <code className="font-mono text-[0.9em]" style={{ color: "var(--text-secondary)" }}>tree</code>,
            aggregate LOC counters, and full LLM repo bundlers.
          </p>
        </div>

        <div
          className="mt-10 overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="terminal-scroll overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr
                  className="border-b"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-elevated)",
                  }}
                >
                  <th className="px-5 py-3.5 font-mono text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    Capability
                  </th>
                  <th
                    className="px-5 py-3.5 font-mono text-xs font-bold"
                    style={{
                      color: "var(--cyan)",
                      backgroundColor: "var(--cyan-soft)",
                    }}
                  >
                    treeloc
                  </th>
                  <th className="px-5 py-3.5 font-mono text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    treekei
                  </th>
                  <th className="px-5 py-3.5 font-mono text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    tokei / scc
                  </th>
                  <th className="px-5 py-3.5 font-mono text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    repomix
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr
                    key={row.feature}
                    className={idx < COMPARISON_ROWS.length - 1 ? "border-b" : ""}
                    style={{ borderColor: "var(--border)" }}
                  >
                    <td className="px-5 py-3.5 font-medium" style={{ color: "var(--text)" }}>
                      {row.feature}
                    </td>
                    <td
                      className="px-5 py-3.5"
                      style={{ backgroundColor: "var(--cyan-soft)" }}
                    >
                      <StatusCell cell={row.treeloc} highlight />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusCell cell={row.treekei} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusCell cell={row.tokei} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusCell cell={row.repomix} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
