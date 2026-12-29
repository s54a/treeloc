use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use ignore::gitignore::{Gitignore, GitignoreBuilder};
use ignore::{Match, WalkBuilder, WalkState};

/// Custom project-level ignore filename (standard gitignore syntax, supports `!path`).
pub const TREEIGNORE_FILE: &str = ".treeignore";

/// Built-in "code-only" noise list, enabled by default and toggleable with `--no-defaults`.
///
/// Users can selectively un-ignore any entry here by adding `!pattern` to `.treeignore`.
const DEFAULT_IGNORES: &[&str] = &[
    // Directories: VCS, dependencies, build outputs, caches, virtualenvs
    ".git/",
    "node_modules/",
    ".next/",
    ".turbo/",
    ".wrangler/",
    ".react-router/",
    ".vite/",
    ".output/",
    ".svelte-kit/",
    ".nuxt/",
    ".cache/",
    "dist/",
    "build/",
    "out/",
    "coverage/",
    "target/",
    "__pycache__/",
    ".venv/",
    "venv/",
    ".pytest_cache/",
    ".mypy_cache/",
    // Lockfiles, logs, generated bundles, temp files, and OS junk
    "*.lock",
    "bun.lock",
    "bun.lockb",
    "package-lock.json",
    "pnpm-lock.yaml",
    "pnpm-lock.yml",
    "yarn.lock",
    "npm-shrinkwrap.json",
    "Cargo.lock",
    "poetry.lock",
    "uv.lock",
    "go.sum",
    "Package.resolved",
    "packages.lock.json",
    "gradle.lockfile",
    "logs/",
    "*.log",
    "npm-debug.log*",
    "yarn-debug.log*",
    "yarn-error.log*",
    "pnpm-debug.log*",
    "*.map",
    "*.min.js",
    "*.min.css",
    "*.tsbuildinfo",
    ".eslintcache",
    ".stylelintcache",
    "*.tmp",
    "*.temp",
    "*.swp",
    "*.swo",
    "*.bak",
    "*.pid",
    ".DS_Store",
    "Thumbs.db",
    // Images
    "*.png",
    "*.jpg",
    "*.jpeg",
    "*.gif",
    "*.webp",
    "*.bmp",
    "*.tiff",
    "*.tif",
    "*.avif",
    "*.heic",
    "*.heif",
    "*.ico",
    "*.icns",
    "*.psd",
    "*.raw",
    "*.svg",
    // Video
    "*.mp4",
    "*.mov",
    "*.avi",
    "*.mkv",
    "*.webm",
    "*.flv",
    "*.wmv",
    "*.m4v",
    // Audio
    "*.mp3",
    "*.wav",
    "*.flac",
    "*.aac",
    "*.ogg",
    "*.m4a",
    "*.wma",
    "*.opus",
    // Archives
    "*.zip",
    "*.tar",
    "*.gz",
    "*.tgz",
    "*.bz2",
    "*.xz",
    "*.7z",
    "*.rar",
    "*.zst",
    // Fonts
    "*.woff",
    "*.woff2",
    "*.ttf",
    "*.otf",
    "*.eot",
    // Other binaries / compiled artifacts / docs
    "*.wasm",
    "*.pdf",
    "*.exe",
    "*.dll",
    "*.so",
    "*.dylib",
    "*.class",
    "*.pyc",
    "*.o",
    "*.a",
    "*.sqlite",
    "*.sqlite3",
    "*.db",
];

/// Options controlling the 3-layer ignore pipeline and CLI filters.
#[derive(Debug, Clone, Default)]
pub struct WalkOptions {
    pub no_defaults: bool,
    pub only: Option<Vec<String>>,
    pub ext: Option<Vec<String>>,
    pub max_depth: Option<usize>,
    /// Extra ignore patterns from `--exclude` and `treeloc.toml` (`ignore = [...]`).
    pub extra_ignore: Vec<String>,
    /// Extra whitelist patterns from `treeloc.toml` (`unignore = [...]`) to override defaults.
    pub extra_unignore: Vec<String>,
}

