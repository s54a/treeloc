mod cli;
mod count;
mod format;
mod ignore;

use std::env;
use std::fs;
use std::io::{self, IsTerminal, Write};
use std::path::Path;
use std::process::ExitCode;

use clap::Parser;

use crate::cli::{Cli, Format};
use crate::count::{LineCount, count_lines, detect_language};
use crate::format::{FileEntry, Report, display_path};
use crate::ignore::{WalkOptions, collect_files};

fn main() -> ExitCode {
    let cli = Cli::parse();
    if let Err(err) = run(cli) {
        eprintln!("treeloc: {err}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}

fn run(cli: Cli) -> Result<(), String> {
    if !cli.path.exists() {
        return Err(format!("path does not exist: {}", cli.path.display()));
    }
    if !cli.path.is_dir() {
        return Err(format!("path is not a directory: {}", cli.path.display()));
    }

    let abs_root = fs::canonicalize(&cli.path)
        .map_err(|e| format!("failed to resolve {}: {e}", cli.path.display()))?;
    let root_label = resolve_root_label(&cli.path, &abs_root);

    let walk_opts = WalkOptions {
        no_defaults: cli.no_defaults,
        only: cli.only,
        ext: cli.ext,
        max_depth: cli.max_depth,
    };

    let rel_paths = collect_files(&abs_root, &walk_opts)?;

    let mut files = Vec::with_capacity(rel_paths.len());
    let mut binary_skipped = 0usize;

    for rel in rel_paths {
        let full_path = abs_root.join(&rel);
        match count_lines(&full_path) {
            Ok(LineCount::Lines(lines)) => {
                files.push(FileEntry {
                    path: display_path(&rel),
                    lines,
                    language: detect_language(&rel),
                    over_threshold: None,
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

    let format = Format::resolve(cli.format, cli.output.as_deref());
    let use_color = format == Format::Text
        && cli.output.is_none()
        && io::stdout().is_terminal()
        && env::var_os("NO_COLOR").is_none();

    let report = Report::build(root_label, files, binary_skipped, cli.threshold, cli.top);
    let rendered = report.render(format, use_color)?;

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

    Ok(())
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
