use std::collections::BTreeMap;
use std::path::{Component, Path};

use serde::Serialize;

use crate::cli::{Format, SortOrder};
use crate::count::estimate_tokens;

// Minimal ANSI escape sequences (avoids pulling in a color crate).
const RESET: &str = "\x1b[0m";
const BOLD: &str = "\x1b[1m";
const DIM: &str = "\x1b[2m";
const CYAN: &str = "\x1b[36m";
const CYAN_BOLD: &str = "\x1b[1;36m";
const GREEN: &str = "\x1b[32m";
const YELLOW: &str = "\x1b[33m";
const YELLOW_BOLD: &str = "\x1b[1;33m";
const RED: &str = "\x1b[31m";
const RED_BOLD: &str = "\x1b[1;31m";

/// Default warning line-count threshold (yellow warning).
pub const DEFAULT_WARN_THRESHOLD: usize = 500;
/// Default large/split line-count threshold (red dot + split suggestion).
pub const DEFAULT_LARGE_THRESHOLD: usize = 1000;

/// Visual and JSON size tier used to classify files by line count.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SizeTier {
    #[default]
    Ok,
    Warn,
    Large,
}

/// Resolves the `(warn, large)` thresholds from optional CLI/config overrides.
pub fn resolve_thresholds(
    explicit_warn: Option<usize>,
    explicit_large: Option<usize>,
) -> (usize, usize) {
    let warn = explicit_warn.unwrap_or(DEFAULT_WARN_THRESHOLD);
    let large = explicit_large.unwrap_or_else(|| {
        if warn < DEFAULT_LARGE_THRESHOLD {
            DEFAULT_LARGE_THRESHOLD
        } else {
            warn.saturating_mul(2)
        }
    });
    (warn, large)
}

fn classify_size(lines: usize, warn_limit: usize, large_limit: usize) -> SizeTier {
    if lines > large_limit {
        SizeTier::Large
    } else if lines > warn_limit {
        SizeTier::Warn
    } else {
        SizeTier::Ok
    }
}

/// Display options controlling tree rendering across formats.
#[derive(Debug, Clone, Copy, Default)]
pub struct RenderOptions {
    pub use_color: bool,
    pub dir_totals: bool,
    pub show_tokens: bool,
    pub sort: SortOrder,
    pub no_warn: bool,
}

/// A single scanned text file with its relative path, line count, language, and size tier.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct FileEntry {
    /// Relative path using forward slashes for cross-platform consistency.
    pub path: String,
    pub lines: usize,
    pub language: &'static str,
    pub size: SizeTier,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tokens: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub over_threshold: Option<bool>,
}

/// Aggregated statistics for a single language.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct LanguageStat {
    pub language: &'static str,
    pub files: usize,
    pub lines: usize,
    pub percent: f64,
}

/// Complete report produced by a `treeloc` scan.
#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub root: String,
    pub total_files: usize,
    pub total_lines: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_tokens: Option<u64>,
    pub binary_files_skipped: usize,
    pub warn_threshold: usize,
    pub large_threshold: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub threshold: Option<usize>,
    pub files: Vec<FileEntry>,
    pub languages: Vec<LanguageStat>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub top: Option<Vec<FileEntry>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub over_threshold: Option<Vec<FileEntry>>,
}

/// Raw file measurement collected during scanning before report aggregation.
#[derive(Debug, Clone)]
pub struct ScannedFile {
    pub path: String,
    pub lines: usize,
    pub bytes: u64,
    pub language: &'static str,
}

