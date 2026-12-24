import {
  warmCoordinator,
  coordinate,
  closeCoordinator,
} from "./coordinator.mjs";
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join, isAbsolute } from "node:path";
import { existsSync, readFileSync, accessSync, constants } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const schema = fileURLToPath(new URL("./route.json", import.meta.url));
export const codex = [
  process.env.BUNNY_CODEX_PATH,
  ...(process.env.PATH || "")
    .split(":")
    .filter((p) => p.startsWith("/"))
    .map((p) => join(p, "codex")),
  join(homedir(), ".local/bin/codex"),
  "/opt/homebrew/bin/codex",
  "/usr/local/bin/codex",
  "/Applications/Codex.app/Contents/Resources/codex",
].find((p) => p && isAbsolute(p) && existsSync(p));
export function flags(worker, settings) {
  const opts = [
    "notify=[]",
    "project_doc_max_bytes=0",
    "features.apps=false",
    "features.plugins=false",
    "features.hooks=false",
    "features.multi_agent=false",
    "features.memories=false",
    "features.in_app_browser=false",
  ];
  const effort = worker
    ? settings.taskEffort
    : settings.coordinatorEffort || "low";
  if (["low", "medium", "high", "xhigh"].includes(effort))
    opts.push("model_reasoning_effort=" + JSON.stringify(effort));
  if (!worker) opts.push("features.shell_tool=false", 'web_search="disabled"');
  else opts.push('web_search="live"');
  const file = join(
    process.env.CODEX_HOME || join(homedir(), ".codex"),
    "config.toml",
  );
  if (existsSync(file)) {
    for (const [, id] of readFileSync(file, "utf8").matchAll(
      /^\s*\[\s*mcp_servers\s*\.\s*["']?([\w-]+)/gm,
    ))
      opts.push("mcp_servers." + id + ".enabled=false");
  }
  return opts.flatMap((x) => ["-c", x]);
}
export function validCommand(settings) {
  if (settings.agent === "custom") {
    if (!isAbsolute(settings.command))
      throw Error("请填写 Agent 可执行文件的绝对路径。");
    try {
      accessSync(settings.command, constants.X_OK);
    } catch {
      throw Error("无法执行所选的 Agent，请检查路径和权限。");
    }
  }
}
const children = new Set();
export function preparePlanner(settings, cwd) {
  if (!codex || process.env.BUNNY_SKIP_PREWARM === "1") return;
  warmCoordinator({
    command: codex,
    flags: flags(false, settings),
    cwd,
    settings,
  });
}
export function terminateAll() {
  closeCoordinator();
  for (const stop of [...children]) stop();
}
const describe = {
  command_execution: "正在执行命令",
  file_change: "正在修改文件",
  web_search: "正在检索资料",
  mcp_tool_call: "正在调用工具",
  reasoning: "正在分析任务",
};
export async function execute(options) {
  if (options.kind === "plan" && codex) {
    try {
      return await coordinate({
        ...options,
        command: codex,
        schema,
        flags: flags(false, options.settings),
      });
    } catch (error) {
      if (!error.beforeTurn || options.signal?.aborted) throw error;
    }
  }
  return await executeCLI(options);
}
function executeCLI({
  prompt,
  cwd,
  settings,
  kind = "worker",
  thread,
  signal,
  onUpdate = () => {},
  onThread = () => {},
  onFile = () => {},
}) {
  const custom = kind === "worker" && settings.agent === "custom";
  let command = codex,
    args,
    stdin = prompt;
  if (custom) {
    validCommand(settings);
    command = settings.command;
    args = settings.arguments.map((x) =>
      x.replaceAll("{cwd}", () => cwd).replaceAll("{prompt}", () => prompt),
    );
    if (settings.arguments.some((x) => x.includes("{prompt}"))) stdin = "";
  } else {
    if (!command) throw Error("未找到 Codex CLI。");
    const worker = kind === "worker";
    args = [
      ...flags(worker, settings),
      "exec",
      "--json",
      "--skip-git-repo-check",
      "-C",
      cwd,
      "--sandbox",
      worker && settings.writable ? "workspace-write" : "read-only",
    ];
    const model = worker
      ? settings.model
      : settings.coordinatorModel || settings.model;
    if (model) args.push("-m", model);
    if (kind === "plan") args.push("--output-schema", schema);
    if (!worker) args.push("--ephemeral");
    if (worker && thread) args.push("resume", thread);
    args.push("-");
  }
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(Error("已停止"));
    const p = spawn(command, args, {
      cwd,
      detached: true,
      stdio: ["pipe", "pipe", "pipe"],
      shell: false,
    });
    let last = "",
      stderr = "",
      failure = "",
      done = false,
      killer,
      stopped = false;
    const stop = () => {
      if (stopped || done) return;
      stopped = true;
      if (p.pid) {
        try {
          process.kill(-p.pid, "SIGTERM");
        } catch {}
        killer = setTimeout(() => {
          try {
            process.kill(-p.pid, "SIGKILL");
          } catch {}
        }, 1600);
      }
    };
    children.add(stop);
    const timeout = setTimeout(
      () => {
        failure = "执行超时";
        stop();
      },
      kind === "worker" ? 3600000 : 120000,
    );
    signal?.addEventListener("abort", stop, { once: true });
    p.stdin.on("error", () => {});
    p.stderr.setEncoding("utf8").on("data", (x) => {
      stderr = (stderr + x).slice(-1500);
    });
    if (custom)
      p.stdout.setEncoding("utf8").on("data", (x) => {
        if (last.length + x.length > 2000000) {
          failure = "输出超过 2 MB，请让 Agent 写入文件。";
          stop();
          return;
        }
        last += x;
      });
    else
      createInterface({ input: p.stdout }).on("line", (line) => {
        let event;
        try {
          event = JSON.parse(line);
        } catch {
          return;
        }
        const item = event.item;
        if (event.type === "thread.started" && event.thread_id)
          onThread(event.thread_id);
        if (event.type === "turn.started")
          onUpdate(kind === "plan" ? "正在整理思路" : "已开始处理");
        if (event.type === "error" && /reconnecting/i.test(event.message))
          onUpdate("正在重新连接");
        if (event.type === "item.started" && describe[item?.type])
          onUpdate(describe[item.type]);
        if (event.type === "item.completed" && item?.type === "file_change")
          for (const change of item.changes || [])
            if (change.path) onFile(change.path);
        if (event.type === "item.completed" && item?.type === "agent_message")
          last = item.text || "";
        if (
          event.type === "item.completed" &&
          item?.type === "command_execution"
        )
          onUpdate(
            item.exit_code === 0
              ? "已执行命令，正在检查结果"
              : "命令未成功，正在排查",
          );
        if (event.type === "turn.failed")
          failure = event.error?.message || "执行失败";
        if (event.type === "turn.completed") {
          failure = "";
          if (last.trim() && !stopped && !signal?.aborted) resolve(last.trim());
        }
      });
    p.on("error", (err) => {
      failure = err.message;
    });
    p.on("close", (code) => {
      done = true;
      clearTimeout(timeout);
      clearTimeout(killer);
      children.delete(stop);
      signal?.removeEventListener("abort", stop);
      if (code !== 0 || failure || !last.trim() || stopped) {
        const reason =
          failure ||
          (stopped
            ? "已停止"
            : custom
              ? "外部 Agent 未返回结果，退出码 " + code
              : stderr.split("\n").filter(Boolean).at(-1) ||
                "Codex 未返回结果，请检查登录与模型设置。");
        reject(
          Error(
            reason.replace(/(Bearer |sk-|key=)\S+/gi, "[已隐藏]").slice(0, 280),
          ),
        );
      } else resolve(last.trim());
    });
    p.stdin.end(stdin);
  });
}
