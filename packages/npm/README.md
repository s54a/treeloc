# treeloc

Fast directory tree and line-of-code auditor with smart code-only defaults.

This is a thin, zero-dependency npm/bunx wrapper that downloads the prebuilt native `treeloc` binary from GitHub Releases and verifies its SHA-256 checksum before extracting.

## Usage

Run without installing globally:

```bash
npx treeloc
bunx treeloc
```

Or install globally:

```bash
npm install -g treeloc
treeloc
```

> **Note for `bunx`:** Bun skips `postinstall` scripts by default, so the wrapper will lazily download the native binary on first execution.

## Supported Platforms

| OS | Architecture | Target |
| --- | --- | --- |
| Linux | x64 | `x86_64-unknown-linux-gnu` |
| Linux | arm64 | `aarch64-unknown-linux-gnu` |
| macOS | arm64 | `aarch64-apple-darwin` |
| macOS | x64 | `x86_64-apple-darwin` |
| Windows | x64 | `x86_64-pc-windows-msvc` |

## Strict Install

If the release asset isn't published yet or you're offline, `postinstall` logs a warning and exits `0` so workspace installs don't break. Set `TREELOC_STRICT_INSTALL=1` to fail installation on download errors instead.

## Alternative Installation

```bash
curl -fsSL https://treeloc.s54a.in/install.sh | sh
```

```bash
cargo install treeloc
```

## Links

- Website: https://treeloc.s54a.in
- Repository: https://github.com/s54a/treeloc
- Releases: https://github.com/s54a/treeloc/releases
