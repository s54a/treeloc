export const REPO_URL = "https://github.com/s54a/treeloc";
export const RELEASES_URL = "https://github.com/s54a/treeloc/releases";
export const SITE_URL = "https://treeloc.s54a.in";
export const INSTALL_SCRIPT_CMD = "curl -fsSL https://treeloc.s54a.in/install.sh | sh";
export const DOCS_ARCH_URL = `${REPO_URL}/blob/main/docs/ARCHITECTURE.md`;
export const DOCS_WALKTHROUGH_URL = `${REPO_URL}/blob/main/docs/WALKTHROUGH.md`;

export type TerminalTabId = "default" | "totals" | "md" | "json";

export interface TerminalTab {
  id: TerminalTabId;
  label: string;
  command: string;
  description: string;
  plainText: string;
}

export const TERMINAL_TABS: TerminalTab[] = [
  {
    id: "default",
    label: "Default",
    command: "treeloc",
    description: "Clean code-only tree, right-aligned line counts, language summary, and two-tier warnings.",
    plainText: `my-app/
├── src/
│   ├── components/
│   │   ├── Editor.tsx     612  ▲
│   │   └── Header.tsx      84
│   ├── lib/
│   │   └── engine.ts     1240  ●
│   └── main.tsx            28
├── .gitignore              10
└── package.json            34

Languages
────────────────────────────────
Language    Files  Lines       %
TypeScript      1   1240   61.8%
TSX             3    724   36.1%
JSON            1     34    1.7%
Ignore          1     10    0.5%
────────────────────────────────
Total           6   2008  100.0%

Size warnings (>500 warn, >1000 consider splitting)
● src/lib/engine.ts          1240  (consider splitting)
▲ src/components/Editor.tsx   612  (getting long)

Total: 6 files, 2008 lines`,
  },
  {
    id: "totals",
    label: "--dir-totals --tokens",
    command: "treeloc --dir-totals --tokens --sort lines",
    description: "Roll up lines and approximate LLM token counts (~bytes / 4) per folder, sorted largest first.",
    plainText: `my-app/
├── src/                  1964  ~15.6k
│   ├── lib/              1240  ~9.92k
│   │   └── engine.ts     1240  ~9.92k  ●
│   ├── components/        696  ~5.43k
│   │   ├── Editor.tsx     612  ~4.80k  ▲
│   │   └── Header.tsx      84    ~630
│   └── main.tsx            28    ~210
├── package.json            34    ~255
└── .gitignore              10     ~45

Languages
────────────────────────────────
Language    Files  Lines       %
TypeScript      1   1240   61.8%
TSX             3    724   36.1%
JSON            1     34    1.7%
Ignore          1     10    0.5%
────────────────────────────────
Total           6   2008  100.0%

Size warnings (>500 warn, >1000 consider splitting)
● src/lib/engine.ts          1240  (consider splitting)
▲ src/components/Editor.tsx   612  (getting long)

Total: 6 files, 2008 lines, ~15.9k tokens`,
  },
  {
    id: "md",
    label: "--format md",
    command: "treeloc --format md",
    description: "Drop-in Markdown report ready for pull requests, RFCs, or LLM context windows.",
    plainText: `# treeloc: \`my-app\`

\`\`\`text
my-app/
├── src/
│   ├── components/
│   │   ├── Editor.tsx     612  ▲
│   │   └── Header.tsx      84
│   ├── lib/
│   │   └── engine.ts     1240  ●
│   └── main.tsx            28
├── .gitignore              10
└── package.json            34
\`\`\`

## Languages

| Language | Files | Lines | % |
| --- | ---: | ---: | ---: |
| TypeScript | 1 | 1240 | 61.8% |
| TSX | 3 | 724 | 36.1% |
| JSON | 1 | 34 | 1.7% |
| Ignore | 1 | 10 | 0.5% |
| **Total** | **6** | **2008** | **100.0%** |

## Size warnings (>500 warn, >1000 consider splitting)

- ● \`src/lib/engine.ts\` — 1240 lines *(consider splitting)*
- ▲ \`src/components/Editor.tsx\` — 612 lines *(getting long)*

**Total:** 6 files, 2008 lines`,
  },
  {
    id: "json",
    label: "--format json",
    command: "treeloc --format json",
    description: "Structured JSON output with size tiers and thresholds for CI scripts and dashboards.",
    plainText: `{
  "root": "my-app",
  "total_files": 6,
  "total_lines": 2008,
  "binary_files_skipped": 0,
  "warn_threshold": 500,
  "large_threshold": 1000,
  "files": [
    {
      "path": "src/components/Editor.tsx",
      "lines": 612,
      "language": "TSX",
      "size": "warn"
    },
    {
      "path": "src/lib/engine.ts",
      "lines": 1240,
      "language": "TypeScript",
      "size": "large"
    }
  ],
  "languages": [
    { "language": "TypeScript", "files": 1, "lines": 1240, "percent": 61.8 },
    { "language": "TSX", "files": 3, "lines": 724, "percent": 36.1 },
    { "language": "JSON", "files": 1, "lines": 34, "percent": 1.7 },
    { "language": "Ignore", "files": 1, "lines": 10, "percent": 0.5 }
  ]
}`,
  },
];

