import { fork } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { lstatSync, mkdirSync } from "node:fs";

// Cache V8 bytecode for the bundled V2 engine only. Never use a shared
// directory or include regenerable code in a profile snapshot.
function codeCache(home) {
  const dir = join(home, ".bunny-code-cache");
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = lstatSync(dir);
    if (
      file.isDirectory() &&
      file.uid === process.getuid() &&
      !(file.mode & 0o077)
    )
      return { NODE_COMPILE_CACHE: dir };
  } catch {
    // The runtime also works without a writable cache.
  }
  return {};
}

// The upstream runtime has its own HOME, lifecycle and log stream. It never
// inherits the CLI's credentials or writes into the user's MiniMax profile.
export function createKernel(home, handlers) {
  const dataDir = join(home, "bunny-v2");
  const privateHome = join(dataDir, "home");
  const temporary = join(dataDir, "tmp");
  const workspace = join(dataDir, "workspace");
  for (const path of [privateHome, temporary, workspace])
    mkdirSync(path, { recursive: true, mode: 0o700 });
  const waiting = new Map(),
    active = new Map();
  let child,
    closing = false;
  const environment = {
    ...codeCache(home),
    HOME: privateHome,
    TMPDIR: temporary,
    LANG: "zh_CN.UTF-8",
    PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
    __MAVIS_RUNTIME_DISABLE_GIT_AUTO_CONFIG: "1",
    MINIMAX_DATA_DIR: dataDir,
    MAVIS_DATA_DIR: dataDir,
    __MAVIS_RUNTIME_DATA_DIR: dataDir,
    LOG_LEVEL: "silent",
  };
  function start() {
    if (child) return child;
    if (closing) throw Error("工作台正在关闭。");
    const p = (child = fork(
      new URL("./kernel-process.mjs", import.meta.url),
      [dataDir, workspace],
      {
        cwd: privateHome,
        env: environment,
        execArgv: ["--no-warnings"],
        serialization: "advanced",
        stdio: ["ignore", "ignore", "ignore", "ipc"],
      },
    ));
    function disconnected() {
      if (child !== p) return;
      child = null;
      for (const callback of waiting.values())
        callback.reject(Error("Bunny 运行时已断开。本轮不会自动重发。"));
      waiting.clear();
      for (const controller of active.values()) controller.abort();
      active.clear();
    }
    p.once("error", disconnected);
    p.once("exit", disconnected);
    p.on("message", async ({ id, type, data, error, code }) => {
      if (child !== p) return;
      if (type === "response") {
        const req = waiting.get(id);
        waiting.delete(id);
        if (error) req?.reject(Object.assign(Error(error), { code }));
        else req?.resolve(data);
      } else if (type === "cancel") {
        active.get(id)?.abort();
      } else if (type === "event") {
        handlers.notify(data);
      } else if (type === "coordinate" || type === "executeTask") {
        const controller = new AbortController();
        active.set(id, controller);
        try {
          const result = await handlers[type]({
            ...data,
            signal: controller.signal,
          });
          if (p.connected) p.send({ type: "response", id, data: result });
        } catch (e) {
          if (p.connected)
            p.send({ type: "response", id, error: e.message, code: e.code });
        } finally {
          active.delete(id);
        }
      }
    });
    return p;
  }
  function request(type, data = {}, signal) {
    signal?.throwIfAborted();
    const p = start();
    const id = randomUUID();
    const cancel = () => {
      if (p.connected) p.send({ id, type: "cancel" });
    };
    signal?.addEventListener("abort", cancel, { once: true });
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      p.send({ id, type, data }, (error) => {
        if (error && waiting.delete(id)) reject(error);
      });
    }).finally(() => signal?.removeEventListener("abort", cancel));
  }
  async function close(strict = false) {
    if (!child || closing) return;
    closing = true;
    const p = child;
    const timeout = setTimeout(() => p.kill(), 3500);
    try {
      await request("close");
    } catch (e) {
      if (strict) throw e;
    } finally {
      clearTimeout(timeout);
      if (p.connected) p.disconnect();
    }
  }
  return { request, close };
}
