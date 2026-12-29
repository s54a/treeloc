# treeloc

A fast, clean **Rust CLI** that prints your project's file tree with right-aligned line counts, per-language LOC totals, smart code-only defaults, and automatic file-size warnings.

Built to stay small, readable, and dependency-light — no `node_modules`, `.next`, `.turbo`, lockfiles, logs, source maps, or binary noise cluttering your tree.

```text
my-app/
├── src/
│   ├── components/
│   │   ├── Header.tsx      84
│   │   └── Editor.tsx     612  ▲
│   ├── lib/
│   │   └── engine.ts     1240  ●
│   └── main.tsx            28
├── .gitignore              10
└── package.json            34

Languages
────────────────────────────────
Language    Files  Lines       %
TypeScript      1   1240   61.7%
TSX             3    724   36.1%
JSON            1     34    1.7%
Ignore          1     10    0.5%
────────────────────────────────
Total           5   2008  100.0%

Size warnings (>500 warn, >1000 consider splitting)
● src/lib/engine.ts          1240  (consider splitting)
▲ src/components/Editor.tsx   612  (getting long)

Total: 5 files, 2008 lines
```

## Features

- **3-layer ignore pipeline** (standard `.gitignore` syntax):
  1. `.gitignore` (including nested `.gitignore` files — works even outside a Git repo)
  2. Built-in code-only defaults (build/cache/dep dirs, lockfiles, logs, source maps, minified bundles, media/font/archive/binary files) — toggle off with `--no-defaults`
  3. `.treeignore` (root and nested) — supports `!pattern` to un-ignore rules from either `.gitignore` or built-in defaults
- **Two-tier size warnings**: yellow `▲` over **500** lines and red `●` over **1000** lines (with split hint), customizable via `-t` and `--large`
- **Fast parallel byte scanning**: walks repos in parallel and counts `\n` in 64 KiB chunks while cleanly skipping binaries via NUL-byte detection
- **Directory rollups & LLM tokens**: optional `--dir-totals` and `--tokens` (`~bytes / 4` estimate)
- **CI ready**: `--fail-over <N>` exits non-zero when any file exceeds `N` lines
- **Multiple formats**: `text` (auto-strips ANSI colors when piped or writing to a file), `md` (Markdown), and `json` (with `"size": "ok" | "warn" | "large"` and thresholds)
- **Project config**: optional `treeloc.toml` (CLI flags always override config values)

## Install

### From source (Cargo)
```bash
cargo install --path .
```

### Prebuilt binaries (GitHub Releases)
Download the archive for Linux (`x86_64` / `aarch64`), macOS (`x86_64` / `arm64`), or Windows (`x86_64`) from [GitHub Releases](https://github.com/s54a/treeloc/releases) and place `treeloc` on your `PATH`.

> Coming soon: `crates.io`, npm/bunx wrapper (`npx treeloc`), Homebrew, Linux `.deb` (`sudo apt install`), and a thin VS Code / Open VSX extension (for Cursor, VSCodium, Windsurf, etc.).

## Usage

```bash
treeloc                        # scan current directory (auto-colored in TTY)
treeloc ./apps/web             # scan a specific path
treeloc -o tree.txt            # write plain text to file
treeloc -o report.md           # auto-uses Markdown format
treeloc -o report.json         # auto-uses JSON format
treeloc > tree.txt             # auto-strips ANSI colors when redirected
treeloc --color always | less -R

treeloc --only src,apps        # limit to specific folders
treeloc -e ts,tsx,rs           # filter by extension
treeloc -d 3                   # max directory depth
treeloc --exclude "*.snap,tmp" # ad-hoc glob exclusions without editing .treeignore
treeloc --sort lines           # sort largest files/folders first
treeloc --dir-totals           # show dimmed total lines next to folders
treeloc --tokens               # show approximate LLM token estimates (~bytes / 4)
treeloc --top 10               # show top 10 largest files
treeloc -t 300 --large 800     # custom yellow warn and red split thresholds
treeloc --fail-over 1000       # exit non-zero in CI if any file exceeds 1000 lines
treeloc --no-warn              # hide bottom Size warnings section
treeloc --no-defaults          # disable built-in noise ignore list
```

## Customizing Ignores (`.treeignore`)

Drop a `.treeignore` file in your repo root (or any subfolder) using standard `.gitignore` syntax:

```gitignore
# Ignore extra generated files
*.snap
generated/

# Bring back files ignored by built-in defaults or .gitignore
!Cargo.lock
!dist/
```

## Project Config (`treeloc.toml`)

Optional per-repo defaults — any CLI flag overrides the config value:

```toml
threshold = 400
large_threshold = 900
format = "text"       # text | md | json
sort = "name"         # name | lines
dir_totals = true
tokens = false
no_warn = false
no_defaults = false
ignore = ["*.snap", "generated/"]
unignore = ["Cargo.lock"]
```

## Comparison

| Tool | Tree + LOC | Smart Code-Only Defaults | `.treeignore` (`!un-ignore`) | Multi-format (`text`/`md`/`json`) | Language Summary |
| --- | :---: | :---: | :---: | :---: | :---: |
| **treeloc** | Yes | Yes | Yes | Yes | Yes |
| `treekei` | Yes | No | No | No | No |
| `tokei` / `scc` | No | Partial | No | Yes | Yes |
| `repomix` | Token tree | Partial | `.repomixignore` | Bundle-focused | No |

## Docs & Learning Guide

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — repo file tree, pipeline diagram, and module responsibilities
- [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) — snippet-by-snippet Rust reading guide
- `docs/architecture.html` & `docs/walkthrough.html` — interactive offline HTML versions

## Development

```bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

## License

MIT — see [LICENSE](LICENSE).