export type InstallStatus = "ready" | "release";

export interface InstallMethod {
  id: string;
  label: string;
  status: InstallStatus;
  statusLabel: string;
  summary: string;
  commands: {
    label?: string;
    code: string;
  }[];
  note: string;
}

export const INSTALL_METHODS: InstallMethod[] = [
  {
    id: "script",
    label: "Install Script",
    status: "ready",
    statusLabel: "Ready",
    summary:
      "POSIX shell installer for Linux (x86_64 / aarch64) and macOS (x86_64 / arm64). Verifies SHA-256 checksums before installing.",
    commands: [
      {
        label: "Latest release",
        code: INSTALL_SCRIPT_CMD,
      },
      {
        label: "Pin version or custom directory",
        code: "TREELOC_VERSION=v0.1.0 TREELOC_INSTALL_DIR=~/.local/bin \\\n  curl -fsSL https://treeloc.s54a.in/install.sh | sh",
      },
    ],
    note: "Fetches release tarballs built by GitHub Actions once a v* tag is pushed. Defaults to /usr/local/bin if writable, otherwise ~/.local/bin.",
  },
  {
    id: "cargo",
    label: "Cargo",
    status: "ready",
    statusLabel: "Ready now",
    summary:
      "Build directly from source with Rust (edition 2024). Minimal dependency tree: clap, ignore, serde, serde_json, toml.",
    commands: [
      {
        label: "From GitHub",
        code: "cargo install --git https://github.com/s54a/treeloc",
      },
      {
        label: "From a local clone",
        code: "cargo install --path .",
      },
    ],
    note: "crates.io publishing (`cargo install treeloc`) will follow the first tagged release.",
  },
  {
    id: "npm",
    label: "npm / bunx",
    status: "release",
    statusLabel: "On release tag",
    summary:
      "Zero-config JS wrapper package that downloads the matching prebuilt Rust binary for your platform.",
    commands: [
      {
        label: "Run without installing",
        code: "bunx treeloc\n# or\nnpx treeloc",
      },
      {
        label: "Install globally",
        code: "npm install -g treeloc",
      },
    ],
    note: "Package publishing to npm is wired to activate on the first v* release tag.",
  },
  {
    id: "deb",
    label: "Linux (.deb)",
    status: "release",
    statusLabel: "On release tag",
    summary:
      "Debian and Ubuntu packages for x86_64 and aarch64, packaged via cargo-deb alongside SHA-256 checksums.",
    commands: [
      {
        label: "Download & install with apt",
        code: "curl -fsSLO https://github.com/s54a/treeloc/releases/download/v0.1.0/treeloc_0.1.0-1_amd64.deb\nsudo apt install ./treeloc_0.1.0-1_amd64.deb",
      },
    ],
    note: "Both amd64 and arm64 .deb artifacts are built automatically in .github/workflows/release.yml.",
  },
  {
    id: "homebrew",
    label: "Homebrew",
    status: "release",
    statusLabel: "On release tag",
    summary:
      "Native Homebrew tap formula for macOS and Linux developers who prefer brew updates.",
    commands: [
      {
        label: "Install via tap",
        code: "brew install s54a/tap/treeloc",
      },
    ],
    note: "Tap formula will be published automatically after the initial GitHub Release is tagged.",
  },
  {
    id: "vscode",
    label: "VS Code / Open VSX",
    status: "release",
    statusLabel: "On release tag",
    summary:
      "Thin editor extension bringing treeloc tree views and size warnings to VS Code, Cursor, VSCodium, and Windsurf.",
    commands: [
      {
        label: "VS Code CLI",
        code: "code --install-extension s54a.treeloc",
      },
    ],
    note: "Planned for both VS Code Marketplace and Open VSX Registry after v0.1.0 ships.",
  },
];

