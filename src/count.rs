use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

/// Chunk size used for streaming newline and binary detection.
const BUFFER_SIZE: usize = 64 * 1024;

/// Result of counting lines in a file.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LineCount {
    /// Text file containing this many lines and bytes.
    Lines { lines: usize, bytes: u64 },
    /// Binary file detected via a NUL byte in the initial chunk.
    Binary,
}

/// Estimates LLM token count from byte length using the common `~4 bytes / token` heuristic.
pub fn estimate_tokens(bytes: u64) -> u64 {
    bytes.div_ceil(4)
}

/// Counts lines in a file via fast byte-level `\n` scanning.
///
/// Rules:
/// - Empty files return `Lines(0)`.
/// - A NUL byte (`0x00`) in the first 64 KiB classifies the file as `Binary`.
/// - Non-empty files without a trailing `\n` still count their final line.
pub fn count_lines(path: &Path) -> io::Result<LineCount> {
    let mut file = File::open(path)?;
    let mut buf = [0u8; BUFFER_SIZE];
    count_lines_from_reader(&mut file, &mut buf)
}

fn count_lines_from_reader<R: Read>(reader: &mut R, buf: &mut [u8]) -> io::Result<LineCount> {
    let mut is_first_chunk = true;
    let mut newlines = 0usize;
    let mut bytes = 0u64;
    let mut last_byte = b'\n';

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

        bytes += n as u64;
        newlines += chunk.iter().filter(|&&b| b == b'\n').count();
        last_byte = chunk[n - 1];
    }

    let lines = if bytes == 0 {
        0
    } else if last_byte == b'\n' {
        newlines
    } else {
        newlines + 1
    };

    Ok(LineCount::Lines { lines, bytes })
}

/// Maps a file path to a human-readable language name.
///
/// Checks well-known extensionless filenames first (e.g. `Dockerfile`, `Makefile`),
/// then matches on the lowercase file extension.
pub fn detect_language(path: &Path) -> &'static str {
    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
        match name.to_ascii_lowercase().as_str() {
            "dockerfile" | "containerfile" => return "Dockerfile",
            "makefile" | "gnumakefile" => return "Makefile",
            "justfile" => return "Just",
            "cmakelists.txt" => return "CMake",
            "gemfile" | "rakefile" => return "Ruby",
            ".gitignore" | ".gitattributes" | ".treeignore" | ".dockerignore" | ".npmignore" => {
                return "Ignore";
            }
            _ => {}
        }
    }

    let ext = match path.extension().and_then(|e| e.to_str()) {
        Some(e) => e.to_ascii_lowercase(),
        None => return "Other",
    };

    match ext.as_str() {
        "rs" => "Rust",
        "ts" | "mts" | "cts" => "TypeScript",
        "tsx" => "TSX",
        "js" | "mjs" | "cjs" => "JavaScript",
        "jsx" => "JSX",
        "py" | "pyi" | "pyw" => "Python",
        "go" => "Go",
        "c" | "h" => "C",
        "cc" | "cpp" | "cxx" | "hh" | "hpp" | "hxx" => "C++",
        "cs" => "C#",
        "java" => "Java",
        "kt" | "kts" => "Kotlin",
        "swift" => "Swift",
        "rb" => "Ruby",
        "php" => "PHP",
        "zig" => "Zig",
        "lua" => "Lua",
        "sh" | "bash" | "zsh" | "fish" => "Shell",
        "ps1" => "PowerShell",
        "sql" => "SQL",
        "html" | "htm" => "HTML",
        "css" => "CSS",
        "scss" => "SCSS",
        "sass" => "Sass",
        "less" => "Less",
        "vue" => "Vue",
        "svelte" => "Svelte",
        "astro" => "Astro",
        "json" | "jsonc" | "json5" => "JSON",
        "yaml" | "yml" => "YAML",
        "toml" => "TOML",
        "xml" | "plist" | "svg" => "XML",
        "ini" | "cfg" | "conf" | "env" => "Config",
        "md" | "mdx" | "markdown" => "Markdown",
        "txt" | "rst" => "Text",
        "graphql" | "gql" => "GraphQL",
        "proto" => "Protobuf",
        "tf" | "tfvars" | "hcl" => "HCL",
        "nix" => "Nix",
        "ex" | "exs" => "Elixir",
        "erl" | "hrl" => "Erlang",
        "hs" | "lhs" => "Haskell",
        "ml" | "mli" => "OCaml",
        "scala" | "sc" => "Scala",
        "clj" | "cljs" | "cljc" => "Clojure",
        "dart" => "Dart",
        "r" => "R",
        "jl" => "Julia",
        "dockerfile" => "Dockerfile",
        "cmake" => "CMake",
        "prisma" => "Prisma",
        "wgsl" | "glsl" | "hlsl" => "Shader",
        _ => "Other",
    }
}

