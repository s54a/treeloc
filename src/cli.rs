use std::path::{Path, PathBuf};

use clap::{Parser, ValueEnum};
use serde::Deserialize;

/// Output format for the scan report.
#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Format {
    Text,
    Md,
    Json,
}

impl Format {
    /// Choose the effective format: explicit flag/config wins; otherwise infer
    /// from the `-o/--output` file extension, falling back to `text`.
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
}

/// Terminal color mode.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, ValueEnum)]
pub enum ColorMode {
    #[default]
    Auto,
    Always,
    Never,
}

/// Sort order for entries within each directory.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, ValueEnum, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SortOrder {
    #[default]
    Name,
    Lines,
}

/// Fast directory tree and line-of-code auditor with smart code-only defaults.
#[derive(Debug, Parser)]
#[command(name = "treeloc", version, about)]
pub struct Cli {
    /// Directory to scan.
    #[arg(default_value = ".")]
    pub path: PathBuf,

    /// Write output to a file (also infers md/json format from extension unless --format is set).
    #[arg(short, long, value_name = "FILE")]
    pub output: Option<PathBuf>,

    /// Only include the given directories (comma-separated, relative to target path).
    #[arg(long, value_delimiter = ',', value_name = "DIRS")]
    pub only: Option<Vec<String>>,

    /// Only include files with the given extensions (comma-separated, e.g. ts,tsx,rs).
    #[arg(short, long, value_delimiter = ',', value_name = "EXTS")]
    pub ext: Option<Vec<String>>,

    /// Ad-hoc gitignore glob pattern(s) to exclude (repeatable or comma-separated).
    #[arg(long, value_delimiter = ',', value_name = "GLOBS")]
    pub exclude: Vec<String>,

    /// Maximum directory depth to traverse (1 = direct children of target path).
    #[arg(short = 'd', long, value_name = "DEPTH")]
    pub max_depth: Option<usize>,

    /// Yellow warning threshold in lines (default: 500).
    #[arg(short, long, value_name = "LINES")]
    pub threshold: Option<usize>,

    /// Red split-suggestion threshold in lines (default: 1000, or 2x --threshold if >= 1000).
    #[arg(long, value_name = "LINES")]
    pub large: Option<usize>,

    /// Exit with a non-zero status if any scanned file exceeds this many lines.
    #[arg(long, value_name = "LINES")]
    pub fail_over: Option<usize>,

    /// Show the top N largest files.
    #[arg(long, value_name = "N")]
    pub top: Option<usize>,

    /// Sort entries inside each directory (name or lines).
    #[arg(long, value_enum)]
    pub sort: Option<SortOrder>,

    /// Show dimmed total line counts next to directories (default: on).
    #[arg(long, conflicts_with = "no_dir_totals")]
    pub dir_totals: bool,

    /// Hide total line counts next to directories.
    #[arg(long)]
    pub no_dir_totals: bool,

    /// Show approximate LLM token counts (~bytes / 4) (default: on).
    #[arg(long, conflicts_with = "no_tokens")]
    pub tokens: bool,

    /// Hide approximate LLM token counts.
    #[arg(long)]
    pub no_tokens: bool,

    /// Hide the automatic bottom Size warnings section.
    #[arg(long)]
    pub no_warn: bool,

    /// Output format (defaults to text, or inferred from -o extension).
    #[arg(long, value_enum)]
    pub format: Option<Format>,

    /// When to emit ANSI colors (auto strips colors when piped or writing to a file).
    #[arg(long, value_enum, default_value_t = ColorMode::Auto)]
    pub color: ColorMode,

    /// Disable the built-in code-only noise ignore list.
    #[arg(long)]
    pub no_defaults: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn format_resolution_prefers_explicit_then_extension() {
        assert_eq!(Format::resolve(None, None), Format::Text);
        assert_eq!(
            Format::resolve(None, Some(Path::new("tree.txt"))),
            Format::Text
        );
        assert_eq!(
            Format::resolve(None, Some(Path::new("report.md"))),
            Format::Md
        );
        assert_eq!(
            Format::resolve(None, Some(Path::new("report.MARKDOWN"))),
            Format::Md
        );
        assert_eq!(
            Format::resolve(None, Some(Path::new("report.json"))),
            Format::Json
        );
        assert_eq!(
            Format::resolve(Some(Format::Text), Some(Path::new("report.json"))),
            Format::Text
        );
        assert_eq!(
            Format::resolve(Some(Format::Json), Some(Path::new("report.txt"))),
            Format::Json
        );
    }
}