/// Walks `root` in parallel using the 3-layer ignore pipeline:
/// 1. `.gitignore` (including nested `.gitignore`, works even outside a git repo)
/// 2. Built-in smart code-only defaults (unless `no_defaults` is true)
/// 3. `.treeignore` (standard gitignore syntax; `!path` un-ignores both `.gitignore` and defaults)
///
/// Also applies ad-hoc `--exclude` globs and `treeloc.toml` `ignore` / `unignore` rules.
/// Returns collected file paths sorted deterministically, relative to `root`.
pub fn collect_files(root: &Path, opts: &WalkOptions) -> Result<Vec<PathBuf>, String> {
    let root = root.to_path_buf();
    let only_dirs = normalize_only_dirs(opts.only.as_deref());
    let ext_filter = normalize_exts(opts.ext.as_deref());

    let defaults = if opts.no_defaults {
        None
    } else {
        Some(build_matcher(&root, DEFAULT_IGNORES, "built-in")?)
    };

    let extra_ignore = if opts.extra_ignore.is_empty() {
        None
    } else {
        let patterns: Vec<&str> = opts.extra_ignore.iter().map(String::as_str).collect();
        Some(build_matcher(&root, &patterns, "--exclude/config ignore")?)
    };

    let extra_unignore = if opts.extra_unignore.is_empty() {
        None
    } else {
        let patterns: Vec<&str> = opts.extra_unignore.iter().map(String::as_str).collect();
        Some(build_matcher(&root, &patterns, "config unignore")?)
    };

    let mut builder = WalkBuilder::new(&root);
    builder
        // Keep dotfiles like `.github/` visible; noisy dotdirs are listed in DEFAULT_IGNORES.
        .hidden(false)
        // Only apply the documented layers (`.gitignore`, defaults, `.treeignore`, CLI/config).
        .ignore(false)
        .git_ignore(true)
        .git_global(true)
        .git_exclude(true)
        // Respect `.gitignore` even when scanning a directory without `.git`.
        .require_git(false)
        // Let WalkBuilder evaluate `.treeignore` (and nested ones) above `.gitignore`.
        .add_custom_ignore_filename(TREEIGNORE_FILE)
        .max_depth(opts.max_depth);

    let filter_root = root.clone();
    let filter_only = only_dirs;
    // Shared across WalkBuilder's parallel worker threads.
    let treeignore_cache: Arc<Mutex<HashMap<PathBuf, Option<Gitignore>>>> =
        Arc::new(Mutex::new(HashMap::new()));

    builder.filter_entry(move |entry| {
        let path = entry.path();
        if path == filter_root {
            return true;
        }

        let is_dir = entry.file_type().is_some_and(|ft| ft.is_dir());
        let rel = match path.strip_prefix(&filter_root) {
            Ok(r) => r,
            Err(_) => return false,
        };

        // Prune directories/files outside `--only` early so we avoid wasted traversal.
        if let Some(ref targets) = filter_only {
            let allowed = if is_dir {
                targets
                    .iter()
                    .any(|t| t.starts_with(rel) || rel.starts_with(t))
            } else {
                targets.iter().any(|t| rel.starts_with(t))
            };
            if !allowed {
                return false;
            }
        }

        // Ad-hoc `--exclude` / `treeloc.toml` `ignore` patterns.
        if let Some(ref matcher) = extra_ignore
            && matcher
                .matched_path_or_any_parents(path, is_dir)
                .is_ignore()
        {
            return false;
        }

        // Layer 3 (`.treeignore`) takes precedence over Layer 2 (built-in defaults)
        // so `!dist/` or `!Cargo.lock` in `.treeignore` can un-ignore default rules.
        let mut cache = treeignore_cache.lock().unwrap_or_else(|e| e.into_inner());
        match check_treeignore_chain(&filter_root, path, is_dir, &mut cache) {
            Some(true) => return false, // explicitly ignored by .treeignore
            Some(false) => return true, // explicitly whitelisted (!pattern) by .treeignore
            None => {}
        }
        drop(cache);

        // `treeloc.toml` `unignore = [...]` overrides built-in defaults too.
        if let Some(ref matcher) = extra_unignore
            && matcher
                .matched_path_or_any_parents(path, is_dir)
                .is_ignore()
        {
            return true;
        }

        // Layer 2: built-in code-only defaults.
        if let Some(ref matcher) = defaults
            && matcher
                .matched_path_or_any_parents(path, is_dir)
                .is_ignore()
        {
            return false;
        }

        true
    });

    let files = Arc::new(Mutex::new(Vec::new()));
    let walk_root = root.clone();
    let ext_filter = Arc::new(ext_filter);

    builder.build_parallel().run(|| {
        let mut batch = BatchCollector {
            local: Vec::new(),
            shared: Arc::clone(&files),
        };
        let walk_root = walk_root.clone();
        let ext_filter = Arc::clone(&ext_filter);

        Box::new(move |result| {
            let entry = match result {
                Ok(e) => e,
                Err(err) => {
                    eprintln!("warning: {err}");
                    return WalkState::Continue;
                }
            };

            if !entry.file_type().is_some_and(|ft| ft.is_file()) {
                return WalkState::Continue;
            }

            let rel = match entry.path().strip_prefix(&walk_root) {
                Ok(r) => r.to_path_buf(),
                Err(_) => return WalkState::Continue,
            };

            if let Some(ref allowed_exts) = *ext_filter {
                let matches = rel
                    .extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| allowed_exts.contains(&e.to_ascii_lowercase()));
                if !matches {
                    return WalkState::Continue;
                }
            }

            batch.push(rel);
            WalkState::Continue
        })
    });

    let mut collected = Arc::try_unwrap(files)
        .map(|m| m.into_inner().unwrap_or_else(|e| e.into_inner()))
        .unwrap_or_else(|m| m.lock().unwrap_or_else(|e| e.into_inner()).clone());
    collected.sort();
    Ok(collected)
}

