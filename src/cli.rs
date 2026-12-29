use std::path::{Path, PathBuf};

use clap::{Parser, ValueEnum};

/// Output format for the scan report.
#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum Format {
    Text,
    Md,
    Json,
}

impl Format {
    /// Choose the effective format: explicit `--format` wins; otherwise infer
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

    /// Maximum directory depth to traverse (1 = direct children of target path).
    #[arg(short = 'd', long, value_name = "DEPTH")]
    pub max_depth: Option<usize>,

    /// Warn threshold in lines (default: 500 yellow warn, 1000 red split hint).
    #[arg(short, long, value_name = "LINES")]
    pub threshold: Option<usize>,

    /// Show the top N largest files.
    #[arg(long, value_name = "N")]
    pub top: Option<usize>,

    /// Output format (defaults to text, or inferred from -o extension).
    #[arg(long, value_enum)]
    pub format: Option<Format>,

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
