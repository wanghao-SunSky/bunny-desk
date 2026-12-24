import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

// Keep the process hot, never the conversation. A slot owns one unused or
// in-flight ephemeral thread. The next thread is prepared after each reply.
const servers = new Set();
let current;
const stopped = () =>
  Object.assign(new Error("已停止"), { name: "AbortError" });
const unavailable = () =>
  Object.assign(new Error("本机 Codex 连接已断开。"), {
    code: "CODEX_DISCONNECTED",
  });
function safeError(text) {
  return new Error(
    String(text || "助手未能完成本次请求。")
      .replace(/(Bearer |sk-|key=)\S+/gi, "[已隐藏]")
      .slice(0, 280),
  );
}

class Coordinator {
  constructor(key, { command, flags, cwd }, model) {
    this.key = key;
    this.cwd = cwd;
    this.model = model;
    this.seq = 0;
    this.pending = new Map();
    this.child = spawn(command, [...flags, "app-server", "--stdio"], {
      cwd,
      stdio: ["pipe", "pipe", "ignore"],
      shell: false,
    });
    servers.add(this);
    const disconnect = () => this.close(unavailable());
    this.child.on("error", disconnect);
    this.child.stdin.on("error", disconnect);
    this.child.stdout.on("error", disconnect);
    this.child.once("exit", disconnect);
    createInterface({ input: this.child.stdout })
      .on("line", (line) => {
        let event;
        try {
          event = JSON.parse(line);
        } catch {
          return;
        }
        if (this.closed || !event || typeof event !== "object") return;
        if (event.method && event.id != null) {
          // No approvals, tool invocations or authentication UI on the planner.
          this.write({
            id: event.id,
            error: { code: -32601, message: "Unsupported request" },
          });
        } else if (event.id != null) {
          const req = this.pending.get(event.id);
          if (!req) return;
          this.pending.delete(event.id);
          clearTimeout(req.timeout);
          if (event.error) req.reject(safeError(event.error.message));
          else req.resolve(event.result);
        } else if (this.turn && event.params?.threadId === this.turn.threadId) {
          this.turn.handle(event.method, event.params);
        }
      })
      .on("close", disconnect);
    this.prepare();
  }
  write(data) {
    if (!this.closed) this.child.stdin.write(JSON.stringify(data) + "\n");
  }
  request(method, params) {
    if (this.closed) return Promise.reject(this.closed);
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => this.close(new Error("助手连接超时。")),
        9000,
      );
      this.pending.set(id, { resolve, reject, timeout });
      this.write({ id, method, params });
    });
  }
  async open(first) {
    if (first) {
      await this.request("initialize", {
        clientInfo: { name: "bunny_desk", version: "1.0.0" },
        capabilities: { experimentalApi: false },
      });
      this.write({ method: "initialized", params: {} });
    }
    const result = await this.request("thread/start", {
      cwd: this.cwd,
      model: this.model || undefined,
      sandbox: "read-only",
      approvalPolicy: "never",
      ephemeral: true,
    });
    if (!result?.thread?.id) throw unavailable();
    this.resolvedModel = result.model || this.model;
    return result.thread.id;
  }
  prepare(previousThread) {
    this.ready = previousThread
      ? this.request("thread/unsubscribe", { threadId: previousThread }).then(
          () => this.open(false),
        )
      : this.open(true);
    this.ready.catch((error) => this.close(error));
  }
  run(
    threadId,
    { prompt, settings, onUpdate, onPreview, onReceipt, schema: outputSchema },
  ) {
    const effort = settings.coordinatorEffort || "low";
    return new Promise((resolve, reject) => {
      let reply,
        streaming = false,
        partial = "",
        lastPreview = 0;
      this.turn = {
        threadId,
        reject,
        handle: (method, p) => {
          switch (method) {
            case "turn/started":
              this.turn.id = p.turn.id;
              onReceipt?.({
                providerTurn: p.turn.id,
                model: this.resolvedModel,
              });
              onUpdate?.("正在整理思路");
              break;
            case "item/agentMessage/delta":
              if (!streaming) {
                onReceipt?.({ phase: "first" });
                onUpdate?.("正在组织回复");
              }
              streaming = true;
              if (onPreview && typeof p.delta === "string") {
                partial += p.delta;
                if (Date.now() - lastPreview > 65) {
                  const text = partialReply(partial);
                  if (text) {
                    onPreview(text);
                    lastPreview = Date.now();
                  }
                }
              }
              break;
            case "item/completed":
              if (p.item?.type === "agentMessage") reply = p.item.text;
              break;
            case "error":
              if (p.willRetry) onUpdate?.("正在重新连接");
              break;
            case "thread/tokenUsage/updated": {
              const tokens = p.tokenUsage?.last;
              if (
                tokens &&
                Number.isSafeInteger(tokens.inputTokens) &&
                Number.isSafeInteger(tokens.outputTokens)
              )
                onReceipt?.({
                  usage: {
                    input: tokens.inputTokens,
                    output: tokens.outputTokens,
                    cached: tokens.cachedInputTokens,
                  },
                });
              break;
            }
            case "turn/completed":
              onReceipt?.({ phase: "completed" });
              if (p.turn.status === "completed" && reply?.trim())
                resolve(reply);
              else reject(safeError(p.turn.error?.message));
              break;
          }
        },
      };
      this.request("turn/start", {
        threadId,
        input: [{ type: "text", text: prompt }],
        outputSchema,
        effort,
      }).catch(reject);
    });
  }
  close(error = stopped()) {
    if (this.closed) return;
    if (this.turn?.id)
      this.write({
        id: ++this.seq,
        method: "turn/interrupt",
        params: { threadId: this.turn.threadId, turnId: this.turn.id },
      });
    this.closed = error;
    servers.delete(this);
    if (current === this) current = undefined;
    this.turn?.reject(error);
    for (const request of this.pending.values()) {
      clearTimeout(request.timeout);
      request.reject(error);
    }
    this.pending.clear();
    this.child.stdin.end();
    if (
      this.child.pid &&
      this.child.exitCode == null &&
      this.child.signalCode == null
    ) {
      this.child.kill("SIGTERM");
      const force = setTimeout(() => this.child.kill("SIGKILL"), 1200);
      force.unref();
      this.child.once("exit", () => clearTimeout(force));
    }
  }
}