/// Buffers paths per worker thread and flushes leftovers automatically on `Drop`.
struct BatchCollector {
    local: Vec<PathBuf>,
    shared: Arc<Mutex<Vec<PathBuf>>>,
}

impl BatchCollector {
    fn push(&mut self, path: PathBuf) {
        self.local.push(path);
        if self.local.len() >= 128 {
            self.flush();
        }
    }

    fn flush(&mut self) {
        if !self.local.is_empty() {
            let mut shared = self.shared.lock().unwrap_or_else(|e| e.into_inner());
            shared.append(&mut self.local);
        }
    }
}

impl Drop for BatchCollector {
    fn drop(&mut self) {
        self.flush();
    }
}

fn build_matcher(root: &Path, patterns: &[&str], label: &str) -> Result<Gitignore, String> {
    let mut builder = GitignoreBuilder::new(root);
    for pattern in patterns {
        builder
            .add_line(None, pattern)
            .map_err(|e| format!("invalid {label} pattern '{pattern}': {e}"))?;
    }
    builder
        .build()
        .map_err(|e| format!("failed to build {label} matcher: {e}"))
}

/// Checks `.treeignore` files from `path`'s parent directory up to `root`.
///
/// Returns:
/// - `Some(true)` if the nearest matching `.treeignore` ignores `path`.
/// - `Some(false)` if the nearest matching `.treeignore` whitelists (`!`) `path`.
/// - `None` if no `.treeignore` rule matches.
fn check_treeignore_chain(
    root: &Path,
    path: &Path,
    is_dir: bool,
    cache: &mut HashMap<PathBuf, Option<Gitignore>>,
) -> Option<bool> {
    let mut dir = path.parent()?;
    loop {
        if let Some(matcher) = load_treeignore(dir, cache) {
            match matcher.matched_path_or_any_parents(path, is_dir) {
                Match::Ignore(_) => return Some(true),
                Match::Whitelist(_) => return Some(false),
                Match::None => {}
            }
        }
        if dir == root {
            break;
        }
        dir = dir.parent()?;
    }
    None
}

fn load_treeignore<'a>(
    dir: &Path,
    cache: &'a mut HashMap<PathBuf, Option<Gitignore>>,
) -> Option<&'a Gitignore> {
    if !cache.contains_key(dir) {
        let candidate = dir.join(TREEIGNORE_FILE);
        let matcher = if candidate.is_file() {
            let (gi, err) = Gitignore::new(&candidate);
            if let Some(e) = err {
                eprintln!("warning: {}: {e}", candidate.display());
            }
            Some(gi)
        } else {
            None
        };
        cache.insert(dir.to_path_buf(), matcher);
    }
    cache.get(dir).and_then(|opt| opt.as_ref())
}