#[cfg(test)]
mod tests {
    use std::io::Cursor;

    use super::*;

    fn count_bytes(bytes: &[u8]) -> LineCount {
        let mut cursor = Cursor::new(bytes);
        let mut buf = [0u8; 8]; // small chunk size exercises multi-chunk boundary logic
        count_lines_from_reader(&mut cursor, &mut buf).unwrap()
    }

    #[test]
    fn counts_lines_accurately() {
        assert_eq!(count_bytes(b""), LineCount::Lines { lines: 0, bytes: 0 });
        assert_eq!(count_bytes(b"\n"), LineCount::Lines { lines: 1, bytes: 1 });
        assert_eq!(
            count_bytes(b"\n\n\n"),
            LineCount::Lines { lines: 3, bytes: 3 }
        );
        assert_eq!(
            count_bytes(b"single line"),
            LineCount::Lines {
                lines: 1,
                bytes: 11
            }
        );
        assert_eq!(
            count_bytes(b"one\ntwo\n"),
            LineCount::Lines { lines: 2, bytes: 8 }
        );
        assert_eq!(
            count_bytes(b"one\ntwo"),
            LineCount::Lines { lines: 2, bytes: 7 }
        );
        assert_eq!(
            count_bytes(b"one\r\ntwo\r\n"),
            LineCount::Lines {
                lines: 2,
                bytes: 10
            }
        );
    }

    #[test]
    fn handles_chunk_boundaries() {
        // Exactly 8 bytes ending in '\n'
        assert_eq!(
            count_bytes(b"1234567\n"),
            LineCount::Lines { lines: 1, bytes: 8 }
        );
        // Exactly 8 bytes without trailing '\n'
        assert_eq!(
            count_bytes(b"12345678"),
            LineCount::Lines { lines: 1, bytes: 8 }
        );
        // Spans 3 chunks with trailing line without '\n'
        assert_eq!(
            count_bytes(b"aaaaaaa\nbbbbbbb\nccc"),
            LineCount::Lines {
                lines: 3,
                bytes: 19
            }
        );
        // Spans 2 chunks ending on '\n'
        assert_eq!(
            count_bytes(b"aaaaaaa\nbbbbbbb\n"),
            LineCount::Lines {
                lines: 2,
                bytes: 16
            }
        );
    }

    #[test]
    fn estimates_tokens_from_bytes() {
        assert_eq!(estimate_tokens(0), 0);
        assert_eq!(estimate_tokens(1), 1);
        assert_eq!(estimate_tokens(4), 1);
        assert_eq!(estimate_tokens(5), 2);
        assert_eq!(estimate_tokens(400), 100);
    }

    #[test]
    fn detects_binary_files_via_nul_byte() {
        assert_eq!(count_bytes(b"\x00"), LineCount::Binary);
        assert_eq!(count_bytes(b"PNG\r\n\x1a\n\x00\x00"), LineCount::Binary);
    }

    #[test]
    fn maps_extensions_and_special_filenames() {
        assert_eq!(detect_language(Path::new("src/main.rs")), "Rust");
        assert_eq!(detect_language(Path::new("web/App.TSX")), "TSX");
        assert_eq!(detect_language(Path::new("lib/util.mts")), "TypeScript");
        assert_eq!(detect_language(Path::new("scripts/run.mjs")), "JavaScript");
        assert_eq!(detect_language(Path::new("cmd/main.go")), "Go");
        assert_eq!(detect_language(Path::new("pkg/mod.py")), "Python");
        assert_eq!(detect_language(Path::new("Dockerfile")), "Dockerfile");
        assert_eq!(detect_language(Path::new("Makefile")), "Makefile");
        assert_eq!(detect_language(Path::new("Justfile")), "Just");
        assert_eq!(detect_language(Path::new("README.md")), "Markdown");
        assert_eq!(detect_language(Path::new("Cargo.toml")), "TOML");
        assert_eq!(detect_language(Path::new("data.unknownext")), "Other");
        assert_eq!(detect_language(Path::new("LICENSE")), "Other");
    }
}
