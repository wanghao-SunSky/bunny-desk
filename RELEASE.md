# Bunny Desk v0.3.1

Drag to resize the workbench and switch between projects, tasks, files and activity more quickly.

工作台支持拖动调宽，事项、任务详情、资料和动态之间切换更快。

Tag page / 发布页 [v0.3.1](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.1)

---

## English

### What changed in v0.3.1

- **Resize the workbench.** Drag the line between chat and the workbench left to widen the panel or right to narrow it. Release to save the width, even across restarts. Double-click to reset. The **加宽工作台** menu command is still available.
- **Pick up where you left off.** Recent views stay mounted as you move between projects, task details, files and activity. You keep your reading position, file filters and expanded task groups. Follow-up drafts stay separate for each task and chat until you quit.
- **See how many files are hidden.** The files tab shows the total. When files are collapsed, the list also shows how many are visible and how many more you can reveal.
- **Keep typing as you resize.** Narrowing the chat no longer interrupts draft updates when the text field gets very small.

### Upgrading

Finish active tasks and save any drafts you need. In v0.3.0, create a backup from **历史对话**, then quit and replace the app. From v0.2, quit and copy `~/Library/Application Support/BunnyDesk/` to a safe location first. See the [v0.3.0 migration notes](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0) for changes to main chat and earlier tasks.

### Download & Install (macOS 14+ Apple Silicon)

Download the installer and checksum file from [v0.3.1](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.1) into the same folder.

- [Bunny-Desk-0.3.1-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.1/Bunny-Desk-0.3.1-arm64.dmg)
- [Bunny-Desk-0.3.1-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.1/Bunny-Desk-0.3.1-arm64.zip)
- [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.1/SHA256SUMS)

Prebuilt archives target `arm64` on macOS 14+, bundle Node 22 and `better-sqlite3`, use ad-hoc signing, and are not notarized by Apple. Gatekeeper may warn on first launch. Verify only the file you downloaded before opening (replace `.dmg` with `.zip` if you downloaded the ZIP).

```bash
grep -F 'Bunny-Desk-0.3.1-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
```

1. Open the DMG (or unzip the archive) and drag `Bunny Desk.app` into `Applications`.
2. Run `codex login` for main chat, or configure an external CLI in **`设置 > 执行`** and start tasks with `/run`.
3. For source builds, run `npm run doctor` and `npm run install:mac` inside the repository.

### Upstream & Notices

- Upstream runtime source comes from [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967) (`local-runtime-v2`), built with `scripts/bundle-official.mjs` alongside `scripts/extract.cjs` and `scripts/context.cjs`.
- Root `LICENSE` (MIT) and `NOTICE` coexist alongside `Runtime/upstream/SOURCE`, `Runtime/upstream/NOTICE`, `Runtime/upstream/LICENSE`, `Runtime/upstream/bunny/NOTICE`, and `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`.

### Scope & Limits

- Custom SwiftUI and AppKit UI with supported V2 orchestration and tool adapters only.
- Excludes official cloud services, the full plugin marketplace, and cross-device remote control.
- Contains no bundled user keys or personal configs. Network traffic and billing follow each CLI account.

---

## 简体中文

### v0.3.1 主要变更

- **拖动调整工作台宽度。** 对话和工作台之间的竖线可以直接拖动，向左加宽，向右收窄。松手后记住宽度，下次打开沿用。双击竖线恢复标准宽度。菜单里仍可选择「加宽工作台」。
- **切换后接着看。** 事项、任务详情、资料和动态会复用最近打开的页面，保留阅读位置、资料筛选和「已结束」分组的展开状态。每个对话下的不同任务各自保留跟进草稿，退出应用后清空。
- **看清还有多少资料。** 资料标签显示总数。有折叠项时，列表还会显示当前数量和可展开的项数。
- **边拖边写。** 修复对话区变窄时，输入框里的文字可能没有同步到草稿的问题。

### 升级

等任务完成，保存需要的草稿。从 v0.3.0 升级时，先在「历史对话」中备份，再退出并替换应用。从 v0.2 升级时，请先退出并备份 `~/Library/Application Support/BunnyDesk/`，主对话和旧任务续接的变化见 [v0.3.0 升级说明](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0)。

### 下载与安装（macOS 14+ Apple Silicon）

将安装包与校验文件下载到同一目录（也可访问 [v0.3.1 发布页](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.1)）。

- [Bunny-Desk-0.3.1-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.1/Bunny-Desk-0.3.1-arm64.dmg)
- [Bunny-Desk-0.3.1-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.1/Bunny-Desk-0.3.1-arm64.zip)
- [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.1/SHA256SUMS)

预编译包面向 Apple Silicon（`arm64`）与 macOS 14+，内置 Node 22 和 `better-sqlite3`，使用 ad-hoc 签名且未经苹果公证，首次打开时 Gatekeeper 可能弹出未公证提示。请先在同目录核对所下载的单个文件（若下载 ZIP，将 `.dmg` 改为 `.zip`）。

```bash
grep -F 'Bunny-Desk-0.3.1-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
```

1. 打开 DMG 或解压 ZIP，把 `Bunny Desk.app` 拖入 `Applications`。
2. 执行 `codex login` 即可使用主对话，或在 **`设置 > 执行`** 配好外部执行器后用 `/run` 派发任务。
3. 如需从源码安装，在仓库目录执行 `npm run doctor` 与 `npm run install:mac`。

### 上游来源与声明

- 上游运行时源自 [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967)（`local-runtime-v2`），通过 `scripts/bundle-official.mjs` 构建，并配合 `scripts/extract.cjs` 与 `scripts/context.cjs`。
- 根目录 `LICENSE`（MIT）与 `NOTICE` 并存，另有 `Runtime/upstream/SOURCE`、`Runtime/upstream/NOTICE`、`Runtime/upstream/LICENSE`，以及 `Runtime/upstream/bunny/NOTICE` 和 `Runtime/upstream/bunny/npm-THIRD-PARTY-NOTICES.txt`。

### 边界与限制

- 界面由 SwiftUI 和 AppKit 完全自建，仅开放支持的 V2 调度与工具范围。
- 不包含官方云服务、全量插件商城与跨设备远控。
- 不附带任何用户密钥或配置，网络链路与费用按各自 CLI 账号计算。
