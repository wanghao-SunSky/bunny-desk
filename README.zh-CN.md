[English](README.md)

# Bunny Desk — MiniMax Code Bunny 开源桌面版（macOS SwiftUI）

Bunny Desk `v0.3.2` 是 MiniMax Code Bunny 的独立开源 macOS 桌面版，采用 MIT 许可。应用由原生 SwiftUI 和 AppKit 自建界面，底层以独立进程运行官方开源 `local-runtime-v2` 宿主，无需安装官方客户端或登录 MiniMax Code。自然语言调度使用本机已登录的 Codex CLI，执行层可以接入 Codex CLI、Gemini（通过 `agy`）和其他非交互 CLI。

[v0.3.2 发布页](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2) · [版本说明](RELEASE.md) · [Agent 接入指南](AGENTS.md) · [Markdown 放大图](docs/markdown.png)

**v0.3.2 加快了历史栏和设置的打开速度。** 工作台收起时也可以直接点设置。编辑到一半收起工作台，再展开可以接着改。点「取消」会放弃这次修改。读 Markdown 途中打开设置，关掉设置就能回到刚才读到的地方。

**直接拖动对话和工作台之间的竖线**。向左拖，给报告多留点空间。向右拖，给对话多留点空间。松手后自动记住宽度，双击竖线恢复标准宽度。菜单里也保留了「加宽工作台」。

Bunny Desk 会复用最近打开的页面。来回切换事项、任务详情、资料和动态时，阅读位置、资料筛选和「已结束」分组的展开状态都能保留。每个对话中的各项任务单独保存跟进草稿，退出应用后清空。

![Bunny Desk 工作台](docs/workbench.png)

