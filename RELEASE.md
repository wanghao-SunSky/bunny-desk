# Bunny Desk v0.3.2

Open History and Settings faster, even in a long conversation.

长对话中，打开历史栏和设置更快了。

Tag page / 发布页 [v0.3.2](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2)

---

## English

### What changed in v0.3.2

- **Toggle History faster.** Open or close the sidebar without rebuilding the chat. Closing History clears any conversations you selected for batch export.
- **Get back to Settings faster.** Use the gear icon with the workbench open or collapsed. Bunny Desk reuses the execution form when you haven’t changed it.
- **Keep edits while you work.** Collapse the workbench to leave a settings draft in place. Choose Cancel or close Settings to discard unsaved edits. Permissions follow the current chat. Memory and schedules save independently.
- **Return to your document.** Open Settings while reading Markdown and close it to return to the same view and scroll position. Return and Esc no longer save or dismiss a collapsed settings form.

### Upgrading

Finish active tasks and save any drafts you need. In v0.3.0 or v0.3.1, create a backup from **历史对话**, then quit and replace the app. From v0.2, quit and copy `~/Library/Application Support/BunnyDesk/` to a safe location first. See the [v0.3.0 migration notes](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0) for changes to main chat and earlier tasks.

### Download & Install (macOS 14+ Apple Silicon)

Download the installer and checksum file from [v0.3.2](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2) into the same folder.

- [Bunny-Desk-0.3.2-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.dmg)
- [Bunny-Desk-0.3.2-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.zip)
- [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/SHA256SUMS)

Prebuilt archives target `arm64` on macOS 14+, bundle Node 22 and `better-sqlite3`, use ad-hoc signing, and are not notarized by Apple. Gatekeeper may warn on first launch. Verify only the file you downloaded before opening (replace `.dmg` with `.zip` if you downloaded the ZIP).

```bash
grep -F 'Bunny-Desk-0.3.2-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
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

### v0.3.2 主要变更

- **打开和收起历史栏更快。** 切换侧栏时不用重建整段对话。关闭历史栏后，批量导出勾选的会话会自动取消选中。
- **更快回到设置。** 工作台展开或收起时，都能直接点齿轮进入设置。执行设置没有改动时，下次打开可以复用原来的表单。
- **收起工作台，保留编辑进度。** 再次展开可以接着改。点「取消」或关闭设置会放弃本轮未保存的修改，重开显示已保存的值。权限跟随当前对话，记忆和定时任务各自独立保存。
- **回到刚才读到的地方。** 阅读 Markdown 时打开设置，关掉设置后会回到原来的预览或源码位置。工作台收起时，回车和 Esc 不会误保存或取消设置。

### 升级

等任务完成，保存需要的草稿。从 v0.3.0 或 v0.3.1 升级时，先在「历史对话」中备份，再退出并替换应用。从 v0.2 升级时，请先退出并备份 `~/Library/Application Support/BunnyDesk/`，主对话和旧任务续接的变化见 [v0.3.0 升级说明](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.0)。

### 下载与安装（macOS 14+ Apple Silicon）

将安装包与校验文件下载到同一目录（也可访问 [v0.3.2 发布页](https://github.com/wanghao-SunSky/bunny-desk/releases/tag/v0.3.2)）。

- [Bunny-Desk-0.3.2-arm64.dmg](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.dmg)
- [Bunny-Desk-0.3.2-arm64.zip](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/Bunny-Desk-0.3.2-arm64.zip)
- [SHA256SUMS](https://github.com/wanghao-SunSky/bunny-desk/releases/download/v0.3.2/SHA256SUMS)

预编译包面向 Apple Silicon（`arm64`）与 macOS 14+，内置 Node 22 和 `better-sqlite3`，使用 ad-hoc 签名且未经苹果公证，首次打开时 Gatekeeper 可能弹出未公证提示。请先在同目录核对所下载的单个文件（若下载 ZIP，将 `.dmg` 改为 `.zip`）。

```bash
grep -F 'Bunny-Desk-0.3.2-arm64.dmg' SHA256SUMS | shasum -a 256 -c -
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
