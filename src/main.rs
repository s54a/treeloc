mod cli;
mod config;
mod count;
mod format;
mod ignore;

use std::env;
use std::fs;
use std::io::{self, IsTerminal, Write};
use std::path::Path;
use std::process::ExitCode;

use clap::Parser;

use crate::cli::{Cli, ColorMode, Format};
use crate::config::Config;
use crate::count::{LineCount, count_lines, detect_language};
use crate::format::{RenderOptions, Report, ScannedFile, display_path};
use crate::ignore::{WalkOptions, collect_files};

fn main() -> ExitCode {
    let cli = Cli::parse();
    match run(cli) {
        Ok(true) => ExitCode::SUCCESS,
        Ok(false) => ExitCode::FAILURE,
        Err(err) => {
            eprintln!("treeloc: {err}");
            ExitCode::FAILURE
        }
    }
}

/// Returns `Ok(true)` on success, `Ok(false)` when `--fail-over` finds oversized files.
fn run(cli: Cli) -> Result<bool, String> {
    if !cli.path.exists() {
        return Err(format!("path does not exist: {}", cli.path.display()));
    }
    if !cli.path.is_dir() {
        return Err(format!("path is not a directory: {}", cli.path.display()));
    }

    let abs_root = fs::canonicalize(&cli.path)
        .map_err(|e| format!("failed to resolve {}: {e}", cli.path.display()))?;
    let root_label = resolve_root_label(&cli.path, &abs_root);

    let cfg = Config::load(&abs_root)?;

    let mut extra_ignore = cfg.ignore;
    extra_ignore.extend(cli.exclude);

    let walk_opts = WalkOptions {
        no_defaults: cli.no_defaults || cfg.no_defaults.unwrap_or(false),
        only: cli.only,
        ext: cli.ext,
        max_depth: cli.max_depth,
        extra_ignore,
        extra_unignore: cfg.unignore,
    };

    let rel_paths = collect_files(&abs_root, &walk_opts)?;

    let mut scanned = Vec::with_capacity(rel_paths.len());
    let mut binary_skipped = 0usize;

    for rel in rel_paths {
        let full_path = abs_root.join(&rel);
        match count_lines(&full_path) {
            Ok(LineCount::Lines { lines, bytes }) => {
                scanned.push(ScannedFile {
                    path: display_path(&rel),
                    lines,
                    bytes,
                    language: detect_language(&rel),
                });
            }
            Ok(LineCount::Binary) => {
                binary_skipped += 1;
            }
            Err(err) => {
                eprintln!("warning: {}: {err}", rel.display());
            }
        }
    }

    let format = Format::resolve(cli.format.or(cfg.format), cli.output.as_deref());
    let use_color = resolve_color(cli.color, format, cli.output.is_some());
    let threshold = cli.threshold.or(cfg.threshold);
    let large = cli.large.or(cfg.large_threshold);
    let show_tokens = resolve_toggle(cli.tokens, cli.no_tokens, cfg.tokens, true);
    let dir_totals = resolve_toggle(cli.dir_totals, cli.no_dir_totals, cfg.dir_totals, true);

    let report = Report::build(
        root_label,
        scanned,
        binary_skipped,
        threshold,
        large,
        cli.top,
        show_tokens,
    );

    let render_opts = RenderOptions {
        use_color,
        dir_totals,
        show_tokens,
        sort: cli.sort.or(cfg.sort).unwrap_or_default(),
        no_warn: cli.no_warn || cfg.no_warn.unwrap_or(false),
    };

    let rendered = report.render(format, render_opts)?;

    if let Some(output_path) = cli.output {
        fs::write(&output_path, rendered.as_bytes())
            .map_err(|e| format!("failed to write {}: {e}", output_path.display()))?;
    } else {
        let mut stdout = io::stdout().lock();
        if let Err(err) = stdout.write_all(rendered.as_bytes()) {
            // Exit quietly on broken pipe (e.g. `treeloc | head`).
            if err.kind() != io::ErrorKind::BrokenPipe {
                return Err(format!("failed to write stdout: {err}"));
            }
        }
    }

    if let Some(limit) = cli.fail_over {
        let offenders: Vec<&str> = report
            .files
            .iter()
            .filter(|f| f.lines > limit)
            .map(|f| f.path.as_str())
            .collect();
        if !offenders.is_empty() {
            eprintln!(
                "treeloc: {} file(s) exceed --fail-over {limit} lines",
                offenders.len()
            );
            return Ok(false);
        }
    }

    Ok(true)
}

fn resolve_toggle(enable: bool, disable: bool, from_config: Option<bool>, default: bool) -> bool {
    if disable {
        false
    } else if enable {
        true
    } else {
        from_config.unwrap_or(default)
    }
}

fn resolve_color(mode: ColorMode, format: Format, writing_file: bool) -> bool {
    if format != Format::Text || writing_file {
        return false;
    }
    match mode {
        ColorMode::Always => true,
        ColorMode::Never => false,
        ColorMode::Auto => io::stdout().is_terminal() && env::var_os("NO_COLOR").is_none(),
    }
}

/// Picks a clean display name for the root header (e.g. `treeloc` instead of `.`).
fn resolve_root_label(input: &Path, abs_root: &Path) -> String {
    if input == Path::new(".") {
        return abs_root
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| ".".to_string());
    }
    input
        .to_string_lossy()
        .trim_end_matches(['/', '\\'])
        .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_toggle_respects_cli_then_config_then_default() {
        assert!(resolve_toggle(false, false, None, true));
        assert!(!resolve_toggle(false, false, None, false));
        assert!(!resolve_toggle(false, false, Some(false), true));
        assert!(resolve_toggle(false, false, Some(true), false));
        assert!(resolve_toggle(true, false, Some(false), false));
        assert!(!resolve_toggle(false, true, Some(true), true));
    }
}