export const IGNORE_LAYERS = [
  {
    step: "01",
    title: ".gitignore",
    tag: "Root + nested",
    accent: "cyan" as const,
    description:
      "Honors root and nested .gitignore files using standard gitignore syntax — even outside a Git repository.",
    examples: ["target/", ".env.local", "dist/", "*.log"],
  },
  {
    step: "02",
    title: "Smart Defaults",
    tag: "--no-defaults to skip",
    accent: "rust" as const,
    description:
      "Strips build/cache/dep folders, lockfiles, source maps, minified bundles, archives, media, fonts, and binaries.",
    examples: ["node_modules/", ".next/", "Cargo.lock", "*.map"],
  },
  {
    step: "03",
    title: ".treeignore",
    tag: "!pattern rescues",
    accent: "green" as const,
    description:
      "Project-specific rules in root or subfolders. Prefix any rule with ! to un-ignore files hidden by layers 1 or 2.",
    examples: ["*.snap", "generated/", "!Cargo.lock", "!dist/"],
  },
];

export const PIPELINE_SIM_FILES = [
  { path: "src/lib/engine.ts", status: "kept" as const, reason: "Source code" },
  { path: "node_modules/react/index.js", status: "dropped" as const, reason: "Layer 2 · default" },
  { path: ".next/static/chunks/app.js", status: "dropped" as const, reason: "Layer 1 · .gitignore" },
  { path: "src/app.test.tsx.snap", status: "dropped" as const, reason: "Layer 3 · .treeignore" },
  { path: "Cargo.lock", status: "rescued" as const, reason: "Layer 3 · !Cargo.lock" },
  { path: "bundle.min.js.map", status: "dropped" as const, reason: "Layer 2 · default" },
  { path: "assets/banner.png", status: "dropped" as const, reason: "Layer 2 · binary/media" },
  { path: "dist/cli.js", status: "rescued" as const, reason: "Layer 3 · !dist/" },
];

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  detail: string;
  accent: "cyan" | "green" | "yellow" | "red" | "rust";
}

