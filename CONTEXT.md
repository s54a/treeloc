# treeloc — Project Context & Handoff

This file captures the design discussion and decisions from the MultiSearch session that kicked off `treeloc`.

## Installed Toolchain on This Machine
- `rustc 1.100.1` / `cargo 1.100.1`
- `bun 1.5.0` / `node v26.15.1`
- `go` (installed)
- `python3 3.14.4`
- `gcc 15.2.0`

## Goal
Build a clean, readable, open-source **Rust CLI** (`treeloc`) that scans a project directory, outputs the file tree with per-file line counts and per-language LOC totals, highlights oversized files, and solves the biggest annoyance with tools like *File Tree Extractor* (which dumps `.next`, `.turbo`, `.wrangler`, lockfiles, build artifacts, etc.).

Later goals (not required for v1, keep architecture friendly for them):
- Distribute prebuilt Rust binaries via an npm wrapper (`bunx treeloc` / `npx treeloc`), Homebrew, and GitHub Releases so users do **not** need Rust installed.
- Build a thin TypeScript VS Code extension that shells out to the same binary (`--format text|md|json`) so CLI and VS Code output are 100% identical.

## Design Decisions (from Q&A)

### 1. Why Rust?
- Fast, single native binary, strong OSS/GitHub portfolio value.
- Prebuilt binaries can be shipped via npm/bunx wrapper (`esbuild`/`biome`/`oxlint` pattern), Homebrew, and GitHub Releases — so no distribution downside vs. Bun/TS.
- Python was ruled out.
- No JS-only audience constraint — the tool should work across any language/repo.
- Code should stay **small, clean, and easy to read & learn from** (avoid over-engineering, heavy async, or complex lifetimes).

### 2. CLI UX
```bash
treeloc                    # scan current folder, print to terminal
treeloc ./apps/web         # scan a specific path
treeloc -o tree.txt        # write to file (also works with tree.md / tree.json)
treeloc > tree.txt         # auto-strip ANSI colors when stdout is not a TTY
treeloc --only src,apps    # optional explicit folder filter
treeloc -t 500             # flag/summarize files exceeding N lines
treeloc -d 4               # max directory depth
treeloc -e ts,tsx,rs       # filter by file extension
treeloc --top 10           # show top N largest files
treeloc --format text|md|json
treeloc --no-defaults      # disable built-in noise ignore list
```

### 3. Ignore Strategy (3-Layer Pipeline)
A default **allowlist** (`src/`, `app/`, `apps/`) was rejected because it breaks across non-JS repos (Go uses `cmd/`/`internal/`, Rust uses `crates/`, Python uses package names, etc.).

Instead, use a **3-layer ignore pipeline** (all standard gitignore syntax):
1. **`.gitignore`** (including nested `.gitignore` files) — works across every language.
2. **Built-in smart "code-only" noise list** (on by default, toggleable via `--no-defaults`):
   - Folders: `.git`, `node_modules`, `.next`, `.turbo`, `.wrangler`, `.react-router`, `.vite`, `.output`, `.svelte-kit`, `.nuxt`, `.cache`, `dist`, `build`, `out`, `coverage`, `target`, `__pycache__`, `.venv`, `venv`, `.pytest_cache`, `.mypy_cache`
   - Files: lockfiles (`bun.lock`, `bun.lockb`, `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `Cargo.lock`, `poetry.lock`, `uv.lock`), OS junk (`.DS_Store`, `Thumbs.db`), common binary/media/font extensions (images, video, audio, archives, fonts, `.ico`, `.wasm`, `.pdf`)
3. **Custom project ignore file: `.treeignore`** (standard gitignore syntax, supports `!path` to un-ignore defaults/rules).
   - Rust's `ignore` crate supports this directly via `WalkBuilder::add_custom_ignore_filename(".treeignore")`.
   - Keep room for an optional config file later (e.g. `treeloc.toml`) for defaults like `threshold`, `format`, `sort`, and extra ignore patterns.

### 4. Output Features
- File tree with right-aligned per-file line counts (plain text or ANSI-colored in TTY, auto-plain when piped/redirected or written via `-o`).
- Per-language LOC summary (extension -> language mapping: file count + total lines).
- Optional threshold flagging (e.g. highlight/list files over `500` lines).
- Optional `--top N` largest files summary.
- Output formats: `text` (default), `md` (Markdown), `json` (clean structured output for scripts / AI / future VS Code extension).
- Count lines via fast byte-level `\n` scanning (handle missing trailing newline and skip binary files safely by checking for NUL bytes in the first chunk).

### 5. Suggested v1 Structure
Keep modules small, idiomatic, and readable:
```text
treeloc/
├── Cargo.toml       # clap (derive), ignore, serde, serde_json
├── src/
│   ├── main.rs      # entry point, ties pipeline together, handles stdout/file & exit codes
│   ├── cli.rs       # clap args & Format enum
│   ├── ignore.rs    # WalkBuilder setup: .gitignore + built-in noise defaults + .treeignore + --only/--ext/-d
│   ├── count.rs     # fast byte-level newline counter, binary check, extension -> language map
│   └── format.rs    # tree builder + text/md/json renderers + language summary + threshold/top sections
└── CONTEXT.md
```

### 6. Comparison with Existing Tools (for README / positioning)
- `treekei` (Go): ASCII tree + line counts + `.gitignore`, lacks smart code-only defaults & multi-format/language summary/config workflow.
- `tokei` (Rust) / `scc` (Go): fast per-language counts & `--files` / `--by-file`, no directory tree.
- `repomix` (npm): full LLM context bundler + `--token-count-tree`, heavier than a fast tree/LOC auditor.
- *File Tree Extractor* (VS Code extension): dumps `.next`, `.turbo`, `.wrangler`, etc. without smart code-only filtering.

## Recent Session Summary (last ~4 prompts)
1. **User:** Asked about building a CLI that prints the file tree with filenames & line counts (to CLI or file) and what stack to pick.
   **Decision:** Recommended Rust (`clap` + `ignore`) for speed/single binary, Go for fast compile, Bun/TS for quick JS prototype.
2. **User:** Noted it should be OSS, show lines per file type, solve the default ignore list problem (unlike File Tree Extractor which copies `.next`, `.turbo`, `.wrangler`), support a config/custom ignore file, and questioned Rust distribution vs Bun/TS/Python.
   **Decision:** Explained npm wrapper / Homebrew / GitHub Release binary distribution removes the Rust install barrier; ruled out Python; noted the real gap is smart code-only defaults + `.gitignore` + custom ignore + tree + per-language LOC + multi-format output.
3. **User:** Asked how to test existing tools (`treekei`, `tokei`, `scc`, `repomix`) and noted a simple readable Rust project would be great to learn from and good for GitHub.
   **Decision:** Shared commands to try all 4 existing tools and confirmed a ~350–500 line Rust CLI with `clap` + `ignore` + `serde` is ideal for learning idiomatic Rust.
4. **User:** Described exact UX (`bunx pkg`, optional path arg, CLI/TUI or `-o`/`> tree.txt`, `.gitignore` + smart defaults + custom ignore file, optional folder filter, potential future VS Code extension) and asked to create `../treeloc`, save this context file, and start a new chat there to build it.