impl Report {
    /// Builds a `Report` from scanned file entries and threshold/summary options.
    pub fn build(
        root: String,
        scanned: Vec<ScannedFile>,
        binary_files_skipped: usize,
        threshold: Option<usize>,
        large: Option<usize>,
        top_n: Option<usize>,
        show_tokens: bool,
    ) -> Self {
        let (warn_threshold, large_threshold) = resolve_thresholds(threshold, large);

        let mut files: Vec<FileEntry> = scanned
            .into_iter()
            .map(|s| FileEntry {
                path: s.path,
                lines: s.lines,
                language: s.language,
                size: classify_size(s.lines, warn_threshold, large_threshold),
                tokens: show_tokens.then(|| estimate_tokens(s.bytes)),
                over_threshold: threshold.map(|limit| s.lines > limit),
            })
            .collect();

        files.sort_by(|a, b| a.path.cmp(&b.path));

        let total_files = files.len();
        let total_lines: usize = files.iter().map(|f| f.lines).sum();
        let total_tokens = show_tokens.then(|| files.iter().filter_map(|f| f.tokens).sum());

        let languages = compute_languages(&files, total_lines);

        let top = top_n.map(|n| {
            let mut ranked = files.clone();
            ranked.sort_by(|a, b| b.lines.cmp(&a.lines).then_with(|| a.path.cmp(&b.path)));
            ranked.truncate(n);
            ranked
        });

        let over_threshold = threshold.map(|limit| {
            let mut flagged: Vec<FileEntry> =
                files.iter().filter(|f| f.lines > limit).cloned().collect();
            flagged.sort_by(|a, b| b.lines.cmp(&a.lines).then_with(|| a.path.cmp(&b.path)));
            flagged
        });

        Self {
            root,
            total_files,
            total_lines,
            total_tokens,
            binary_files_skipped,
            warn_threshold,
            large_threshold,
            threshold,
            files,
            languages,
            top,
            over_threshold,
        }
    }

    /// Renders the report in the requested format.
    pub fn render(&self, format: Format, opts: RenderOptions) -> Result<String, String> {
        match format {
            Format::Text => Ok(render_text(self, opts)),
            Format::Md => Ok(render_markdown(self, opts)),
            Format::Json => {
                serde_json::to_string_pretty(self).map_err(|e| format!("JSON encode error: {e}"))
            }
        }
    }
}

/// Converts a relative filesystem path to a forward-slash string.
pub fn display_path(rel: &Path) -> String {
    rel.components()
        .filter_map(|c| match c {
            Component::Normal(s) => Some(s.to_string_lossy().into_owned()),
            _ => None,
        })
        .collect::<Vec<_>>()
        .join("/")
}

fn format_tokens(tokens: u64) -> String {
    if tokens >= 10_000 {
        format!("~{:.1}k", tokens as f64 / 1000.0)
    } else if tokens >= 1000 {
        format!("~{:.2}k", tokens as f64 / 1000.0)
    } else {
        format!("~{tokens}")
    }
}

fn compute_languages(files: &[FileEntry], total_lines: usize) -> Vec<LanguageStat> {
    let mut map: BTreeMap<&'static str, (usize, usize)> = BTreeMap::new();
    for file in files {
        let entry = map.entry(file.language).or_insert((0, 0));
        entry.0 += 1;
        entry.1 += file.lines;
    }

    let mut stats: Vec<LanguageStat> = map
        .into_iter()
        .map(|(language, (file_count, lines))| {
            let percent = if total_lines == 0 {
                0.0
            } else {
                ((lines as f64 / total_lines as f64) * 1000.0).round() / 10.0
            };
            LanguageStat {
                language,
                files: file_count,
                lines,
                percent,
            }
        })
        .collect();

    stats.sort_by(|a, b| {
        b.lines
            .cmp(&a.lines)
            .then_with(|| a.language.cmp(b.language))
    });
    stats
}

// --- Tree construction & rendering ---

#[derive(Clone, Copy)]
struct DirFile {
    lines: usize,
    tokens: Option<u64>,
    tier: SizeTier,
}

#[derive(Default)]
struct DirBuilder {
    dirs: BTreeMap<String, DirBuilder>,
    files: BTreeMap<String, DirFile>,
}