export const FEATURES: FeatureItem[] = [
  {
    id: "parallel",
    title: "Byte-level parallel scan",
    description:
      "Walks repositories in parallel and counts newlines in 64 KiB byte chunks while skipping binaries via NUL-byte detection.",
    detail: "ignore crate · 64 KiB buffer",
    accent: "rust",
  },
  {
    id: "warnings",
    title: "Two-tier size warnings",
    description:
      "Flags growing files automatically with yellow ▲ (>500 lines) and red ● (>1000 lines) split hints. Tune via -t and --large.",
    detail: "▲ >500  ·  ● >1000",
    accent: "yellow",
  },
  {
    id: "tokens",
    title: "Dir totals & LLM tokens",
    description:
      "Roll up directory line counts with --dir-totals and estimate prompt context size (~bytes / 4) with --tokens.",
    detail: "--dir-totals --tokens",
    accent: "cyan",
  },
  {
    id: "ci",
    title: "CI --fail-over gate",
    description:
      "Keep monoliths out of main. Pass --fail-over <N> to exit non-zero whenever any scanned file exceeds your line budget.",
    detail: "treeloc --fail-over 1000",
    accent: "red",
  },
  {
    id: "config",
    title: "treeloc.toml config",
    description:
      "Commit per-repo defaults with strict field validation. Explicit CLI flags always override config values.",
    detail: "deny_unknown_fields",
    accent: "green",
  },
  {
    id: "formats",
    title: "Multi-format output",
    description:
      "Emit ANSI text (auto-stripped when piped or redirected), Markdown tables, or structured JSON — inferred from -o extension.",
    detail: "text  ·  md  ·  json",
    accent: "cyan",
  },
];

export const TREEIGNORE_EXAMPLE = `# Ignore extra generated or snapshot files
*.snap
generated/
coverage/

# Rescue files hidden by defaults or .gitignore
!Cargo.lock
!dist/`;

export const TOML_CONFIG_EXAMPLE = `threshold = 400
large_threshold = 900
format = "text"       # text | md | json
sort = "name"         # name | lines
dir_totals = true
tokens = false
no_warn = false
no_defaults = false
ignore = ["*.snap", "generated/"]
unignore = ["Cargo.lock"]`;

export const CLI_FLAGS = [
  { flag: "--only src,apps", desc: "Limit to specific folders" },
  { flag: "-e ts,tsx,rs", desc: "Filter by file extension" },
  { flag: "-d 3", desc: "Maximum directory depth" },
  { flag: "--exclude \"*.snap\"", desc: "Ad-hoc glob exclusions" },
  { flag: "--sort lines", desc: "Largest files/dirs first" },
  { flag: "--top 10", desc: "Show top N largest files" },
  { flag: "-o report.md", desc: "Auto-infer md or json format" },
  { flag: "--fail-over 1000", desc: "Exit non-zero in CI" },
];

export type CellState = "yes" | "partial" | "no" | "text";

export interface ComparisonRow {
  feature: string;
  treeloc: { state: CellState; label: string };
  treekei: { state: CellState; label: string };
  tokei: { state: CellState; label: string };
  repomix: { state: CellState; label: string };
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Tree + line counts",
    treeloc: { state: "yes", label: "Yes" },
    treekei: { state: "yes", label: "Yes" },
    tokei: { state: "no", label: "No" },
    repomix: { state: "text", label: "Token tree" },
  },
  {
    feature: "Smart code-only defaults",
    treeloc: { state: "yes", label: "Yes" },
    treekei: { state: "no", label: "No" },
    tokei: { state: "partial", label: "Partial" },
    repomix: { state: "partial", label: "Partial" },
  },
  {
    feature: ".treeignore (!un-ignore)",
    treeloc: { state: "yes", label: "Yes" },
    treekei: { state: "no", label: "No" },
    tokei: { state: "no", label: "No" },
    repomix: { state: "text", label: ".repomixignore" },
  },
  {
    feature: "Multi-format (text / md / json)",
    treeloc: { state: "yes", label: "Yes" },
    treekei: { state: "no", label: "No" },
    tokei: { state: "yes", label: "Yes" },
    repomix: { state: "text", label: "Bundle-focused" },
  },
  {
    feature: "Language LOC summary",
    treeloc: { state: "yes", label: "Yes" },
    treekei: { state: "no", label: "No" },
    tokei: { state: "yes", label: "Yes" },
    repomix: { state: "no", label: "No" },
  },
  {
    feature: "Size warnings & CI gate",
    treeloc: { state: "yes", label: "▲ / ● + --fail-over" },
    treekei: { state: "no", label: "No" },
    tokei: { state: "no", label: "No" },
    repomix: { state: "no", label: "No" },
  },
];
