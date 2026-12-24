# Bunny Desk v0.3.0

Bunny Desk `v0.3.0` is an independent open-source macOS desktop app for MiniMax Code Bunny (native SwiftUI and AppKit, MIT License).

Bunny Desk `v0.3.0` 正式版发布。这是 MiniMax Code Bunny 的独立开源 macOS 桌面版，采用原生 SwiftUI 与 AppKit 界面及 MIT 许可。

Tag page / 发布页 [v0.3.0](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0)

---

## English

### Download & Install (macOS 14+ Apple Silicon)

Download the installer and checksum file from [v0.3.0](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0) into the same folder.

- [Bunny-Desk-0.3.0-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.0/Bunny-Desk-0.3.0-arm64.dmg)
- [Bunny-Desk-0.3.0-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.0/Bunny-Desk-0.3.0-arm64.zip)
- [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.0/SHA256SUMS)

Prebuilt archives target `arm64` on macOS 14+, bundle Node 22 and `better-sqlite3`, use ad-hoc signing, and are not notarized by Apple. Gatekeeper may warn on first launch. Verify only the file you downloaded before opening (replace `.dmg` with `.zip` if you downloaded the ZIP).

```bash
grep -F 'Bunny-Desk-0.3.0-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
```

1. Open the DMG (or unzip the archive) and drag `Bunny Desk.app` into `Applications`.
2. Run `codex login` for main chat, or configure an external CLI in **`设置 > 执行`** and start tasks with `/run`.
3. For source builds, run `npm run doctor` and `npm run install:mac` inside the repository.

### What Changed in v0.3.0

- **Separate `local-runtime-v2` host** runs the full `createLocalRuntimeHostV2` from `MiniMax-AI/minimax-code` `0.8.5` with support for batching multiple independent tool calls.
- **Unified local Codex main chat** removes the fixed v0.2 local shortcuts for greetings, progress, and stop. New model responses include the source, call ID and elapsed time. Disconnects report an explicit error while keeping earlier messages intact. The static welcome card on launch is an onboarding guide.
- **Settings probe & executors** add **`检测连接`** to read local Codex default and available models by testing only the CLI process without sending chat requests. We tested Codex CLI locally for reading files and writing files after approval. Gemini via `agy`, Claude Code, and OpenCode each completed an approved task and returned a result saved by Bunny Desk. If the separate Google Gemini CLI preset returns `UNSUPPORTED_CLIENT` for your account, select `Gemini · agy` in **设置 → 执行**. Any compatible non-interactive `stdout` CLI can be wired directly without a shell (`/bin/cat` checks piping only).
- **Direct `/run` & authorization boundaries** allow dispatching to external executors without a coordinator model. External binaries run only after user approval, and MCP-enabled tasks require approval in every mode. Permission mode is scoped to the current chat. New chats follow the global default for Codex project writes. Coordinator chat never uses MCP servers.
- **Workbench & reader** cover task details, same-task continuation, version history, per-turn file snapshots, material filtering and starring, question cards, memory, local schedules (while the app stays open), history export/archive/handoff, and a Markdown reader with tables, code blocks, and independent scroll and selection states in Preview and Source modes.

### Upgrading from v0.2

- Quit Bunny Desk after all work has finished. Copy `~/Library/Application Support/BunnyDesk/` to a safe location before replacing v0.2. Once upgraded, use **历史对话** for manual backups.
- Fixed v0.2 local greeting, progress, and stop shortcuts are gone. Main chat now requires `codex login`, or use `/run` with a configured external executor.
- Existing tasks stay readable and continuable. The first continuation opens a new upstream task while preserving earlier results and links.
- To roll back the application bundle from a source checkout, run `npm run install:mac -- --rollback`. This reverts the app only and does not restore data.

### Upstream & Notices

