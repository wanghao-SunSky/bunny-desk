[简体中文](README.zh-CN.md)

# Bunny Desk — Open-Source macOS Desktop App for MiniMax Code Bunny (SwiftUI)

Bunny Desk `v0.3.2` is an independent open-source macOS desktop app for MiniMax Code Bunny under the MIT License. Built with native SwiftUI and AppKit in Simplified Chinese, it runs the open-source MiniMax Code `local-runtime-v2` host in a separate process. A signed-in local Codex CLI coordinates chat. Workers can use Codex, Gemini via `agy`, or your own non-interactive CLI. No MiniMax client or MiniMax account is required.

[v0.3.2 Release](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2) · [Release Notes](RELEASE.md) · [Agent Guide](AGENTS.md) · [Markdown Preview](docs/markdown.png)

**Faster History and Settings in v0.3.2.** Open History from chat or jump to Settings even when the workbench is collapsed. Collapse the workbench to keep editing later, or choose Cancel to discard unsaved changes. If you opened Settings while reading Markdown, closing Settings brings you back to the same spot.

**Drag the divider** between chat and the workbench. Drag left for more room to read a report or right for more chat space. Bunny Desk remembers the width when you release the mouse. Double-click to reset it, or choose **加宽工作台** in the workbench menu to widen it in one click.

Bunny Desk reuses recent views as you switch between projects, task details, files and activity. You keep your place, file filters and expanded task groups. Follow-up drafts stay with each task in each chat until you quit.

![Bunny Desk workbench](docs/workbench.png)