从旧版升级时，请先[备份数据再替换应用](RELEASE.md#升级)。

## 3 步开始使用

预编译的 `v0.3.2` 安装包面向 Apple Silicon（`arm64`）与 macOS 14+，内置 Node 22 和 `better-sqlite3`，采用 ad-hoc 签名且未经苹果公证，首次打开时 Gatekeeper 可能提示未公证。

1. **下载安装包与校验文件**到同一目录，可前往 [v0.3.2 发布页](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2) 或直接获取 [Bunny-Desk-0.3.2-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.dmg)、[Bunny-Desk-0.3.2-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.zip) 和 [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/SHA256SUMS)。请仅核对下载的那一个文件（若下载 ZIP，把 `.dmg` 换成 `.zip`）。

```bash
grep -F 'Bunny-Desk-0.3.2-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
```

2. **把应用拖入 Applications**，打开 DMG 或解压 ZIP 后，将 `Bunny Desk.app` 拖进 `Applications` 目录。
3. **接通本机 CLI**，完成 `codex login` 即可开始主对话，也可以在 **`设置 > 执行`** 配好自定义外部执行器后用 `/run` 派发任务（例如 `/run 只回复 OK 不要调用工具`）。

**验证接入** 发送“你好啊”，点开回复的来源查看模型和耗时。若连接失败，打开 **连接设置** 检测连接，恢复草稿后再手动发送。

## 核心能力

- **本机 Codex 主对话**统一走已登录的本机 Codex CLI。v0.2 里的本地问候、进度、停止等固定自然语言捷径已删除。新模型回复可查看来源、调用编号和用时，断联时明确报错并保留旧消息。打开应用时看到的静态欢迎卡只是引导。
- **`/run` 显式直派**让你在没有 Codex 时，直接把任务交给已配置的可执行外部 CLI，复用同一套 V2 分派服务且不经过协调模型。
- **批量工具调用与工作台**基于 `local-runtime-v2` 内核，支持批量执行多项独立工具调用，涵盖任务详情、同任务续接、历史版本、每轮文件快照、资料筛选与星标、问题卡、记忆、本地定时（需保持应用运行），以及历史导出、归档和接力。
- **旧任务接续与 Markdown 阅读器**保留旧版任务读取与继续能力，首次继续会新建上游任务并留存旧结果与关联。阅读器支持表格和代码块，预览与源码模式各自独立记住滚动位置和选区（查看 [Markdown 放大图](docs/markdown.png)）。

## 接自己的 CLI

打开 **`设置 > 执行`** 和 **`设置 > 工具`**，可按需选择助手模型、任务模型、执行器、工具、技能以及 Codex 工作任务可用的 MCP。点击设置中的 **`检测连接`** 可读取本机 Codex 默认与可选模型，这一步只测试 CLI 进程，不会发送聊天请求。

- 本机实测 **Codex CLI** 可以读取文件，经批准后可写入文件。Gemini（通过 `agy`）、Claude Code 和 OpenCode 都完成了经批准的简单任务，Bunny Desk 已将回复保存为结果文件。独立的 Google Gemini CLI 预设若报 `UNSUPPORTED_CLIENT`，可在 **设置 → 执行** 中选择 `Gemini · agy`。
- **自定义非交互 CLI** 需接收任务文本，把结果输出到 `stdout` 后正常退出。填写可执行文件绝对路径和逐行参数，支持字面占位符 `{prompt}` 与 `{cwd}` 且不经 shell 执行（不填 `{prompt}` 时从 `stdin` 传入）。可用 `/bin/cat` 测试管道连通性，它只回显输入，不产生模型回复。
- **审批与 MCP 边界**保证外部程序只在用户批准后才运行。启用 MCP 的任务每次都要确认。输入框旁的权限只影响当前对话。新对话默认跟随全局，已派发任务保留原权限。调度器本身不调用 MCP，勾选的 MCP 只开放给 Codex 工作任务。

## 从源码运行与验证

源码构建需要 macOS 14+、Xcode Command Line Tools（Swift 5.10+）、Node.js 22.19+（22.x）或 24.2 至 26 和 npm，编译 `better-sqlite3` 视本机环境还需 `python3`、`make` 与 Node 头文件。

```bash
git clone --branch v0.3.2 --depth 1 https://github.com/wanghao-SunSky/bunny-desk.git
cd bunny-desk
npm run doctor
npm run install:mac
open "$HOME/Applications/Bunny Desk.app"
```

- `npm run install:mac` 会自动安装运行依赖并把应用装到 `~/Applications/Bunny Desk.app`。
- `npm run package` 仅输出 `dist/Bunny Desk.app`，`npm ci --prefix Runtime --ignore-scripts` 用于手动准备运行层测试依赖。

```bash
npm ci --prefix Runtime --ignore-scripts
npm run smoke
```

- `npm run smoke` 和 `npm test` 会在临时目录跑离线验证，不需要登录模型。
- `npm run test:ui` 在 macOS 图形桌面检查输入框、阅读器和工作台。单独验证分隔线拖动和页面切换可运行 `npm run test:panels`。`npm run test:live` 会消耗真实账号配额，只限手工执行。
- 欢迎贡献者提交 Issue 或 PR，动手前请先阅读 [AGENTS.md](AGENTS.md) 里的工程边界、审批约束和测试约定。

`npm run release:mac` 会构建并在本机校验 DMG、ZIP 和 SHA256SUMS，文件保存在 `dist/`。

## 数据备份、回退与限制

- **对话、任务和应用设置**保存在 `~/Library/Application Support/BunnyDesk/`（可用 `BUNNY_DESK_PROFILE` 切换目录）。源码与安装包不附带任何用户密钥或配置，网络和计费各自走对应 CLI 账号。
- **备份时机**全部位于 **历史对话** 页。正常退出不会自动建立快照，只有在 **历史对话** 手动备份，或在确认重置前、恢复前才会生成快照。
- **回退限制**不会改动外部关联项目，有任务或审批进行中不可切换、重置或恢复。仓库中运行 `npm run install:mac -- --rollback` 只回退应用本身，不还原数据。
- **范围限制**方面，UI 完全自建，仅开放支持的 V2 调度与工具能力，不包含官方云服务、全量插件商城和跨设备远控。

## 上游运行时、声明与许可

- 底层以独立进程运行 [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967)（`local-runtime-v2`）的完整 `createLocalRuntimeHostV2`，配合 `scripts/bundle-official.mjs`、`scripts/extract.cjs` 和 `scripts/context.cjs` 工作。
- 本项目源码采用 MIT 许可，根目录 `LICENSE` 与 `NOTICE` 并存，上游声明位于 `Runtime/upstream/SOURCE`、`Runtime/upstream/NOTICE`、`Runtime/upstream/LICENSE`，额外引擎说明见 `Runtime/upstream/bunny/NOTICE` 和 `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`。
