use std::fs;
use std::path::Path;

use serde::Deserialize;

use crate::cli::{Format, SortOrder};

/// Optional per-project configuration filename.
pub const CONFIG_FILE: &str = "treeloc.toml";

/// Project defaults loaded from `treeloc.toml`.
///
/// Explicit CLI flags always override values set here.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    pub threshold: Option<usize>,
    pub large_threshold: Option<usize>,
    pub format: Option<Format>,
    pub sort: Option<SortOrder>,
    pub dir_totals: Option<bool>,
    pub tokens: Option<bool>,
    pub no_warn: Option<bool>,
    pub no_defaults: Option<bool>,
    pub ignore: Vec<String>,
    pub unignore: Vec<String>,
}

impl Config {
    /// Loads `<root>/treeloc.toml` if present; otherwise returns defaults.
    pub fn load(root: &Path) -> Result<Self, String> {
        let path = root.join(CONFIG_FILE);
        if !path.is_file() {
            return Ok(Self::default());
        }
        let raw = fs::read_to_string(&path)
            .map_err(|e| format!("failed to read {}: {e}", path.display()))?;
        toml::from_str(&raw).map_err(|e| format!("invalid {}: {e}", path.display()))
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use super::*;

    static COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let id = COUNTER.fetch_add(1, Ordering::Relaxed);
        let dir =
            std::env::temp_dir().join(format!("treeloc-cfg-{}-{}-{id}", std::process::id(), name));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn returns_default_when_config_missing() {
        let dir = temp_dir("missing");
        let cfg = Config::load(&dir).unwrap();
        let _ = fs::remove_dir_all(&dir);

        assert_eq!(cfg.threshold, None);
        assert_eq!(cfg.format, None);
        assert!(cfg.ignore.is_empty());
    }

    #[test]
    fn parses_valid_treeloc_toml() {
        let dir = temp_dir("valid");
        fs::write(
            dir.join(CONFIG_FILE),
            r#"
threshold = 400
large_threshold = 900
format = "md"
sort = "lines"
dir_totals = true
tokens = true
no_warn = false
no_defaults = false
ignore = ["*.snap", "generated/"]
unignore = ["Cargo.lock"]
"#,
        )
        .unwrap();

        let cfg = Config::load(&dir).unwrap();
        let _ = fs::remove_dir_all(&dir);

        assert_eq!(cfg.threshold, Some(400));
        assert_eq!(cfg.large_threshold, Some(900));
        assert_eq!(cfg.format, Some(Format::Md));
        assert_eq!(cfg.sort, Some(SortOrder::Lines));
        assert_eq!(cfg.dir_totals, Some(true));
        assert_eq!(cfg.tokens, Some(true));
        assert_eq!(cfg.ignore, vec!["*.snap", "generated/"]);
        assert_eq!(cfg.unignore, vec!["Cargo.lock"]);
    }

    #[test]
    fn rejects_unknown_fields() {
        let dir = temp_dir("invalid");
        fs::write(dir.join(CONFIG_FILE), "bogus_key = true\n").unwrap();

        let err = Config::load(&dir).unwrap_err();
        let _ = fs::remove_dir_all(&dir);

        assert!(err.contains("treeloc.toml"));
    }
}