Upgrading an existing installation? [Back up your data before replacing the app](RELEASE.md#upgrading).

## Quick Start (3 Steps)

Prebuilt `v0.3.2` archives target Apple Silicon (`arm64`) on macOS 14+ and bundle Node 22 with `better-sqlite3`. They use ad-hoc signing without Apple notarization, so macOS Gatekeeper may show an unnotarized-app prompt on first launch.

1. **Download the app and checksums** into the same folder from [v0.3.2 Release](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2) using direct links for [Bunny-Desk-0.3.2-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.dmg), [Bunny-Desk-0.3.2-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.zip), and [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/SHA256SUMS). Verify only the single file you downloaded (replace `.dmg` with `.zip` if you downloaded the ZIP).

```bash
grep -F 'Bunny-Desk-0.3.2-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
```

2. **Drag into Applications** after opening the DMG or extracting the ZIP so `Bunny Desk.app` sits inside `Applications`.
3. **Connect a local CLI** by signing in with `codex login` for main chat, or configuring an external CLI in **`设置 > 执行`** and launching tasks with `/run` (such as `/run 只回复 OK 不要调用工具`).

**Check the connection** by sending a greeting. Open the reply’s source to inspect the model and timing. If disconnected, use **连接设置** to check the model, recover the draft and send it again manually.

## Core Capabilities

- **Local Codex main chat** sends all everyday conversation through a logged-in local Codex CLI. Fixed v0.2 local shortcuts for greetings, progress, and stop have been removed. New model responses include the source, call ID and elapsed time. If Codex disconnects, the app reports an explicit error and keeps earlier messages intact. The static welcome card shown on launch acts as an onboarding guide.
- **Direct `/run` dispatch** lets users without Codex route tasks straight to a configured external executable CLI through the V2 dispatch service with no coordinator model.
- **Batched tool calls & task workbench** run on the `local-runtime-v2` kernel, supporting batched multiple independent tool calls, task details, same-task continuation, version history, per-turn file snapshots, material filtering and starring, question cards, memory, local schedules (while the app stays open), and history export, archive, and handoff.
- **Legacy task continuity & Markdown reader** keep older tasks readable and continuable by opening a new upstream task on first continuation while preserving earlier results and links. The Markdown reader supports tables and code blocks with separate scroll and selection states across Preview and Source modes ([full-size preview](docs/markdown.png)).

## Connect Your CLI

Open **`设置 > 执行`** and **`设置 > 工具`** to pick the assistant model, task model, executor, tools, skills, and Codex worker MCP servers on demand. Clicking **`检测连接`** in Settings reads the local Codex default and available models by probing only the CLI process without sending chat requests.

- We tested **Codex CLI** locally for reading files and writing files after approval. Gemini via `agy`, Claude Code, and OpenCode each completed an approved task and returned a result saved by Bunny Desk. If the separate Google Gemini CLI preset returns `UNSUPPORTED_CLIENT` for your account, select `Gemini · agy` in **设置 → 执行**.
- **Custom non-interactive CLIs** must accept a text prompt, write the result to `stdout`, and exit successfully. Provide an absolute executable path and one argument per line with literal `{prompt}` and `{cwd}` placeholders without a shell (omitting `{prompt}` passes the prompt via `stdin`). Use `/bin/cat` to test piping only without generating a model reply.
- **Approvals & MCP isolation** launch external CLI binaries only after user approval. Permission mode is scoped to the current chat. New chats follow the global default for Codex project writes. Tasks with MCP enabled always require approval. The coordinator never calls MCP servers, keeping selected MCP servers scoped to Codex worker tasks.

## Build from Source & Verify

Source builds require macOS 14+, Xcode Command Line Tools (Swift 5.10+), Node.js 22.19+ (22.x) or 24.2 through 26, and npm, plus `python3`, `make`, and Node headers for `better-sqlite3` depending on your machine.

```bash
git clone --branch v0.3.2 --depth 1 https://github.com/wanghao-SunSky/bunny-desk.git
cd bunny-desk
npm run doctor
npm run install:mac
open "$HOME/Applications/Bunny Desk.app"
```

- `npm run install:mac` installs runtime dependencies automatically and puts the app at `~/Applications/Bunny Desk.app`.
- `npm run package` outputs `dist/Bunny Desk.app` only, and `npm ci --prefix Runtime --ignore-scripts` installs runtime dependencies for local checks.

```bash
npm ci --prefix Runtime --ignore-scripts
npm run smoke
```

- `npm run smoke` and `npm test` run offline checks in temporary directories without model login.
- `npm run test:ui` runs native input, reader and workbench checks in a macOS graphical session. Use `npm run test:panels` to check divider drags and navigation alone. Reserve `npm run test:live` for manual runs as it consumes real account quota.
- Contributors can check [AGENTS.md](AGENTS.md) for architecture boundaries, approval rules, and test conventions before opening issues or pull requests.

`npm run release:mac` builds and verifies a DMG, ZIP and SHA256SUMS locally in `dist/`.

## Local Data, Backup, Rollback & Scope

- **Chats, tasks and application settings** live in `~/Library/Application Support/BunnyDesk/` (override with `BUNNY_DESK_PROFILE`). Builds and repository files never bundle user keys or personal configs, and each CLI uses its own account and billing.
- **Backups** live on the **历史对话** page. Normal quit creates no automatic snapshot. Bunny Desk snapshots managed data only when triggered manually in **历史对话**, or right before a confirmed reset or restore.
- **Rollback** leaves external linked folders untouched, and switching, resetting, or restoring is blocked while a task or approval is active. Running `npm run install:mac -- --rollback` inside the repo reverts the app bundle only without restoring data.
- **Scope** covers a custom SwiftUI and AppKit UI plus supported V2 orchestration and tool adapters. Official cloud services, the full plugin marketplace, and cross-device remote control are not included.

## Upstream Runtime & License

- Runs the full `createLocalRuntimeHostV2` host from [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967) (`local-runtime-v2`) in a separate process via `scripts/bundle-official.mjs`, alongside `scripts/extract.cjs` and `scripts/context.cjs`.
- Bunny Desk source code uses the MIT License. Root `LICENSE` and `NOTICE` coexist with `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, `Runtime/upstream/LICENSE`, `Runtime/upstream/bunny/NOTICE`, and `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`.
