[简体中文](README.zh-CN.md)

# Bunny Desk · MiniMax Code Bunny for macOS

Bunny Desk is an independent open-source macOS desktop implementation of MiniMax Code Bunny, built natively in SwiftUI. It shares the core AI agent orchestration code from the official open-source MiniMax Code release and delegates tasks to your existing CLI agents.

[Download for Apple Silicon](https://github.com/wanghao-SunSky/bunny-desk/releases/latest/download/Bunny-Desk-0.2.0-arm64.zip) · [Agent setup](AGENTS.md) · [Markdown preview](docs/markdown.png)

![Bunny Desk workbench](docs/workbench.png)

> Community project · Simplified Chinese UI · Local SQLite storage. Model usage goes through your own CLI accounts.

## Download & Install (macOS 14+)

Building from source is recommended. Requires Xcode Command Line Tools (Swift 5.10+), Node.js 22.13+, and npm.

```bash
git clone https://github.com/wanghao-SunSky/bunny-desk.git
cd bunny-desk
npm run doctor
npm run install:mac
open "$HOME/Applications/Bunny Desk.app"
```

Build scripts install runtime dependencies automatically and place the app in `~/Applications/Bunny Desk.app`. Run `npm run package` to output `dist/Bunny Desk.app` only, or `npm ci --prefix Runtime --ignore-scripts` to install runtime dependencies manually.

Prebuilt Apple Silicon packages (`Bunny-Desk-0.2.0-arm64.zip`, bundled Node 22, ad-hoc signed, not notarized) and `SHA256SUMS` are on [GitHub Releases](https://github.com/wanghao-SunSky/bunny-desk/releases).

## First Use

- Natural-language coordination requires an authenticated Codex CLI (`codex login`).
- Bypass the coordinator with `/run`, e.g. `/run 只回复 OK 不要调用工具`.
- Supports task splitting/parallel runs, approval, stop/retry, and file-delivery checks with at most one rework pass (no general semantic guarantee).
- Memory commands: `记住：周报分三段`, `查看记忆`, `忘记 m-01`.
- Shortcuts: `Enter` send, `Shift+Enter` newline, `↑` history.

## Agent Adapters

Open the gear menu. In 执行方式 (Execution), choose 自定义程序 (Custom), then 选择 Agent… to load a preset.

- **Verified**: Codex CLI, `agy` Gemini.
- **Optional presets** (depend on local install/auth; CLI flags checked, live account tests pending): Claude Code, Gemini CLI, OpenCode.
- **Custom CLI**: any non-interactive binary reading stdin, writing stdout, and exiting `0`. Set an absolute path and one arg per line (`{prompt}`, `{cwd}`). Runs without a shell, uses the external binary's permissions, and confirms before execution. Verify with `/bin/cat`.

## Troubleshooting & Data

- Local data lives in `~/Library/Application Support/BunnyDesk/`; override with `BUNNY_DESK_PROFILE`.
- Run `npm run doctor` for tooling checks, `codex login` for coordinator auth errors, or `/bin/cat` to isolate custom CLI issues.

## Development

For a quick, model-free check, run `npm ci --prefix Runtime --ignore-scripts && npm run smoke`. This uses a temporary profile and a local echo process to exercise approval, delivery and restart.

- `npm ci --prefix Runtime --ignore-scripts && npm test` — synthetic regression suite
- `npm run test:ui` — native UI tests
- `npm run test:live` — live tests with logged-in Codex and `agy` (do not run automatically)

## Upstream & License

Core orchestration logic (`initializeAssignments`, assignment state transitions, task reports, review plan, file checks, memory file store, conversation search precheck, coordinator prompt principles) is extracted from [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967) via `scripts/extract.cjs` and `scripts/context.cjs`. Attribution files: `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, and `Runtime/upstream/LICENSE`. MIT License.
