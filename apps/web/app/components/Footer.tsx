import { BrandMark } from "./BrandMark";
import {
  DOCS_ARCH_URL,
  DOCS_WALKTHROUGH_URL,
  INSTALL_SCRIPT_CMD,
  REPO_URL,
} from "../data/siteData";
import { CopyButton } from "./CopyButton";

export function Footer() {
  return (
    <footer className="py-12" style={{ backgroundColor: "var(--bg)" }}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          className="mb-10 flex flex-col items-start justify-between gap-4 rounded-xl border p-5 sm:flex-row sm:items-center sm:p-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div>
            <p className="font-mono text-sm font-semibold" style={{ color: "var(--text)" }}>
              Ready to audit your repo?
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              Zero runtime deps. Single native Rust binary.
            </p>
          </div>
          <div
            className="flex w-full items-center justify-between gap-2 rounded-lg border p-2 pl-3 sm:w-auto"
            style={{
              backgroundColor: "var(--code-bg)",
              borderColor: "var(--term-border)",
            }}
          >
            <code className="terminal-scroll overflow-x-auto whitespace-nowrap font-mono text-xs" style={{ color: "#e6edf3" }}>
              {INSTALL_SCRIPT_CMD}
            </code>
            <CopyButton text={INSTALL_SCRIPT_CMD} variant="dark" />
          </div>
        </div>

        <div
          className="flex flex-col items-start justify-between gap-6 border-t pt-8 sm:flex-row sm:items-center"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-6 w-6" />
            <span className="font-mono text-sm font-bold" style={{ color: "var(--text)" }}>
              treeloc
            </span>
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              · MIT License
            </span>
          </div>

          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            <a
              href="https://s54a.in"
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              s54a.in
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              GitHub
            </a>
            <a
              href={DOCS_ARCH_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              Architecture
            </a>
            <a
              href={DOCS_WALKTHROUGH_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              Rust Walkthrough
            </a>
            <a
              href={`${REPO_URL}/blob/main/LICENSE`}
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              MIT License
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