impl DirBuilder {
    fn insert(&mut self, path: &str, lines: usize, tokens: Option<u64>, tier: SizeTier) {
        let mut parts = path.split('/').peekable();
        let mut current = self;
        while let Some(part) = parts.next() {
            if parts.peek().is_some() {
                current = current.dirs.entry(part.to_string()).or_default();
            } else {
                current.files.insert(
                    part.to_string(),
                    DirFile {
                        lines,
                        tokens,
                        tier,
                    },
                );
            }
        }
    }

    fn total_lines(&self) -> usize {
        let file_sum: usize = self.files.values().map(|f| f.lines).sum();
        let dir_sum: usize = self.dirs.values().map(DirBuilder::total_lines).sum();
        file_sum + dir_sum
    }

    fn total_tokens(&self) -> u64 {
        let file_sum: u64 = self.files.values().filter_map(|f| f.tokens).sum();
        let dir_sum: u64 = self.dirs.values().map(DirBuilder::total_tokens).sum();
        file_sum + dir_sum
    }
}

struct TreeLine {
    prefix: String,
    connector: &'static str,
    name: String,
    is_dir: bool,
    lines: Option<usize>,
    tokens: Option<u64>,
    tier: SizeTier,
}

fn build_tree_lines(files: &[FileEntry], opts: RenderOptions) -> Vec<TreeLine> {
    let mut root = DirBuilder::default();
    for file in files {
        root.insert(&file.path, file.lines, file.tokens, file.size);
    }

    let mut lines = Vec::new();
    flatten_dir(&root, "", opts, &mut lines);
    lines
}

fn flatten_dir(dir: &DirBuilder, prefix: &str, opts: RenderOptions, out: &mut Vec<TreeLine>) {
    // Directories first, then files; sorted by name or lines descending.
    let mut dirs: Vec<(&String, &DirBuilder, usize)> = dir
        .dirs
        .iter()
        .map(|(n, d)| (n, d, d.total_lines()))
        .collect();
    dirs.sort_by(|(a, _, al), (b, _, bl)| match opts.sort {
        SortOrder::Name => a
            .to_ascii_lowercase()
            .cmp(&b.to_ascii_lowercase())
            .then_with(|| a.cmp(b)),
        SortOrder::Lines => bl
            .cmp(al)
            .then_with(|| a.to_ascii_lowercase().cmp(&b.to_ascii_lowercase()))
            .then_with(|| a.cmp(b)),
    });

    let mut files: Vec<(&String, &DirFile)> = dir.files.iter().collect();
    files.sort_by(|(a, af), (b, bf)| match opts.sort {
        SortOrder::Name => a
            .to_ascii_lowercase()
            .cmp(&b.to_ascii_lowercase())
            .then_with(|| a.cmp(b)),
        SortOrder::Lines => bf
            .lines
            .cmp(&af.lines)
            .then_with(|| a.to_ascii_lowercase().cmp(&b.to_ascii_lowercase()))
            .then_with(|| a.cmp(b)),
    });

    let total = dirs.len() + files.len();
    let mut idx = 0;

    for (name, child, dir_lines) in dirs {
        idx += 1;
        let is_last = idx == total;
        let connector = if is_last { "└── " } else { "├── " };
        let child_prefix = if is_last {
            format!("{prefix}    ")
        } else {
            format!("{prefix}│   ")
        };

        out.push(TreeLine {
            prefix: prefix.to_string(),
            connector,
            name: format!("{name}/"),
            is_dir: true,
            lines: opts.dir_totals.then_some(dir_lines),
            tokens: (opts.dir_totals && opts.show_tokens).then(|| child.total_tokens()),
            tier: SizeTier::Ok,
        });
        flatten_dir(child, &child_prefix, opts, out);
    }

    for (name, file) in files {
        idx += 1;
        let is_last = idx == total;
        let connector = if is_last { "└── " } else { "├── " };

        out.push(TreeLine {
            prefix: prefix.to_string(),
            connector,
            name: name.to_string(),
            is_dir: false,
            lines: Some(file.lines),
            tokens: file.tokens,
            tier: file.tier,
        });
    }
}