- Upstream runtime source comes from [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967) (`local-runtime-v2`), built with `scripts/bundle-official.mjs` alongside `scripts/extract.cjs` and `scripts/context.cjs`.
- Root `LICENSE` (MIT) and `NOTICE` coexist alongside `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, `Runtime/upstream/LICENSE`, `Runtime/upstream/bunny/NOTICE`, and `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`.

### Scope & Limits

- Custom SwiftUI and AppKit UI with supported V2 orchestration and tool adapters only.
- Excludes official cloud services, the full plugin marketplace, and cross-device remote control.
- Contains no bundled user keys or personal configs. Network traffic and billing follow each CLI account.

---

## 简体中文

### 下载与安装（macOS 14+ Apple Silicon）

将安装包与校验文件下载到同一目录（也可访问 [v0.3.0 发布页](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0)）。

- [Bunny-Desk-0.3.0-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.0/Bunny-Desk-0.3.0-arm64.dmg)
- [Bunny-Desk-0.3.0-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.0/Bunny-Desk-0.3.0-arm64.zip)
- [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.0/SHA256SUMS)

预编译包面向 Apple Silicon（`arm64`）与 macOS 14+，内置 Node 22 和 `better-sqlite3`，使用 ad-hoc 签名且未经苹果公证，首次打开时 Gatekeeper 可能弹出未公证提示。请先在同目录核对所下载的单个文件（若下载 ZIP，将 `.dmg` 改为 `.zip`）。

```bash
grep -F 'Bunny-Desk-0.3.0-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
```

1. 打开 DMG 或解压 ZIP，把 `Bunny Desk.app` 拖入 `Applications`。
2. 执行 `codex login` 即可使用主对话，或在 **`设置 > 执行`** 配好外部执行器后用 `/run` 派发任务。
3. 如需从源码安装，在仓库目录执行 `npm run doctor` 与 `npm run install:mac`。

### v0.3.0 主要变更

- **独立 `local-runtime-v2` 宿主**完整运行 `MiniMax-AI/minimax-code` `0.8.5` 的 `createLocalRuntimeHostV2`，支持内核批量执行多项独立工具调用。
- **主对话使用本机 Codex**，删除了 v0.2 的本地问候、进度、停止等固定自然语言捷径。新模型回复可查看来源、调用编号和用时，断联时明确报错并保留旧消息，打开应用时的静态欢迎卡只是引导。
- **连接检测与多 CLI 执行层**在设置中提供 **`检测连接`**，可读取本机 Codex 默认与可选模型，只测试 CLI 进程，不发聊天。本机实测 Codex CLI 可以读取文件，经批准后可写入文件。Gemini（通过 `agy`）、Claude Code 和 OpenCode 都完成了经批准的简单任务，Bunny Desk 已将回复保存为结果文件。独立的 Google Gemini CLI 预设若报 `UNSUPPORTED_CLIENT`，可在 **设置 → 执行** 中选择 `Gemini · agy`。也支持接入任意兼容非交互 `stdout` CLI（`/bin/cat` 仅作管道回显检查）。
- **`/run` 直派与授权边界**支持在无协调模型时直接驱动外部执行器。外部程序仅在用户批准后执行，启用 MCP 的任务每次都要确认。输入框旁的权限只影响当前对话。新对话默认跟随全局，已派发任务保留原权限，调度器本身不调用 MCP。
- **工作台与阅读器**涵盖任务详情、同任务续接、历史版本、每轮文件快照、资料筛选和星标、问题卡、记忆、本地定时（需应用保持运行）、历史导出/归档/接力，以及支持表格和代码块的 Markdown 阅读器（预览与源码独立保留滚动与选区）。

### 从 v0.2 升级

- 等所有任务结束后退出应用，先备份 `~/Library/Application Support/BunnyDesk/` 目录，再替换 v0.2。升级后可在 **历史对话** 页手动备份。
- v0.2 的固定本地问候、进度、停止捷径已移除，升级后主对话需要 `codex login`，也可使用外部执行器加 `/run`。
- 旧版任务依然可读可续，首次继续会新建上游任务并保留旧结果与关联。
- 如需从源码仓库回退应用，运行 `npm run install:mac -- --rollback`。该命令只回退应用本身，不还原数据。

### 上游来源与声明

- 上游运行时源自 [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967)（`local-runtime-v2`），通过 `scripts/bundle-official.mjs` 构建，并配合 `scripts/extract.cjs` 与 `scripts/context.cjs`。
- 根目录 `LICENSE`（MIT）与 `NOTICE` 并存，另有 `Runtime/upstream/SOURCE`、`Runtime/upstream/NOTICE`、`Runtime/upstream/LICENSE`，以及 `Runtime/upstream/bunny/NOTICE` 和 `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`。

### 边界与限制

- 界面由 SwiftUI 和 AppKit 完全自建，仅开放支持的 V2 调度与工具范围。
- 不包含官方云服务、全量插件商城与跨设备远控。
- 不附带任何用户密钥或配置，网络链路与费用按各自 CLI 账号计算。
