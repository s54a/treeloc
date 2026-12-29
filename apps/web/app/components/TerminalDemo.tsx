import { useState } from "react";
import { TERMINAL_TABS, type TerminalTabId } from "../data/siteData";
import { CopyButton } from "./CopyButton";

const C = {
  text: "#e6edf3",
  dim: "#6c7a8d",
  cyan: "#39d0d8",
  green: "#4ad295",
  yellow: "#f0b849",
  red: "#f06565",
  rust: "#f08a5d",
};

function DefaultOutput() {
  return (
    <div className="whitespace-pre font-mono text-[12.5px] leading-[1.6] sm:text-[13px]">
      <div className="font-bold" style={{ color: C.text }}>my-app/</div>
      <div>
        <span style={{ color: C.dim }}>├── </span>
        <span className="font-semibold" style={{ color: C.cyan }}>src/</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   ├── </span>
        <span className="font-semibold" style={{ color: C.cyan }}>components/</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   │   ├── </span>
        <span style={{ color: C.yellow }}>Editor.tsx</span>
        <span>{"     "}</span>
        <span className="font-semibold" style={{ color: C.yellow }}>612  ▲</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   │   └── </span>
        <span style={{ color: C.text }}>Header.tsx</span>
        <span>{"      "}</span>
        <span style={{ color: C.green }}>84</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   ├── </span>
        <span className="font-semibold" style={{ color: C.cyan }}>lib/</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   │   └── </span>
        <span style={{ color: C.red }}>engine.ts</span>
        <span>{"     "}</span>
        <span className="font-semibold" style={{ color: C.red }}>1240  ●</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   └── </span>
        <span style={{ color: C.text }}>main.tsx</span>
        <span>{"            "}</span>
        <span style={{ color: C.green }}>28</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>├── </span>
        <span style={{ color: C.text }}>.gitignore</span>
        <span>{"              "}</span>
        <span style={{ color: C.green }}>10</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>└── </span>
        <span style={{ color: C.text }}>package.json</span>
        <span>{"            "}</span>
        <span style={{ color: C.green }}>34</span>
      </div>

      <div className="mt-4 font-bold" style={{ color: C.text }}>Languages</div>
      <div style={{ color: C.dim }}>────────────────────────────────</div>
      <div className="font-bold" style={{ color: C.text }}>Language    Files  Lines       %</div>
      <div>
        <span style={{ color: C.cyan }}>TypeScript</span>
        <span style={{ color: C.text }}>      1   1240  </span>
        <span style={{ color: C.dim }}> 61.8%</span>
      </div>
      <div>
        <span style={{ color: C.cyan }}>TSX       </span>
        <span style={{ color: C.text }}>      3    724  </span>
        <span style={{ color: C.dim }}> 36.1%</span>
      </div>
      <div>
        <span style={{ color: C.cyan }}>JSON      </span>
        <span style={{ color: C.text }}>      1     34  </span>
        <span style={{ color: C.dim }}>  1.7%</span>
      </div>
      <div>
        <span style={{ color: C.cyan }}>Ignore    </span>
        <span style={{ color: C.text }}>      1     10  </span>
        <span style={{ color: C.dim }}>  0.5%</span>
      </div>
      <div style={{ color: C.dim }}>────────────────────────────────</div>
      <div className="font-bold" style={{ color: C.text }}>Total           6   2008  100.0%</div>

      <div className="mt-4 font-bold" style={{ color: C.text }}>
        Size warnings (&gt;500 warn, &gt;1000 consider splitting)
      </div>
      <div>
        <span className="font-semibold" style={{ color: C.red }}>● </span>
        <span style={{ color: C.text }}>src/lib/engine.ts          </span>
        <span className="font-semibold" style={{ color: C.red }}>1240</span>
        <span style={{ color: C.dim }}>  (consider splitting)</span>
      </div>
      <div>
        <span className="font-semibold" style={{ color: C.yellow }}>▲ </span>
        <span style={{ color: C.text }}>src/components/Editor.tsx   </span>
        <span className="font-semibold" style={{ color: C.yellow }}>612</span>
        <span style={{ color: C.dim }}>  (getting long)</span>
      </div>

      <div className="mt-4 font-bold" style={{ color: C.text }}>
        Total: 6 files, 2008 lines
      </div>
    </div>
  );
}