fn render_tree_block(report: &Report, opts: RenderOptions) -> String {
    let mut out = String::new();
    let header = format!("{}/", report.root);
    if opts.use_color {
        out.push_str(&format!("{BOLD}{header}{RESET}\n"));
    } else {
        out.push_str(&format!("{header}\n"));
    }

    if report.files.is_empty() {
        out.push_str("(no matching files)\n");
        return out;
    }

    let tree_lines = build_tree_lines(&report.files, opts);

    // Measure visible widths in chars (excluding ANSI codes) so counts align cleanly.
    let label_width = tree_lines
        .iter()
        .map(|line| {
            line.prefix.chars().count() + line.connector.chars().count() + line.name.chars().count()
        })
        .max()
        .unwrap_or(0);

    let count_width = tree_lines
        .iter()
        .filter_map(|l| l.lines)
        .map(|c| c.to_string().len())
        .max()
        .unwrap_or(1);

    let token_width = if opts.show_tokens {
        tree_lines
            .iter()
            .filter_map(|l| l.tokens)
            .map(|t| format_tokens(t).len())
            .max()
            .unwrap_or(2)
    } else {
        0
    };

    for line in tree_lines {
        let visible_len = line.prefix.chars().count()
            + line.connector.chars().count()
            + line.name.chars().count();

        if opts.use_color {
            out.push_str(&format!("{DIM}{}{}{RESET}", line.prefix, line.connector));
            if line.is_dir {
                out.push_str(&format!("{CYAN_BOLD}{}{RESET}", line.name));
            } else {
                match line.tier {
                    SizeTier::Large => out.push_str(&format!("{RED}{}{RESET}", line.name)),
                    SizeTier::Warn => out.push_str(&format!("{YELLOW}{}{RESET}", line.name)),
                    SizeTier::Ok => out.push_str(&line.name),
                }
            }
        } else {
            out.push_str(&line.prefix);
            out.push_str(line.connector);
            out.push_str(&line.name);
        }

        if let Some(count) = line.lines {
            let pad = (label_width - visible_len) + 2;
            out.push_str(&" ".repeat(pad));
            let formatted = format!("{count:>count_width$}");
            let tok_str = line
                .tokens
                .map(|t| format!("  {:>token_width$}", format_tokens(t)))
                .unwrap_or_default();

            if opts.use_color {
                if line.is_dir {
                    out.push_str(&format!("{DIM}{formatted}{tok_str}{RESET}"));
                } else {
                    match line.tier {
                        SizeTier::Large => {
                            out.push_str(&format!("{RED_BOLD}{formatted}{RESET}"));
                            if !tok_str.is_empty() {
                                out.push_str(&format!("{DIM}{tok_str}{RESET}"));
                            }
                            out.push_str(&format!("{RED_BOLD}  ●{RESET}"));
                        }
                        SizeTier::Warn => {
                            out.push_str(&format!("{YELLOW_BOLD}{formatted}{RESET}"));
                            if !tok_str.is_empty() {
                                out.push_str(&format!("{DIM}{tok_str}{RESET}"));
                            }
                            out.push_str(&format!("{YELLOW_BOLD}  ▲{RESET}"));
                        }
                        SizeTier::Ok if count == 0 => {
                            out.push_str(&format!("{DIM}{formatted}{tok_str}{RESET}"));
                        }
                        SizeTier::Ok => {
                            out.push_str(&format!("{GREEN}{formatted}{RESET}"));
                            if !tok_str.is_empty() {
                                out.push_str(&format!("{DIM}{tok_str}{RESET}"));
                            }
                        }
                    }
                }
            } else {
                out.push_str(&formatted);
                out.push_str(&tok_str);
                match line.tier {
                    SizeTier::Large => out.push_str("  ●"),
                    SizeTier::Warn => out.push_str("  ▲"),
                    SizeTier::Ok => {}
                }
            }
        }

        out.push('\n');
    }

    out
}

