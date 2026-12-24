# Bunny Desk v0.2.0

First public release of Bunny Desk — an independent open-source macOS desktop implementation of MiniMax Code Bunny, built natively in SwiftUI (MIT License).

## Highlights

- **Native macOS Workbench**: Built from scratch in SwiftUI (macOS 14+, Simplified Chinese UI) with local SQLite storage and a Markdown reader.
- **Shared Open-Source Orchestration Core**: Extracts `initializeAssignments`, assignment state transitions, task reports, review plan, file checks, memory file store, conversation search precheck, and coordinator prompt principles from [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967) (see `scripts/extract.cjs`, `scripts/context.cjs`, `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, and `Runtime/upstream/LICENSE`).
- **Flexible CLI Execution**: Natural-language coordination via authenticated Codex CLI (`codex login`), plus `/run` to dispatch directly to any configured executor. Verified locally with Codex CLI and `agy` Gemini; includes optional presets for Claude Code, Gemini CLI, and OpenCode, plus arbitrary non-interactive CLI support (stdin/stdout, exit `0`, `{prompt}`/`{cwd}`).
- **Task Controls & Memory**: Supports task splitting and parallel execution, execution approval, stop/retry, file-delivery checks with at most one rework pass, local memory commands (`记住：周报分三段`, `查看记忆`, `忘记 m-01`), and keyboard shortcuts (`Enter`, `Shift+Enter`, `↑`).

## Installation

### Build from Source (Recommended)

Requires macOS 14+, Xcode Command Line Tools (Swift 5.10+), Node.js 22.13+, and npm:

```bash
git clone https://github.com/wanghao-SunSky/bunny-desk.git
cd bunny-desk
npm run doctor
npm run install:mac
```

This installs runtime dependencies automatically and copies the app to `~/Applications/Bunny Desk.app` (`npm run package` outputs `dist/Bunny Desk.app` only; manual runtime install uses `npm ci --prefix Runtime --ignore-scripts`).

### Prebuilt Binary (Apple Silicon)

Download `Bunny-Desk-0.2.0-arm64.zip` (bundles Node 22) and `SHA256SUMS` from [GitHub Releases](https://github.com/wanghao-SunSky/bunny-desk/releases), then verify the checksum before unpacking:

```bash
shasum -a 256 -c SHA256SUMS
```

## Security Notes

- **Code Signing**: `Bunny-Desk-0.2.0-arm64.zip` is ad-hoc signed and not Apple-notarized. Building from source is preferred; if using the prebuilt archive, verify `SHA256SUMS` first.
- **Credentials & Billing**: Bunny Desk bundles no accounts or API keys. Tasks run through your own locally configured CLI tools and bill to your existing model accounts.
- **Subprocess Execution**: Custom executors run via absolute executable paths with one argument per line and no shell interpretation. They inherit the external binary's own permissions and require confirmation before execution. Test custom wiring with `/bin/cat` first.
- **Local Storage**: App state is stored locally in `~/Library/Application Support/BunnyDesk/` (override with `BUNNY_DESK_PROFILE` for isolated test profiles).

## Out of Scope / Not Covered

- Independent community project, not an official MiniMax client; no closed-source UI is reused and it is not a full replica of official services.
- No cloud sync and no official plugin platform.
- Prebuilt binaries target Apple Silicon only (no Intel macOS build); requires macOS 14+.
- Interface copy is Simplified Chinese only.
- Claude Code, Gemini CLI, and OpenCode presets depend on local installation and authentication and have not all been hardware-verified.
- File-delivery verification runs at most one rework pass and does not provide a general semantic correctness guarantee.
- Live integration tests (`npm run test:live`) rely on authenticated Codex CLI and `agy` and are excluded from automated runs.