function acquire(opts, warmOnly = false) {
  const model = opts.settings.coordinatorModel ?? opts.settings.model;
  const key = JSON.stringify([opts.command, opts.flags, opts.cwd, model]);
  if (current?.key === key && (!current.busy || warmOnly)) return current;
  if (current && !current.busy) current.close();
  return (current = new Coordinator(key, opts, model));
}

export function warmCoordinator(opts) {
  if (opts.command) acquire(opts, true);
}
export async function coordinate(opts) {
  const { signal } = opts;
  if (signal?.aborted) throw stopped();
  let server;
  try {
    server = acquire(opts);
  } catch (error) {
    throw Object.assign(error, { beforeTurn: true });
  }
  server.busy = true;
  const cancel = () => server.close(stopped());
  signal?.addEventListener("abort", cancel, { once: true });
  const deadline = setTimeout(
    () => server.close(new Error("助手处理超时。")),
    120000,
  );
  let starting = true;
  try {
    const threadId = await server.ready;
    if (server.closed) throw server.closed;
    starting = false;
    const result = await server.run(threadId, opts);
    server.turn = null;
    if (server === current && !server.closed) server.prepare(threadId);
    return result;
  } catch (error) {
    // A lost response after turn/start is ambiguous. Never submit it again.
    const canRetry =
      starting && !signal?.aborted && error.name !== "AbortError";
    server.close(error);
    if (canRetry) error.beforeTurn = true;
    throw error;
  } finally {
    clearTimeout(deadline);
    signal?.removeEventListener("abort", cancel);
    server.busy = false;
    if (server !== current) server.close();
  }
}
export function closeCoordinator() {
  for (const server of servers) server.close();
}

// Read the first reply value only. Never show a partially decoded job or JSON field.
export function partialReply(raw) {
  const match = /^\s*\{\s*"reply"\s*:\s*"/.exec(raw);
  if (!match) return "";
  let end = match[0].length;
  for (; end < raw.length; end++) {
    if (raw[end] === '"') break;
    if (raw[end] === "\\") {
      if (end + 1 >= raw.length) break;
      if (raw[end + 1] === "u") {
        if (end + 6 > raw.length) break;
        end += 5;
      } else end++;
    }
  }
  try {
    return JSON.parse('"' + raw.slice(match[0].length, end) + '"').replace(
      /[\uD800-\uDBFF]$/,
      "",
    );
  } catch {
    return "";
  }
}

// An isolated handshake must never cancel an in-flight turn, change the
// planner's selected model, or send a chat to test a local executable.
export async function inspectCoordinator(options, model) {
  if (!options.command) throw Error("未找到 Codex CLI。");
  const probe = new Coordinator("probe", options, model);
  try {
    await probe.ready;
    const listing = await probe
      .request("model/list", { limit: 100 })
      .catch(() => null);
    const models = [
      ...new Set(
        (listing?.data || [])
          .map((item) => item.model ?? item.id)
          .filter((id) => typeof id === "string" && id.length > 0),
      ),
    ];
    return { connected: true, model: probe.resolvedModel, models };
  } finally {
    probe.close(stopped());
  }
}
