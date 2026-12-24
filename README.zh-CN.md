[English](README.md)

# Bunny Desk · MiniMax Code Bunny 开源桌面版

Bunny Desk 是 MiniMax Code Bunny 的独立开源 macOS 桌面版。原生 SwiftUI 界面背后，任务调度复用了 MiniMax Code 的开源代码，执行任务用你自己的 Codex、Gemini、Claude Code、OpenCode 或其他命令行 Agent。

[下载 Apple Silicon 版](https://github.com/wanghao-SunSky/bunny-desk/releases/latest/download/Bunny-Desk-0.2.0-arm64.zip) · [Agent 接入指南](AGENTS.md) · [Markdown 预览](docs/markdown.png)

![Bunny Desk workbench](docs/workbench.png)

> 独立社区项目，简体中文界面。历史记录保存在本机，模型调用使用你自己的 CLI 账号。

## 下载与安装（macOS 14+）

建议优先从源码构建，需 Xcode 命令行工具（Swift 5.10+）、Node.js 22.13+ 与 npm：

```bash
git clone https://github.com/wanghao-SunSky/bunny-desk.git
cd bunny-desk
npm run doctor
npm run install:mac
open "$HOME/Applications/Bunny Desk.app"
```

构建脚本会自动安装运行依赖并将应用装到 `~/Applications/Bunny Desk.app`。仅打包输出 `dist/Bunny Desk.app` 可运行 `npm run package`；手工装运行依赖只需 `npm ci --prefix Runtime --ignore-scripts`。

[GitHub Releases](https://github.com/wanghao-SunSky/bunny-desk/releases) 提供 Apple Silicon 预编译包 `Bunny-Desk-0.2.0-arm64.zip`（含 Node 22、ad-hoc 签名、未公证）及 `SHA256SUMS`。

## 首次使用

- 主脑自然语言协调需已登录 Codex CLI（`codex login`）。
- 配置其他执行器可用 `/run` 跳过主脑，如 `/run 只回复 OK 不要调用工具`。
- 支持分事项/并行、执行前批准、停止重试，以及文件交付检查与最多一次返工（不做通用语义保证）。
- 记忆指令：`记住：周报分三段`、`查看记忆`、`忘记 m-01`。快捷键：`Enter` 发送，`Shift+Enter` 换行，`↑` 历史。

## Agent 适配

在右上角打开设置。要换执行器，请在「执行方式」中选择「自定义程序」，再点「选择 Agent…」。

- **真机跑通**：Codex CLI、`agy` Gemini。
- **可选命令预设**（视本机安装与授权而定，未全部实测）：Claude Code、Gemini CLI、OpenCode。
- **任意非交互 CLI**：接受标准输入、输出 stdout、成功退出码 `0`。填绝对路径，参数每行一个，支持 `{prompt}` 与 `{cwd}`；不使用 shell，使用外部程序自身权限并执行前确认。请先用 `/bin/cat` 验证。

## 排错与数据目录

- 默认本地数据位于 `~/Library/Application Support/BunnyDesk/`，可通过 `BUNNY_DESK_PROFILE` 指定测试目录。
- 环境异常先跑 `npm run doctor`；主脑鉴权问题运行 `codex login`；自定义 CLI 问题先换 `/bin/cat` 排查。

## 开发与测试

无账号也能验证调度链路。运行 `npm ci --prefix Runtime --ignore-scripts && npm run smoke`，临时工作区会使用本地回显程序测试批准、交付和重启恢复。

- `npm ci --prefix Runtime --ignore-scripts && npm test`：合成回归测试
- `npm run test:ui`：原生 UI 测试
- `npm run test:live`：调用已登录 Codex 与 `agy` 的实机测试（请勿自动运行）

## 上游与许可

核心调度代码（`initializeAssignments`、任务状态流转、任务报告、审查计划、文件检查、记忆文件存储、会话搜索预检与主脑提示词原则）提取自 [MiniMax-AI/minimax-code 0.8.5](https://github.com/MiniMax-AI/minimax-code/tree/83d6ef829e74471eef2ab0adfac9fad361c71967)（见 `scripts/extract.cjs` 与 `scripts/context.cjs`）。来源与声明见 `Runtime/upstream/SOURCE`、`Runtime/upstream/NOTICE`、`Runtime/upstream/LICENSE`。本项目采用 MIT 许可。