function TotalsTokensOutput() {
  return (
    <div className="whitespace-pre font-mono text-[12.5px] leading-[1.6] sm:text-[13px]">
      <div className="font-bold" style={{ color: C.text }}>my-app/</div>
      <div>
        <span style={{ color: C.dim }}>├── </span>
        <span className="font-semibold" style={{ color: C.cyan }}>src/</span>
        <span style={{ color: C.dim }}>{"                  "}1964  ~15.6k</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   ├── </span>
        <span className="font-semibold" style={{ color: C.cyan }}>lib/</span>
        <span style={{ color: C.dim }}>{"              "}1240  ~9.92k</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   │   └── </span>
        <span style={{ color: C.red }}>engine.ts</span>
        <span>{"     "}</span>
        <span className="font-semibold" style={{ color: C.red }}>1240</span>
        <span style={{ color: C.dim }}>  ~9.92k</span>
        <span className="font-semibold" style={{ color: C.red }}>  ●</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   ├── </span>
        <span className="font-semibold" style={{ color: C.cyan }}>components/</span>
        <span style={{ color: C.dim }}>{"        "}696  ~5.43k</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   │   ├── </span>
        <span style={{ color: C.yellow }}>Editor.tsx</span>
        <span>{"     "}</span>
        <span className="font-semibold" style={{ color: C.yellow }}>612</span>
        <span style={{ color: C.dim }}>  ~4.80k</span>
        <span className="font-semibold" style={{ color: C.yellow }}>  ▲</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   │   └── </span>
        <span style={{ color: C.text }}>Header.tsx</span>
        <span>{"      "}</span>
        <span style={{ color: C.green }}>84</span>
        <span style={{ color: C.dim }}>    ~630</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>│   └── </span>
        <span style={{ color: C.text }}>main.tsx</span>
        <span>{"            "}</span>
        <span style={{ color: C.green }}>28</span>
        <span style={{ color: C.dim }}>    ~210</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>├── </span>
        <span style={{ color: C.text }}>package.json</span>
        <span>{"            "}</span>
        <span style={{ color: C.green }}>34</span>
        <span style={{ color: C.dim }}>    ~255</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>└── </span>
        <span style={{ color: C.text }}>.gitignore</span>
        <span>{"              "}</span>
        <span style={{ color: C.green }}>10</span>
        <span style={{ color: C.dim }}>     ~45</span>
      </div>

      <div className="mt-4 font-bold" style={{ color: C.text }}>Languages</div>
      <div style={{ color: C.dim }}>────────────────────────────────</div>
      <div className="font-bold" style={{ color: C.text }}>Language    Files  Lines       %</div>
      <div>
        <span style={{ color: C.cyan }}>TypeScript</span>
        <span style={{ color: C.text }}>      1   1240  </span>
        <span style={{ color: C.dim }}> 61.8%</span>
      </div>
      <div>
        <span style={{ color: C.cyan }}>TSX       </span>
        <span style={{ color: C.text }}>      3    724  </span>
        <span style={{ color: C.dim }}> 36.1%</span>
      </div>
      <div>
        <span style={{ color: C.cyan }}>JSON      </span>
        <span style={{ color: C.text }}>      1     34  </span>
        <span style={{ color: C.dim }}>  1.7%</span>
      </div>
      <div>
        <span style={{ color: C.cyan }}>Ignore    </span>
        <span style={{ color: C.text }}>      1     10  </span>
        <span style={{ color: C.dim }}>  0.5%</span>
      </div>
      <div style={{ color: C.dim }}>────────────────────────────────</div>
      <div className="font-bold" style={{ color: C.text }}>Total           6   2008  100.0%</div>

      <div className="mt-4 font-bold" style={{ color: C.text }}>
        Size warnings (&gt;500 warn, &gt;1000 consider splitting)
      </div>
      <div>
        <span className="font-semibold" style={{ color: C.red }}>● </span>
        <span style={{ color: C.text }}>src/lib/engine.ts          </span>
        <span className="font-semibold" style={{ color: C.red }}>1240</span>
        <span style={{ color: C.dim }}>  (consider splitting)</span>
      </div>
      <div>
        <span className="font-semibold" style={{ color: C.yellow }}>▲ </span>
        <span style={{ color: C.text }}>src/components/Editor.tsx   </span>
        <span className="font-semibold" style={{ color: C.yellow }}>612</span>
        <span style={{ color: C.dim }}>  (getting long)</span>
      </div>

      <div className="mt-4 font-bold" style={{ color: C.text }}>
        Total: 6 files, 2008 lines,{" "}
        <span style={{ color: C.cyan }}>~15.9k tokens</span>
      </div>
    </div>
  );
}