fn render_text(report: &Report, opts: RenderOptions) -> String {
    let mut out = render_tree_block(report, opts);
    let use_color = opts.use_color;

    // Language summary table
    if !report.languages.is_empty() {
        out.push('\n');
        push_heading(&mut out, "Languages", use_color);

        let lang_w = report
            .languages
            .iter()
            .map(|l| l.language.len())
            .max()
            .unwrap_or(8)
            .max("Language".len());
        let files_w = report.total_files.to_string().len().max("Files".len());
        let lines_w = report.total_lines.to_string().len().max("Lines".len());
        let rule_len = lang_w + files_w + lines_w + 13;
        let rule = "─".repeat(rule_len);

        if use_color {
            out.push_str(&format!("{DIM}{rule}{RESET}\n"));
            out.push_str(&format!(
                "{BOLD}{:<lang_w$}  {:>files_w$}  {:>lines_w$}  {:>6}{RESET}\n",
                "Language", "Files", "Lines", "%"
            ));
        } else {
            out.push_str(&format!("{rule}\n"));
            out.push_str(&format!(
                "{:<lang_w$}  {:>files_w$}  {:>lines_w$}  {:>6}\n",
                "Language", "Files", "Lines", "%"
            ));
        }
        for stat in &report.languages {
            if use_color {
                out.push_str(&format!(
                    "{CYAN}{:<lang_w$}{RESET}  {:>files_w$}  {:>lines_w$}  {DIM}{:>5.1}%{RESET}\n",
                    stat.language, stat.files, stat.lines, stat.percent
                ));
            } else {
                out.push_str(&format!(
                    "{:<lang_w$}  {:>files_w$}  {:>lines_w$}  {:>5.1}%\n",
                    stat.language, stat.files, stat.lines, stat.percent
                ));
            }
        }
        let total_pct = if report.total_lines == 0 { 0.0 } else { 100.0 };
        if use_color {
            out.push_str(&format!("{DIM}{rule}{RESET}\n"));
            out.push_str(&format!(
                "{BOLD}{:<lang_w$}  {:>files_w$}  {:>lines_w$}  {:>5.1}%{RESET}\n",
                "Total", report.total_files, report.total_lines, total_pct
            ));
        } else {
            out.push_str(&format!("{rule}\n"));
            out.push_str(&format!(
                "{:<lang_w$}  {:>files_w$}  {:>lines_w$}  {:>5.1}%\n",
                "Total", report.total_files, report.total_lines, total_pct
            ));
        }
    }

    // Optional top-N section
    if let Some(ref top) = report.top
        && !top.is_empty()
    {
        out.push('\n');
        push_heading(
            &mut out,
            &format!("Top {} largest files", top.len()),
            use_color,
        );
        render_file_list_text(&mut out, top, use_color, false);
    }

    // Threshold / size-warning section
    if let Some(limit) = report.threshold {
        let flagged = report.over_threshold.as_deref().unwrap_or(&[]);
        out.push('\n');
        push_heading(
            &mut out,
            &format!("Over threshold (>{limit} lines)"),
            use_color,
        );
        if flagged.is_empty() {
            out.push_str("None\n");
        } else {
            render_file_list_text(&mut out, flagged, use_color, true);
        }
    } else if !opts.no_warn {
        let mut warnings: Vec<FileEntry> = report
            .files
            .iter()
            .filter(|f| f.size != SizeTier::Ok)
            .cloned()
            .collect();
        if !warnings.is_empty() {
            warnings.sort_by(|a, b| b.lines.cmp(&a.lines).then_with(|| a.path.cmp(&b.path)));
            out.push('\n');
            push_heading(
                &mut out,
                &format!(
                    "Size warnings (>{} warn, >{} consider splitting)",
                    report.warn_threshold, report.large_threshold
                ),
                use_color,
            );
            render_file_list_text(&mut out, &warnings, use_color, true);
        }
    }

    // Totals footer
    out.push('\n');
    let footer = format!("Total: {}", totals_summary(report));
    if use_color {
        out.push_str(&format!("{BOLD}{footer}{RESET}\n"));
    } else {
        out.push_str(&format!("{footer}\n"));
    }

    out
}

