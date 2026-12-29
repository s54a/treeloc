# treeloc — Tree & LOC Auditor

Interactive directory tree and line-of-code auditor for VS Code and compatible editors, powered by the [`treeloc`](https://treeloc.s54a.in) CLI.

## Compatibility

This extension is compatible with both:

- **VS Code Marketplace** (Visual Studio Code)
- **Open VSX Registry** (Cursor, VSCodium, Windsurf, and other Open VSX-compatible editors)

## Prerequisites

Install the `treeloc` CLI and make sure it is available on your `PATH` (or configure `treeloc.binaryPath`):

- Docs & install instructions: [https://treeloc.s54a.in](https://treeloc.s54a.in)

If `treeloc` is not found, the sidebar view shows a friendly prompt with a direct link to the install guide.

## Features

- **Activity Bar tree view** showing your workspace hierarchy with summed folder line counts.
- **Summary header** displaying total files, total lines, optional token count, and top languages.
- **Size status indicators**:
  - Default file icon — `ok`
  - Yellow warning icon — `getting long` (exceeds `treeloc.threshold`)
  - Red dot icon — `consider splitting` (exceeds `treeloc.largeThreshold`)
- **Click to open** any file directly in the editor.
- **Copy Markdown Report** toolbar action that copies `treeloc --format md` output to the clipboard.
- **Auto-refresh** whenever `treeloc.*` settings or workspace folders change.
- **Zero runtime dependencies** — runs `treeloc` via `execFile` without shell invocation.

## Commands

| Command | Description |
| --- | --- |
| `treeloc: Refresh` | Rescan the workspace and update the tree view |
| `treeloc: Copy Markdown Report` | Copy the Markdown report (`treeloc --format md --dir-totals`) to the clipboard |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `treeloc.binaryPath` | `"treeloc"` | Path to the `treeloc` CLI binary |
| `treeloc.threshold` | `500` | Warning threshold in lines (yellow) |
| `treeloc.largeThreshold` | `1000` | Large file threshold in lines (red split suggestion) |
| `treeloc.showTokens` | `false` | Show approximate LLM token counts (`~bytes / 4`) |
| `treeloc.noDefaults` | `false` | Pass `--no-defaults` to disable built-in code-only ignore rules |

## Development

```bash
bun --cwd packages/vscode run build
bun --cwd packages/vscode run typecheck
```