function MarkdownOutput() {
  return (
    <div className="whitespace-pre font-mono text-[12.5px] leading-[1.6] sm:text-[13px]">
      <div>
        <span className="font-bold" style={{ color: C.cyan }}># treeloc: </span>
        <span style={{ color: C.rust }}>`my-app`</span>
      </div>
      <div className="mt-3" style={{ color: C.dim }}>```text</div>
      <div style={{ color: C.text }}>my-app/</div>
      <div style={{ color: C.text }}>├── src/</div>
      <div style={{ color: C.text }}>│   ├── components/</div>
      <div style={{ color: C.text }}>│   │   ├── Editor.tsx     612  ▲</div>
      <div style={{ color: C.text }}>│   │   └── Header.tsx      84</div>
      <div style={{ color: C.text }}>│   ├── lib/</div>
      <div style={{ color: C.text }}>│   │   └── engine.ts     1240  ●</div>
      <div style={{ color: C.text }}>│   └── main.tsx            28</div>
      <div style={{ color: C.text }}>├── .gitignore              10</div>
      <div style={{ color: C.text }}>└── package.json            34</div>
      <div style={{ color: C.dim }}>```</div>

      <div className="mt-3 font-bold" style={{ color: C.cyan }}>## Languages</div>
      <div className="mt-2" style={{ color: C.dim }}>| Language | Files | Lines | % |</div>
      <div style={{ color: C.dim }}>| --- | ---: | ---: | ---: |</div>
      <div style={{ color: C.text }}>| TypeScript | 1 | 1240 | 61.8% |</div>
      <div style={{ color: C.text }}>| TSX | 3 | 724 | 36.1% |</div>
      <div style={{ color: C.text }}>| JSON | 1 | 34 | 1.7% |</div>
      <div style={{ color: C.text }}>| Ignore | 1 | 10 | 0.5% |</div>
      <div className="font-bold" style={{ color: C.text }}>| **Total** | **6** | **2008** | **100.0%** |</div>

      <div className="mt-3 font-bold" style={{ color: C.cyan }}>
        ## Size warnings (&gt;500 warn, &gt;1000 consider splitting)
      </div>
      <div className="mt-1">
        <span style={{ color: C.dim }}>- </span>
        <span style={{ color: C.red }}>● </span>
        <span style={{ color: C.rust }}>`src/lib/engine.ts`</span>
        <span style={{ color: C.text }}> — 1240 lines </span>
        <span style={{ color: C.dim }}>*(consider splitting)*</span>
      </div>
      <div>
        <span style={{ color: C.dim }}>- </span>
        <span style={{ color: C.yellow }}>▲ </span>
        <span style={{ color: C.rust }}>`src/components/Editor.tsx`</span>
        <span style={{ color: C.text }}> — 612 lines </span>
        <span style={{ color: C.dim }}>*(getting long)*</span>
      </div>

      <div className="mt-3" style={{ color: C.text }}>
        <strong>**Total:**</strong> 6 files, 2008 lines
      </div>
    </div>
  );
}

function JsonOutput() {
  const k = (name: string) => <span style={{ color: C.cyan }}>"{name}"</span>;
  const s = (val: string, color = C.green) => <span style={{ color }}>"{val}"</span>;
  const n = (val: number | string) => <span style={{ color: C.rust }}>{val}</span>;
  const p = (ch: string) => <span style={{ color: C.dim }}>{ch}</span>;

  return (
    <div className="whitespace-pre font-mono text-[12px] leading-[1.6] sm:text-[12.5px]">
      <div>{p("{")}</div>
      <div>  {k("root")}{p(": ")}{s("my-app")}{p(",")}</div>
      <div>  {k("total_files")}{p(": ")}{n(6)}{p(",")}</div>
      <div>  {k("total_lines")}{p(": ")}{n(2008)}{p(",")}</div>
      <div>  {k("binary_files_skipped")}{p(": ")}{n(0)}{p(",")}</div>
      <div>  {k("warn_threshold")}{p(": ")}{n(500)}{p(",")}</div>
      <div>  {k("large_threshold")}{p(": ")}{n(1000)}{p(",")}</div>
      <div>  {k("files")}{p(": [")}</div>
      <div>    {p("{")}</div>
      <div>      {k("path")}{p(": ")}{s("src/components/Editor.tsx")}{p(",")}</div>
      <div>      {k("lines")}{p(": ")}{n(612)}{p(",")}</div>
      <div>      {k("language")}{p(": ")}{s("TSX")}{p(",")}</div>
      <div>      {k("size")}{p(": ")}{s("warn", C.yellow)}</div>
      <div>    {p("},")}</div>
      <div>    {p("{")}</div>
      <div>      {k("path")}{p(": ")}{s("src/lib/engine.ts")}{p(",")}</div>
      <div>      {k("lines")}{p(": ")}{n(1240)}{p(",")}</div>
      <div>      {k("language")}{p(": ")}{s("TypeScript")}{p(",")}</div>
      <div>      {k("size")}{p(": ")}{s("large", C.red)}</div>
      <div>    {p("}")}</div>
      <div>  {p("],")}</div>
      <div>  {k("languages")}{p(": [")}</div>
      <div>    {p("{ ")}{k("language")}{p(": ")}{s("TypeScript")}{p(", ")}{k("files")}{p(": ")}{n(1)}{p(", ")}{k("lines")}{p(": ")}{n(1240)}{p(", ")}{k("percent")}{p(": ")}{n("61.8")}{p(" },")}</div>
      <div>    {p("{ ")}{k("language")}{p(": ")}{s("TSX")}{p(", ")}{k("files")}{p(": ")}{n(3)}{p(", ")}{k("lines")}{p(": ")}{n(724)}{p(", ")}{k("percent")}{p(": ")}{n("36.1")}{p(" },")}</div>
      <div>    {p("{ ")}{k("language")}{p(": ")}{s("JSON")}{p(", ")}{k("files")}{p(": ")}{n(1)}{p(", ")}{k("lines")}{p(": ")}{n(34)}{p(", ")}{k("percent")}{p(": ")}{n("1.7")}{p(" },")}</div>
      <div>    {p("{ ")}{k("language")}{p(": ")}{s("Ignore")}{p(", ")}{k("files")}{p(": ")}{n(1)}{p(", ")}{k("lines")}{p(": ")}{n(10)}{p(", ")}{k("percent")}{p(": ")}{n("0.5")}{p(" }")}</div>
      <div>  {p("]")}</div>
      <div>{p("}")}</div>
    </div>
  );
}