fn push_heading(out: &mut String, title: &str, use_color: bool) {
    if use_color {
        out.push_str(&format!("{BOLD}{title}{RESET}\n"));
    } else {
        out.push_str(&format!("{title}\n"));
    }
}

fn totals_summary(report: &Report) -> String {
    let file_word = if report.total_files == 1 {
        "file"
    } else {
        "files"
    };
    let line_word = if report.total_lines == 1 {
        "line"
    } else {
        "lines"
    };
    let token_note = report
        .total_tokens
        .map(|t| format!(", {} tokens", format_tokens(t)))
        .unwrap_or_default();
    let binary_note = if report.binary_files_skipped > 0 {
        format!(" ({} binary skipped)", report.binary_files_skipped)
    } else {
        String::new()
    };
    format!(
        "{} {file_word}, {} {line_word}{token_note}{binary_note}",
        report.total_files, report.total_lines
    )
}

fn render_file_list_text(out: &mut String, files: &[FileEntry], use_color: bool, show_hints: bool) {
    let path_w = files.iter().map(|f| f.path.len()).max().unwrap_or(0);
    let count_w = files
        .iter()
        .map(|f| f.lines.to_string().len())
        .max()
        .unwrap_or(1);

    for file in files {
        let count_str = format!("{:>count_w$}", file.lines);
        let hint = if show_hints {
            match file.size {
                SizeTier::Large => "  (consider splitting)",
                SizeTier::Warn => "  (getting long)",
                SizeTier::Ok => "",
            }
        } else {
            ""
        };

        if use_color {
            match file.size {
                SizeTier::Large => {
                    out.push_str(&format!(
                        "{RED_BOLD}●{RESET} {:<path_w$}  {RED_BOLD}{count_str}{RESET}{DIM}{hint}{RESET}\n",
                        file.path
                    ));
                }
                SizeTier::Warn => {
                    out.push_str(&format!(
                        "{YELLOW_BOLD}▲{RESET} {:<path_w$}  {YELLOW_BOLD}{count_str}{RESET}{DIM}{hint}{RESET}\n",
                        file.path
                    ));
                }
                SizeTier::Ok => {
                    out.push_str(&format!(
                        "  {:<path_w$}  {GREEN}{count_str}{RESET}\n",
                        file.path
                    ));
                }
            }
        } else {
            let marker = match file.size {
                SizeTier::Large => "● ",
                SizeTier::Warn => "▲ ",
                SizeTier::Ok => "  ",
            };
            out.push_str(&format!(
                "{marker}{:<path_w$}  {count_str}{hint}\n",
                file.path
            ));
        }
    }
}