fn normalize_only_dirs(only: Option<&[String]>) -> Option<Vec<PathBuf>> {
    let raw = only?;
    let dirs: Vec<PathBuf> = raw
        .iter()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| {
            let trimmed = s
                .trim_start_matches("./")
                .trim_start_matches(".\\")
                .trim_matches(['/', '\\']);
            PathBuf::from(trimmed)
        })
        .filter(|p| !p.as_os_str().is_empty())
        .collect();

    if dirs.is_empty() { None } else { Some(dirs) }
}

fn normalize_exts(ext: Option<&[String]>) -> Option<HashSet<String>> {
    let raw = ext?;
    let exts: HashSet<String> = raw
        .iter()
        .map(|s| s.trim().trim_start_matches('.').to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .collect();

    if exts.is_empty() { None } else { Some(exts) }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::sync::atomic::{AtomicUsize, Ordering};

    use super::*;

    static COUNTER: AtomicUsize = AtomicUsize::new(0);

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(name: &str) -> Self {
            let id = COUNTER.fetch_add(1, Ordering::Relaxed);
            let dir = std::env::temp_dir().join(format!(
                "treeloc-test-{}-{}-{id}",
                std::process::id(),
                name
            ));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }

        fn write(&self, rel: &str, content: &str) {
            let path = self.0.join(rel);
            if let Some(parent) = path.parent() {
                fs::create_dir_all(parent).unwrap();
            }
            fs::write(path, content).unwrap();
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn collect_sorted(dir: &TempDir, opts: &WalkOptions) -> Vec<String> {
        collect_files(&dir.0, opts)
            .unwrap()
            .into_iter()
            .map(|p| p.to_string_lossy().replace('\\', "/"))
            .collect()
    }

    #[test]
    fn applies_builtin_defaults_and_no_defaults_toggle() {
        let dir = TempDir::new("defaults");
        dir.write("src/main.rs", "fn main() {}\n");
        dir.write("node_modules/pkg/index.js", "module.exports = {};\n");
        dir.write(".next/server.js", "x\n");
        dir.write("dist/bundle.js", "x\n");
        dir.write("Cargo.lock", "lock\n");
        dir.write("package-lock.json", "{}\n");
        dir.write("pnpm-lock.yaml", "lockfileVersion: 9\n");
        dir.write("composer.lock", "{}\n");
        dir.write("go.sum", "mod v1\n");
        dir.write("app.log", "log line\n");
        dir.write("app.js.map", "{}\n");
        dir.write("bundle.min.js", "(()=>{})()\n");
        dir.write("tsconfig.tsbuildinfo", "{}\n");
        dir.write("logo.png", "fake\n");
        dir.write(".github/workflows/ci.yml", "name: ci\n");

        let with_defaults = collect_sorted(&dir, &WalkOptions::default());
        assert_eq!(
            with_defaults,
            vec![".github/workflows/ci.yml", "src/main.rs"]
        );

        let without_defaults = collect_sorted(
            &dir,
            &WalkOptions {
                no_defaults: true,
                ..Default::default()
            },
        );
        assert!(without_defaults.contains(&"node_modules/pkg/index.js".to_string()));
        assert!(without_defaults.contains(&".next/server.js".to_string()));
        assert!(without_defaults.contains(&"dist/bundle.js".to_string()));
        assert!(without_defaults.contains(&"Cargo.lock".to_string()));
        assert!(without_defaults.contains(&"package-lock.json".to_string()));
        assert!(without_defaults.contains(&"composer.lock".to_string()));
        assert!(without_defaults.contains(&"go.sum".to_string()));
        assert!(without_defaults.contains(&"app.log".to_string()));
        assert!(without_defaults.contains(&"app.js.map".to_string()));
        assert!(without_defaults.contains(&"bundle.min.js".to_string()));
        assert!(without_defaults.contains(&"tsconfig.tsbuildinfo".to_string()));
        assert!(without_defaults.contains(&"logo.png".to_string()));
    }

    #[test]
    fn respects_root_and_nested_gitignore_without_git_dir() {
        let dir = TempDir::new("gitignore");
        dir.write(".gitignore", "*.log\nsecret/\n");
        dir.write("app.rs", "fn main() {}\n");
        dir.write("debug.log", "noise\n");
        dir.write("secret/token.txt", "hidden\n");
        dir.write("sub/.gitignore", "generated.rs\n");
        dir.write("sub/keep.rs", "ok\n");
        dir.write("sub/generated.rs", "skip\n");

        let files = collect_sorted(&dir, &WalkOptions::default());
        assert_eq!(
            files,
            vec![".gitignore", "app.rs", "sub/.gitignore", "sub/keep.rs"]
        );
    }

    #[test]
    fn treeignore_ignores_and_unignores_defaults_and_gitignore() {
        let dir = TempDir::new("treeignore");
        dir.write(".gitignore", "ignored.txt\n");
        dir.write(".treeignore", "*.snap\n!Cargo.lock\n!dist/\n!ignored.txt\n");
        dir.write("src/lib.rs", "pub fn x() {}\n");
        dir.write("src/view.snap", "snapshot\n");
        dir.write("Cargo.lock", "keep me\n");
        dir.write("dist/index.js", "keep dist\n");
        dir.write("ignored.txt", "unignored from gitignore\n");
        dir.write("node_modules/a/index.js", "still ignored\n");

        let files = collect_sorted(&dir, &WalkOptions::default());
        assert_eq!(
            files,
            vec![
                ".gitignore",
                ".treeignore",
                "Cargo.lock",
                "dist/index.js",
                "ignored.txt",
                "src/lib.rs",
            ]
        );
    }

    #[test]
    fn nested_treeignore_unignores_default_pattern() {
        let dir = TempDir::new("nested-treeignore");
        dir.write("assets/skip.png", "png\n");
        dir.write("fixtures/.treeignore", "!sample.png\n");
        dir.write("fixtures/sample.png", "png\n");
        dir.write("fixtures/other.png", "png\n");

        let files = collect_sorted(&dir, &WalkOptions::default());
        assert_eq!(files, vec!["fixtures/.treeignore", "fixtures/sample.png"]);
    }

    #[test]
    fn filters_by_only_ext_and_max_depth() {
        let dir = TempDir::new("filters");
        dir.write("root.rs", "a\n");
        dir.write("src/main.rs", "a\n");
        dir.write("src/nested/deep.rs", "a\n");
        dir.write("src/nested/deep.ts", "a\n");
        dir.write("src-backup/old.rs", "a\n");
        dir.write("apps/web/index.tsx", "a\n");

        let only = collect_sorted(
            &dir,
            &WalkOptions {
                only: Some(vec!["./src/".into(), "apps/web".into()]),
                ..Default::default()
            },
        );
        assert_eq!(
            only,
            vec![
                "apps/web/index.tsx",
                "src/main.rs",
                "src/nested/deep.rs",
                "src/nested/deep.ts",
            ]
        );

        let ext = collect_sorted(
            &dir,
            &WalkOptions {
                ext: Some(vec![".RS".into(), "tsx".into()]),
                ..Default::default()
            },
        );
        assert_eq!(
            ext,
            vec![
                "apps/web/index.tsx",
                "root.rs",
                "src/main.rs",
                "src/nested/deep.rs",
                "src-backup/old.rs",
            ]
        );

        let depth = collect_sorted(
            &dir,
            &WalkOptions {
                max_depth: Some(2),
                ..Default::default()
            },
        );
        assert_eq!(depth, vec!["root.rs", "src/main.rs", "src-backup/old.rs"]);
    }

    #[test]
    fn supports_extra_ignore_and_unignore() {
        let dir = TempDir::new("extra");
        dir.write("src/main.rs", "fn main() {}\n");
        dir.write("src/generated.rs", "gen\n");
        dir.write("Cargo.lock", "lock\n");
        dir.write("dist/index.js", "js\n");

        let files = collect_sorted(
            &dir,
            &WalkOptions {
                extra_ignore: vec!["*generated.rs".into()],
                extra_unignore: vec!["Cargo.lock".into()],
                ..Default::default()
            },
        );
        assert_eq!(files, vec!["Cargo.lock", "src/main.rs"]);
    }
}