export function TerminalDemo() {
  const [activeId, setActiveId] = useState<TerminalTabId>("default");
  const activeTab = TERMINAL_TABS.find((t) => t.id === activeId) ?? TERMINAL_TABS[0];

  return (
    <div
      className="overflow-hidden rounded-xl border"
      style={{
        backgroundColor: "var(--term-bg)",
        borderColor: "var(--term-border)",
        boxShadow: "var(--term-shadow)",
      }}
    >
      {/* Window chrome */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          backgroundColor: "var(--term-header)",
          borderColor: "var(--term-border)",
        }}
      >
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#f06565", opacity: 0.85 }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#f0b849", opacity: 0.85 }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#4ad295", opacity: 0.85 }} />
          </div>
          <span className="ml-2 font-mono text-[11px]" style={{ color: "#8492a6" }}>
            ~/projects/my-app
          </span>
        </div>

        <CopyButton
          text={activeTab.plainText}
          label="Copy output"
          variant="dark"
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Output format examples"
        className="terminal-scroll flex overflow-x-auto border-b px-2 pt-1.5"
        style={{
          backgroundColor: "var(--term-header)",
          borderColor: "var(--term-border)",
        }}
      >
        {TERMINAL_TABS.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(tab.id)}
              className="relative shrink-0 cursor-pointer rounded-t-md px-3 py-1.5 font-mono text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#39d0d8]/60"
              style={{
                color: isActive ? "#e6edf3" : "#8492a6",
                backgroundColor: isActive ? "var(--term-bg)" : "transparent",
              }}
            >
              {tab.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px]"
                  style={{ backgroundColor: "#39d0d8" }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Command prompt line */}
      <div
        className="flex items-center gap-2 border-b px-4 py-2.5 font-mono text-xs sm:text-[13px]"
        style={{ borderColor: "rgba(255,255,255,0.06)", backgroundColor: "rgba(255,255,255,0.015)" }}
      >
        <span style={{ color: "#4ad295" }}>$</span>
        <span className="overflow-x-auto whitespace-nowrap" style={{ color: "#e6edf3" }}>
          {activeTab.command}
        </span>
      </div>

      {/* Terminal body */}
      <div
        role="tabpanel"
        className="terminal-scroll min-h-[410px] overflow-x-auto px-4 py-4 sm:px-5 sm:py-5"
      >
        {activeId === "default" && <DefaultOutput />}
        {activeId === "totals" && <TotalsTokensOutput />}
        {activeId === "md" && <MarkdownOutput />}
        {activeId === "json" && <JsonOutput />}
      </div>

      {/* Caption footer */}
      <div
        className="border-t px-4 py-2.5 font-mono text-[11px]"
        style={{
          borderColor: "rgba(255,255,255,0.06)",
          color: "#8492a6",
          backgroundColor: "rgba(255,255,255,0.015)",
        }}
      >
        {activeTab.description}
      </div>
    </div>
  );
}