fn render_markdown(report: &Report, opts: RenderOptions) -> String {
    let mut out = String::new();
    out.push_str(&format!("# treeloc: `{}`\n\n", report.root));

    out.push_str("```text\n");
    out.push_str(&render_tree_block(
        report,
        RenderOptions {
            use_color: false,
            ..opts
        },
    ));
    out.push_str("```\n");

    if !report.languages.is_empty() {
        out.push_str("\n## Languages\n\n");
        out.push_str("| Language | Files | Lines | % |\n");
        out.push_str("| --- | ---: | ---: | ---: |\n");
        for stat in &report.languages {
            out.push_str(&format!(
                "| {} | {} | {} | {:.1}% |\n",
                stat.language, stat.files, stat.lines, stat.percent
            ));
        }
        out.push_str(&format!(
            "| **Total** | **{}** | **{}** | **{}** |\n",
            report.total_files,
            report.total_lines,
            if report.total_lines == 0 {
                "0.0%"
            } else {
                "100.0%"
            }
        ));
    }

    if let Some(ref top) = report.top
        && !top.is_empty()
    {
        out.push_str(&format!("\n## Top {} largest files\n\n", top.len()));
        out.push_str("| File | Language | Lines |\n");
        out.push_str("| --- | --- | ---: |\n");
        for file in top {
            out.push_str(&format!(
                "| `{}` | {} | {} |\n",
                file.path, file.language, file.lines
            ));
        }
    }

    if let (Some(limit), Some(flagged)) = (report.threshold, report.over_threshold.as_ref()) {
        out.push_str(&format!("\n## Over threshold (>{limit} lines)\n\n"));
        if flagged.is_empty() {
            out.push_str("None\n");
        } else {
            out.push_str("| File | Language | Lines |\n");
            out.push_str("| --- | --- | ---: |\n");
            for file in flagged {
                out.push_str(&format!(
                    "| `{}` | {} | {} |\n",
                    file.path, file.language, file.lines
                ));
            }
        }
    }

    out.push_str(&format!("\n**Total:** {}\n", totals_summary(report)));

    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scanned(path: &str, lines: usize, bytes: u64, language: &'static str) -> ScannedFile {
        ScannedFile {
            path: path.into(),
            lines,
            bytes,
            language,
        }
    }

    fn sample_report() -> Report {
        let files = vec![
            scanned("src/main.rs", 120, 4000, "Rust"),
            scanned("src/big.rs", 600, 20000, "Rust"),
            scanned("README.md", 80, 2000, "Markdown"),
        ];
        Report::build("demo".into(), files, 1, Some(500), None, Some(2), false)
    }

    fn plain_opts() -> RenderOptions {
        RenderOptions::default()
    }

    #[test]
    fn text_plain_has_no_ansi_and_includes_summary_sections() {
        let report = sample_report();
        let out = report.render(Format::Text, plain_opts()).unwrap();

        assert!(!out.contains("\x1b["), "plain output must not contain ANSI");
        assert!(out.contains("demo/"));
        assert!(out.contains("├── src/"));
        assert!(out.contains("│   ├── big.rs"));
        assert!(out.contains("│   └── main.rs"));
        assert!(out.contains("└── README.md"));
        assert!(out.contains("600  ▲"));
        assert!(out.contains("Languages"));
        assert!(out.contains("Rust"));
        assert!(out.contains("Top 2 largest files"));
        assert!(out.contains("Over threshold (>500 lines)"));
        assert!(out.contains("Total: 3 files, 800 lines (1 binary skipped)"));
    }

    #[test]
    fn text_color_uses_tiered_size_palette() {
        let files = vec![
            scanned("src/small.rs", 80, 2400, "Rust"),
            scanned("src/warn.rs", 750, 22500, "Rust"),
            scanned("src/huge.rs", 1200, 36000, "Rust"),
        ];
        let report = Report::build("demo".into(), files, 0, None, None, None, false);

        let colored = report
            .render(
                Format::Text,
                RenderOptions {
                    use_color: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert!(colored.contains(CYAN_BOLD));
        assert!(colored.contains(GREEN));
        assert!(colored.contains(YELLOW_BOLD));
        assert!(colored.contains(RED_BOLD));
        assert!(colored.contains("▲"));
        assert!(colored.contains("●"));
        assert!(colored.contains("Size warnings (>500 warn, >1000 consider splitting)"));
        assert!(colored.contains("(consider splitting)"));

        let no_warn = report
            .render(
                Format::Text,
                RenderOptions {
                    no_warn: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert!(!no_warn.contains("Size warnings"));
    }

    #[test]
    fn supports_dir_totals_tokens_and_sort_by_lines() {
        let files = vec![
            scanned("src/a.rs", 50, 200, "Rust"),
            scanned("src/z.rs", 300, 1200, "Rust"),
            scanned("docs/note.md", 10, 40, "Markdown"),
        ];
        let report = Report::build("demo".into(), files, 0, None, None, None, true);
        let out = report
            .render(
                Format::Text,
                RenderOptions {
                    dir_totals: true,
                    show_tokens: true,
                    sort: SortOrder::Lines,
                    ..Default::default()
                },
            )
            .unwrap();

        let src_pos = out.find("src/").unwrap();
        let docs_pos = out.find("docs/").unwrap();
        assert!(
            src_pos < docs_pos,
            "src/ (350) should come before docs/ (10)"
        );
        let z_pos = out.find("z.rs").unwrap();
        let a_pos = out.find("a.rs").unwrap();
        assert!(z_pos < a_pos, "z.rs (300) should come before a.rs (50)");
        assert!(out.contains("350"));
        assert!(out.contains("~360 tokens"));
    }

    #[test]
    fn thresholds_scale_and_respect_explicit_large() {
        assert_eq!(resolve_thresholds(None, None), (500, 1000));
        assert_eq!(resolve_thresholds(Some(300), None), (300, 1000));
        assert_eq!(resolve_thresholds(Some(1200), None), (1200, 2400));
        assert_eq!(resolve_thresholds(Some(200), Some(600)), (200, 600));
    }

    #[test]
    fn markdown_format_renders_code_block_and_tables() {
        let report = sample_report();
        let out = report.render(Format::Md, plain_opts()).unwrap();

        assert!(out.contains("# treeloc: `demo`"));
        assert!(out.contains("```text\n"));
        assert!(out.contains("## Languages"));
        assert!(out.contains("| Rust | 2 | 720 | 90.0% |"));
        assert!(out.contains("| Markdown | 1 | 80 | 10.0% |"));
        assert!(out.contains("## Top 2 largest files"));
        assert!(out.contains("## Over threshold (>500 lines)"));
        assert!(out.contains("**Total:** 3 files, 800 lines (1 binary skipped)"));
    }

    #[test]
    fn json_format_exposes_size_tiers_and_thresholds() {
        let files = vec![
            scanned("src/small.rs", 80, 400, "Rust"),
            scanned("src/warn.rs", 600, 3000, "Rust"),
            scanned("src/huge.rs", 1200, 6000, "Rust"),
        ];
        let report = Report::build(
            "demo".into(),
            files,
            1,
            Some(500),
            Some(1000),
            Some(2),
            true,
        );
        let json = report.render(Format::Json, plain_opts()).unwrap();
        let value: serde_json::Value = serde_json::from_str(&json).unwrap();

        assert_eq!(value["root"], "demo");
        assert_eq!(value["total_files"], 3);
        assert_eq!(value["total_lines"], 1880);
        assert_eq!(value["total_tokens"], 2350);
        assert_eq!(value["binary_files_skipped"], 1);
        assert_eq!(value["warn_threshold"], 500);
        assert_eq!(value["large_threshold"], 1000);
        assert_eq!(value["threshold"], 500);
        assert_eq!(value["files"][0]["size"], "large");
        assert_eq!(value["files"][1]["size"], "ok");
        assert_eq!(value["files"][2]["size"], "warn");
        assert_eq!(value["files"][1]["tokens"], 100);
        assert_eq!(value["top"].as_array().unwrap().len(), 2);
        assert_eq!(value["over_threshold"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn empty_report_renders_cleanly_in_all_formats() {
        let report = Report::build("empty".into(), vec![], 0, None, None, None, false);

        let text = report.render(Format::Text, plain_opts()).unwrap();
        assert!(text.contains("(no matching files)"));
        assert!(text.contains("Total: 0 files, 0 lines"));

        let md = report.render(Format::Md, plain_opts()).unwrap();
        assert!(md.contains("(no matching files)"));

        let json = report.render(Format::Json, plain_opts()).unwrap();
        let value: serde_json::Value = serde_json::from_str(&json).unwrap();
        assert_eq!(value["total_files"], 0);
        assert_eq!(value["warn_threshold"], 500);
        assert_eq!(value["large_threshold"], 1000);
        assert!(value.get("top").is_none());
        assert!(value.get("over_threshold").is_none());
    }
}
