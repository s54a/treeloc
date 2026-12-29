# treeloc — Code Walkthrough & Reading Guide

A snippet-by-snippet guide explaining what the key functions and lines do, and why they are written that way.

> Start with [**ARCHITECTURE.md**](ARCHITECTURE.md) for the file tree, module table, and data flow diagram.

---

## 1. `src/main.rs` — Entry Point & Pipeline

[Open `src/main.rs`](../src/main.rs) · [Back to map](ARCHITECTURE.md#source-files-src)

### Returning `ExitCode` instead of panicking

```rust
fn main() -> ExitCode {
    let cli = Cli::parse();
    if let Err(err) = run(cli) {
        eprintln!("treeloc: {err}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}
```

- `main()` returns `ExitCode` so errors print a clean one-line message to stderr (`treeloc: ...`) and exit with status `1` instead of showing a noisy Rust panic/debug dump.
- Putting the real logic in `run(cli) -> Result<(), String>` lets us use the `?` operator everywhere inside `run`.

### Canonicalizing the path vs. keeping a friendly header label

```rust
let abs_root = fs::canonicalize(&cli.path)
    .map_err(|e| format!("failed to resolve {}: {e}", cli.path.display()))?;
let root_label = resolve_root_label(&cli.path, &abs_root);
```

- Internally, `abs_root` is a clean absolute path (no `..` or trailing slashes), which makes `path.strip_prefix(&root)` completely reliable when scanning.
- For display, `resolve_root_label` keeps what the user typed (e.g. `../MultiSearch`), except `.` is replaced with the folder's actual name (`treeloc`).

### Auto-disabling ANSI colors

```rust
let format = Format::resolve(cli.format, cli.output.as_deref());
let use_color = format == Format::Text
    && cli.output.is_none()
    && io::stdout().is_terminal()
    && env::var_os("NO_COLOR").is_none();
```

Color is enabled **only** when all four are true:
1. Output format is `text` (never inject ANSI into Markdown or JSON).
2. Not writing to a file via `-o`.
3. `stdout` is an interactive terminal (`IsTerminal` — so `treeloc > tree.txt` or `treeloc | less` auto-strips colors).
4. The user hasn't set the standard [`NO_COLOR`](https://no-color.org/) environment variable.

### Handling broken pipes quietly

```rust
if let Err(err) = stdout.write_all(rendered.as_bytes()) {
    // Exit quietly on broken pipe (e.g. `treeloc | head`).
    if err.kind() != io::ErrorKind::BrokenPipe {
        return Err(format!("failed to write stdout: {err}"));
    }
}
```

When someone runs `treeloc | head -n 10`, `head` closes stdout early. Without this check, the program would report a misleading `Broken pipe` error.

---

## 2. `src/cli.rs` — CLI Flags & Format Resolution

[Open `src/cli.rs`](../src/cli.rs) · [Back to map](ARCHITECTURE.md#source-files-src)

### Declarative flags with `clap` derive

```rust
#[derive(Debug, Parser)]
#[command(name = "treeloc", version, about)]
pub struct Cli {
    /// Directory to scan.
    #[arg(default_value = ".")]
    pub path: PathBuf,

    /// Only include the given directories (comma-separated, relative to target path).
    #[arg(long, value_delimiter = ',', value_name = "DIRS")]
    pub only: Option<Vec<String>>,
```

- `clap` generates `--help`, `--version`, argument validation, and error messages straight from the struct fields and doc comments.
- `value_delimiter = ','` automatically turns `--only src,apps` into `Some(vec!["src", "apps"])`.
- `#[derive(ValueEnum)]` on `Format` gives `--format text|md|json` with case-insensitive parsing and automatic help text.

### Inferring format from `-o` extension

```rust
pub fn resolve(explicit: Option<Format>, output: Option<&Path>) -> Format {
    if let Some(fmt) = explicit {
        return fmt;
    }
    match output.and_then(|p| p.extension()).and_then(|e| e.to_str()) {
        Some(ext) if ext.eq_ignore_ascii_case("md") || ext.eq_ignore_ascii_case("markdown") => {
            Format::Md
        }
        Some(ext) if ext.eq_ignore_ascii_case("json") => Format::Json,
        _ => Format::Text,
    }
}
```

- An explicit `--format` flag **always wins** (so `treeloc -o out.json --format text` produces text).
- Otherwise `report.md` → Markdown, `report.json` → JSON, and everything else → Text.

---

## 3. `src/ignore.rs` — 3-Layer Ignore Pipeline

[Open `src/ignore.rs`](../src/ignore.rs) · [Back to map](ARCHITECTURE.md#source-files-src)

This is the core of `treeloc`: combining `.gitignore`, built-in noise defaults (`DEFAULT_IGNORES`), and `.treeignore` so `!pattern` in `.treeignore` can un-ignore **either** `.gitignore` or built-in defaults.

### Configuring `WalkBuilder`

```rust
let mut builder = WalkBuilder::new(&root);
builder
    // Keep dotfiles like `.github/` visible; noisy dotdirs are listed in DEFAULT_IGNORES.
    .hidden(false)
    // Only apply the documented 3 layers (`.gitignore`, defaults, `.treeignore`).
    .ignore(false)
    .git_ignore(true)
    .git_global(true)
    .git_exclude(true)
    // Respect `.gitignore` even when scanning a directory without `.git`.
    .require_git(false)
    // Let WalkBuilder evaluate `.treeignore` (and nested ones) above `.gitignore`.
    .add_custom_ignore_filename(TREEIGNORE_FILE)
    .max_depth(opts.max_depth);
```

Two important gotchas solved here:
- **`.hidden(false)`**: By default, `ignore` hides *every* dotfile/dotdir (including `.github/workflows/ci.yml` and `.vscode/settings.json`). Disabling that lets our explicit `DEFAULT_IGNORES` list decide which dotdirs (`.git/`, `.next/`, `.turbo/`, etc.) are noise.
- **`.require_git(false)`**: Without this, `WalkBuilder` ignores `.gitignore` files inside folders that don't have a `.git/` directory (like copied folders or unit-test temp dirs).

### Why `treeignore_cache` is wrapped in a `Mutex`

```rust
// Mutex satisfies WalkBuilder::filter_entry's `Fn + Send + Sync` bound.
let treeignore_cache: Mutex<HashMap<PathBuf, Option<Gitignore>>> = Mutex::new(HashMap::new());
```

`WalkBuilder::filter_entry` requires its closure to implement `Fn` (not `FnMut`) and `Send + Sync`, which forbids plain mutable borrows of a `HashMap`. Wrapping the per-directory `.treeignore` cache in a `Mutex` lets us load each directory's `.treeignore` file at most once safely.

### Layer precedence inside `filter_entry`

```rust
// Layer 3 (`.treeignore`) takes precedence over Layer 2 (built-in defaults)
// so `!dist/` or `!Cargo.lock` in `.treeignore` can un-ignore default rules.
let mut cache = treeignore_cache.lock().unwrap_or_else(|e| e.into_inner());
match check_treeignore_chain(&filter_root, path, is_dir, &mut cache) {
    Some(true) => return false, // explicitly ignored by .treeignore
    Some(false) => return true, // explicitly whitelisted (!pattern) by .treeignore
    None => {}
}
drop(cache);

// Layer 2: built-in code-only defaults.
if let Some(ref matcher) = defaults
    && matcher
        .matched_path_or_any_parents(path, is_dir)
        .is_ignore()
{
    return false;
}
```

- First we check `.treeignore` files from the entry's parent directory **up to `root`** (nearest rule wins, matching Git's behavior).
- `Some(false)` means a `!pattern` rule matched (e.g. `!dist/` or `!Cargo.lock`), so we return `true` immediately and **skip** the built-in defaults check.
- `drop(cache)` releases the mutex lock explicitly before doing the next check.
- `matched_path_or_any_parents` ensures `!dist/` in `.treeignore` also protects files inside it like `dist/index.js` from being ignored by `defaults`.

### Safe `--only` directory pruning

```rust
let allowed = if is_dir {
    targets
        .iter()
        .any(|t| t.starts_with(rel) || rel.starts_with(t))
} else {
    targets.iter().any(|t| rel.starts_with(t))
};
```

- In Rust, `Path::starts_with` compares **path components**, not raw characters — so `--only src` matches `src/main.rs` and does **not** falsely match `src-backup/old.rs`.
- For directories, we also allow ancestors (`t.starts_with(rel)`): when targeting `apps/web`, we must still descend through `apps/` to reach it.
- Returning `false` in `filter_entry` prunes entire subtrees early so unrelated folders are never read.

---

## 4. `src/count.rs` — Byte-Level Line Counter & Language Map

[Open `src/count.rs`](../src/count.rs) · [Back to map](ARCHITECTURE.md#source-files-src)

### Why `count_lines` delegates to `count_lines_from_reader<R: Read>`

```rust
pub fn count_lines(path: &Path) -> io::Result<LineCount> {
    let mut file = File::open(path)?;
    let mut buf = [0u8; BUFFER_SIZE];
    count_lines_from_reader(&mut file, &mut buf)
}

fn count_lines_from_reader<R: Read>(reader: &mut R, buf: &mut [u8]) -> io::Result<LineCount> {
```

Accepting any `R: Read` and a caller-provided slice `&mut [u8]` makes unit testing trivial: tests pass an in-memory `std::io::Cursor` with an 8-byte buffer to exercise multi-chunk boundaries without touching the filesystem.

### Counting `\n` and skipping binaries safely

```rust
loop {
    let n = reader.read(buf)?;
    if n == 0 {
        break;
    }
    let chunk = &buf[..n];

    if is_first_chunk {
        if chunk.contains(&0) {
            return Ok(LineCount::Binary);
        }
        is_first_chunk = false;
    }

    has_bytes = true;
    newlines += chunk.iter().filter(|&&b| b == b'\n').count();
    last_byte = chunk[n - 1];
}

if !has_bytes {
    Ok(LineCount::Lines(0))
} else if last_byte == b'\n' {
    Ok(LineCount::Lines(newlines))
} else {
    Ok(LineCount::Lines(newlines + 1))
}
```

- Scans raw bytes (`b'\n'`) instead of allocating UTF-8 `String`s — fast and never crashes on non-UTF-8 files.
- Any NUL byte (`0x00`) in the first 64 KiB marks the file as `LineCount::Binary` and stops reading immediately.
- Handles all edge cases cleanly:
  - Empty file (`""`) → `0` lines.
  - Trailing newline (`"a\nb\n"`) → `2` lines.
  - Missing trailing newline (`"a\nb"`) → `2` lines (`newlines + 1`).
  - CRLF (`"a\r\nb\r\n"`) → still contains one `\n` per line → `2` lines.

### Detecting languages (including extensionless files)

```rust
pub fn detect_language(path: &Path) -> &'static str {
    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
        match name.to_ascii_lowercase().as_str() {
            "dockerfile" | "containerfile" => return "Dockerfile",
            "makefile" | "gnumakefile" => return "Makefile",
            // ...
        }
    }
```

- Returning `&'static str` means **zero heap allocations** for language names — every string lives directly in the binary.
- Special filenames (`Dockerfile`, `Makefile`, `Justfile`, `.gitignore`, etc.) are checked before looking at file extensions.

---

## 5. `src/format.rs` — Tree, Colors, Warnings & Renderers

[Open `src/format.rs`](../src/format.rs) · [Back to map](ARCHITECTURE.md#source-files-src)

### Two-tier size warnings

```rust
pub const DEFAULT_WARN_THRESHOLD: usize = 500;
pub const DEFAULT_LARGE_THRESHOLD: usize = 1000;

fn resolve_thresholds(explicit_warn: Option<usize>) -> (usize, usize) {
    let warn = explicit_warn.unwrap_or(DEFAULT_WARN_THRESHOLD);
    let large = if warn < DEFAULT_LARGE_THRESHOLD {
        DEFAULT_LARGE_THRESHOLD
    } else {
        warn.saturating_mul(2)
    };
    (warn, large)
}
```

- With no `-t` flag: files `> 500` lines get a **yellow `▲`**, and files `> 1000` lines get a **red `●`** with `(consider splitting)`.
- With `-t 300`: warns at `> 300`, still flags red at `> 1000`.
- With `-t 1200`: warns at `> 1200`, scales red up to `> 2400` (`saturating_mul` prevents integer overflow on huge inputs).

### Building the tree without empty folders

```rust
#[derive(Default)]
struct DirBuilder {
    dirs: BTreeMap<String, DirBuilder>,
    files: BTreeMap<String, (usize, SizeTier)>,
}

impl DirBuilder {
    fn insert(&mut self, path: &str, lines: usize, tier: SizeTier) {
        let mut parts = path.split('/').peekable();
        let mut current = self;
        while let Some(part) = parts.next() {
            if parts.peek().is_some() {
                current = current.dirs.entry(part.to_string()).or_default();
            } else {
                current.files.insert(part.to_string(), (lines, tier));
            }
        }
    }
}
```

- Because the tree is built strictly from **kept files**, directories emptied by `--ext` or ignore rules never show up as dead empty folders.
- `parts.peek().is_some()` cleanly distinguishes intermediate directory segments from the final filename.
- `flatten_dir` then walks this tree recursively, sorting directories first and files second (case-insensitive alphabetical), and computes each line's prefix (`│   ` vs `    `) and connector (`├── ` vs `└── `).

### Aligning line counts accurately with Unicode & ANSI

```rust
let label_width = tree_lines
    .iter()
    .map(|line| {
        line.prefix.chars().count() + line.connector.chars().count() + line.name.chars().count()
    })
    .max()
    .unwrap_or(0);
```

- Uses `.chars().count()` instead of `.len()` because box-drawing characters (`├`, `└`, `─`, `│`) are 3 bytes each in UTF-8 but only 1 column wide on screen.
- ANSI escape sequences are added **after** measuring `label_width` and `visible_len`, so colored and plain trees always line up to the exact column.

### Clean JSON with `serde`

```rust
#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub root: String,
    pub total_files: usize,
    pub total_lines: usize,
    pub binary_files_skipped: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub threshold: Option<usize>,
    pub files: Vec<FileEntry>,
    pub languages: Vec<LanguageStat>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub top: Option<Vec<FileEntry>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub over_threshold: Option<Vec<FileEntry>>,
}
```

- `#[serde(skip_serializing_if = "Option::is_none")]` keeps optional fields like `top`, `threshold`, and `over_threshold` out of the JSON completely when those flags aren't used — clean output for scripts, AI agents, and a future VS Code extension.

---

## Quick Rust Patterns Glossary

| Pattern | Meaning in `treeloc` |
| --- | --- |
| `Result<T, E>` & `?` | Explicit error handling; `?` returns early on `Err` instead of throwing exceptions. |
| `Option<T>` | Explicit nullable value (`Some(val)` or `None`), e.g. optional CLI flags. |
| `if let Some(x) = opt && cond` | Rust 2024 `let`-chain syntax; unwraps `Option` and checks a condition in one flat `if`. |
| `&'static str` | Borrowed string literal baked into the binary (zero allocation). |
| `BTreeMap<K, V>` | Sorted key-value map, used for deterministic directory and language aggregation. |
| `#[derive(...)]` | Compiler-generated trait impls (`Debug`, `Clone`, `Parser`, `Serialize`, etc.). |
| `#[cfg(test)] mod tests` | Unit test module compiled only during `cargo test`, never shipped in the release binary. |

> Ready to go back to the big picture? Return to [**ARCHITECTURE.md**](ARCHITECTURE.md).
