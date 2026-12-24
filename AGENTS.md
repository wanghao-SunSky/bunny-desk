# AGENTS.md

Repository reference for installing, testing, and maintaining Bunny Desk (`v0.2.0`, MIT).

## Overview

Bunny Desk is an independent open-source macOS 14+ SwiftUI desktop implementation of MiniMax Code Bunny. It combines a from-scratch SwiftUI app, Codex coordinator adapter, CLI worker runner, SQLite local store, and Markdown reader with orchestration logic extracted from `MiniMax-AI/minimax-code` 0.8.5 (`83d6ef829e74471eef2ab0adfac9fad361c71967`). The app UI is in Simplified Chinese.

## Prerequisites

- macOS 14+
- Xcode Command Line Tools (Swift 5.10+)
- Node.js 22.13+ and npm

## Build & Install

```bash
npm run doctor                               # Verify Swift, Node, and environment
npm ci --prefix Runtime --ignore-scripts     # Manual runtime dependency install (build scripts also install automatically)
npm run package                              # Build dist/Bunny Desk.app only
npm run install:mac                          # Build and install to ~/Applications/Bunny Desk.app
```

## Offline acceptance

Run `npm ci --prefix Runtime --ignore-scripts && npm run smoke` from the repository root. Expect `PASS approval, request replay, result, recovery`. This uses a temporary profile and a local echo process. No login or model call is needed. A CLI preset can be selected under 设置 → 执行方式 → 自定义程序 → 选择 Agent….

## Testing

- `npm ci --prefix Runtime --ignore-scripts && npm test` — synthetic regression suite (safe for CI and local verification).
- `npm run test:ui` — native macOS UI test suite.
- `npm run test:live` — live end-to-end tests using logged-in Codex CLI and `agy`; do not run automatically or in unattended loops.

## Runtime & Data Isolation

- Default local profile directory: `~/Library/Application Support/BunnyDesk/`.
- Set `BUNNY_DESK_PROFILE=/path/to/profile` to isolate test runs from user data.
- Natural-language coordination requires an authenticated Codex CLI (`codex login`).
- Direct executor smoke test without coordinator: `/run 只回复 OK 不要调用工具`.
- External non-interactive CLI test binary: `/bin/cat` (reads stdin, writes stdout, exits `0`).

## Maintenance Guidelines

- **Upstream boundary**: Core orchestration files (`initializeAssignments`, assignment state transitions, task reports, review plan, file checks, memory file store, conversation search precheck, and coordinator prompt principles) are extracted via `scripts/extract.cjs` and `scripts/context.cjs`. When updating upstream extractions, update `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, and `Runtime/upstream/LICENSE` together.
- **Execution safety**: Custom CLI executors must take an absolute binary path and per-line arguments supporting `{prompt}` and `{cwd}`, execute without invoking a shell, inherit the external binary's own permissions, and keep the pre-execution confirmation step intact.
- **Scope**: Keep Bunny Desk local-first with no bundled credentials, no cloud sync, and no closed-source UI assets.
