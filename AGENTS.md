# AGENTS.md

Engineering guide for building, verifying, and maintaining Bunny Desk `v0.3.2` (MIT License).

## Overview & Entry Points

Bunny Desk is an independent open-source macOS 14+ Apple Silicon (`arm64`) desktop app for MiniMax Code Bunny with a native SwiftUI and AppKit UI in Simplified Chinese. It runs the full `createLocalRuntimeHostV2` host from [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967) (`local-runtime-v2`) in a separate process to orchestrate local CLI agents without an official MiniMax client or MiniMax Code login.

- Release tag [v0.3.2](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2) publishes [Bunny-Desk-0.3.2-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.dmg), [Bunny-Desk-0.3.2-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.zip), and [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/SHA256SUMS).
- Prebuilt archives bundle Node 22 and `better-sqlite3` with ad-hoc signing and no Apple notarization. Verify only the downloaded archive in the same directory as `SHA256SUMS` using `grep -F 'Bunny-Desk-0.3.2-arm64.dmg' SHA256SUMS | shasum -a 256 -c -` (swap `.dmg` for `.zip` when checking the ZIP). Keep standard macOS Gatekeeper and system security checks intact.
- User docs live in [README.md](README.md), [README.zh-CN.md](README.zh-CN.md), [RELEASE.md](RELEASE.md), and [llms.txt](llms.txt).

## Build, Install & Rollback Commands

Source builds require macOS 14+, Xcode Command Line Tools (Swift 5.10+), Node.js 22.19+ (22.x) or 24.2 through 26, and npm, plus `python3`, `make`, and Node headers for `better-sqlite3` depending on the local environment.

```bash
npm run doctor
npm ci --prefix Runtime --ignore-scripts
npm run package
npm run install:mac
```

- `npm run doctor` checks local prerequisites.
- `npm ci --prefix Runtime --ignore-scripts` installs Runtime dependencies for runtime tests.
- `npm run package` produces `dist/Bunny Desk.app` only.
- `npm run release:mac` builds and verifies a local DMG and ZIP with SHA256SUMS. It never publishes them.
- `npm run install:mac` installs runtime dependencies automatically and places the app at `~/Applications/Bunny Desk.app`.
- `npm run install:mac -- --rollback` reverts the installed application bundle only and does not restore user data.

## Key Tests & Profile Safety

Never modify or delete the user's real profile directory (`~/Library/Application Support/BunnyDesk/`). Always isolate runs with temporary directories or `BUNNY_DESK_PROFILE`.

```bash
npm ci --prefix Runtime --ignore-scripts
npm run smoke
npm test
```

- `npm run smoke` verifies direct dispatch offline in a temporary directory without model login.
- `npm test` runs the offline regression suite after runtime dependencies are installed.
- `npm run test:ui` and `npm run test:reader` run on macOS only and require an active graphical session.
- `npm run test:panels` checks real divider drags, layout limits, keyboard focus and page switches. Use `PANEL_NAV_ONLY=1 npm run test:panels` for History and Settings, including first and repeated clicks, export selection, drafts and cancellation. Set `PANEL_STRESS=1` to exercise 500 chat messages and 500 history entries.
- `npm run test:live` spends real account quota, requires explicit manual invocation, and must stay out of CI or automated acceptance loops.

## Runtime, Executors & Approval Boundaries

- **Main chat** uses only a logged-in local Codex CLI (`codex login`) as the Bunny coordinator model. Fixed v0.2 local shortcuts for greetings, progress, and stop are removed. New model responses include the source, call ID and elapsed time. Disconnects report an explicit error while keeping earlier messages intact. The static welcome card on launch is an onboarding guide.
- **Direct dispatch** via `/run` routes directly to a configured executable external CLI through the V2 dispatch service without a coordinator model.
- **Settings & connection probe** live in `设置 > 执行` and `设置 > 工具`. Clicking **`检测连接`** reads local Codex default and available models by probing only the CLI process without sending chat requests.
- **Batched tool calls** are supported by the `local-runtime-v2` kernel for multiple independent tool invocations.
- We tested **Codex CLI** locally for reading files and writing files after approval. Gemini via `agy`, Claude Code, and OpenCode each completed an approved task and returned a result saved by Bunny Desk. If the separate Google Gemini CLI preset returns `UNSUPPORTED_CLIENT` for your account, select `Gemini · agy` in **设置 → 执行**. Custom non-interactive `stdout` CLIs take an absolute executable path and one argument per line with literal `{prompt}` and `{cwd}` without a shell (`stdin` fallback when `{prompt}` is omitted). `/bin/cat` checks piping only and never produces a model reply.
- **Approvals & MCP** execute external binaries only after user approval. Permission mode is scoped to the current chat. New chats follow the global default for Codex project writes. Tasks with MCP enabled always require approval. Coordinator chat never uses MCP servers, keeping selected MCP servers restricted to Codex worker tasks. Keep execution approval gates enforced.

## Data, Backups & Maintenance Boundaries

- **Backups** live on the **历史对话** page and are generated manually, right before a confirmed reset, or right before a confirmed restore. Normal quit never triggers an automatic snapshot. External linked projects remain untouched, and switching, resetting, or restoring is blocked while tasks or approvals are active.
- **Desktop features** cover task details, same-task continuation, version history, per-turn file snapshots, material filtering and starring, question cards, memory, local schedules (requiring the app to stay open), history export/archive/handoff, legacy task continuity via a new upstream task on first continuation, and Markdown tables/code blocks with separate scroll and selection states across Preview and Source modes.
- **Upstream scripts & notices** include `scripts/bundle-official.mjs` (builds `Runtime/upstream/bunny` with workers, WASM, licenses, `bunny-task` skill, and Bunny prompt), `scripts/extract.cjs` (delivery checks), and `scripts/context.cjs` (memory and search). Keep root `LICENSE` (MIT) and `NOTICE` aligned with `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, `Runtime/upstream/LICENSE`, `Runtime/upstream/bunny/NOTICE`, and `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`.
- **Scope & hygiene** keep the SwiftUI and AppKit UI custom-built with no closed-source official desktop assets and no bundled user keys or configs. Expose supported V2 tools only, excluding official cloud services, the full plugin marketplace, and cross-device remote control. Keep role assignments and elapsed durations driven by live runtime events rather than hardcoded constants.
