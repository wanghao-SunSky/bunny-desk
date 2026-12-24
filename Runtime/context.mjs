import { join } from "node:path";
import { existsSync } from "node:fs";
import {
  BunnyMemoryFileStore,
  estimateCharsToTokensCjkAware as tokens,
  parseMemory,
  precheckConversation,
  redactMemorySecrets,
} from "./upstream/context.js";

// Serialise mutations for each data directory, including the read/modify/write
// performed by the upstream file store when it reconciles external edits.
const stores = new Map();
export async function memoryForTurn(cwd, input, signal) {
  signal?.throwIfAborted();
  const scope = input.space ? "space-" + input.space : "main";
  if (!/^[-\w]+$/.test(scope)) throw Error("事项 ID 不正确。");
  const dir = join(cwd, scope);
  if (!existsSync(dir)) return { memory: "" };
  if (!stores.has(dir)) stores.set(dir, new BunnyMemoryFileStore(dir));
  const store = stores.get(dir);
  return { memory: await store.renderBunnyMemory() };
}

export async function readMemory(cwd, space, action, key, desk) {
  if (!["list", "add", "update", "forget"].includes(action?.action))
    throw Error("请选择记忆操作。");
  const data = {
    action: action.action,
    entry_id: action.entry_id,
    content: action.content?.trim(),
    type: action.type || "倾向",
  };
  if (data.content && redactMemorySecrets(data.content).hitCount)
    throw Error("未写入记忆，请移除密码或密钥。");
  if (data.content?.length > 2000) throw Error("单条记忆最多 2000 字。");
  if (!space) {
    const text = await desk.request("memory", data);
    return parseMemory(text);
  }
  const dir = join(cwd, "space-" + space);
  if (!stores.has(dir)) stores.set(dir, new BunnyMemoryFileStore(dir));
  const store = stores.get(dir);
  if (data.action !== "list")
    await store.remember(
      { ...data, basis: "用户原话" },
      "mvs_space-" + space + "/" + key,
    );
  const files = await store.withLock(() => store.reconcile());
  return parseMemory(files["MEMORY.md"]);
}

function clip(text = "", length = 300) {
  if (text.length <= length) return text;
  const end = Math.floor(length * 0.25);
  return text.slice(0, length - end - 1) + "…" + text.slice(-end);
}

function budget(items, limit, format = (entry) => entry) {
  const result = [];
  for (const item of items) {
    const cost = tokens(JSON.stringify(format(item)));
    if (cost > limit) continue;
    result.push(item);
    limit -= cost;
  }
  return result;
}

// Desk already holds the searchable messages in order. Match rare terms against
// those originals rather than building a second database on the input path.
function recalls(messages, front, input) {
  const visible = new Set(
    front.filter((m) => m.text.length <= 900).map((m) => m.id),
  );
  if (messages.length === visible.size) return [];
  const db = {
    findTermMessages({ term, limit, tokenizer }) {
      const parts = tokenizer.chars(term).map((t) => t.text);
      if (!parts.length) return [];
      const han = /^\p{Script=Han}+$/u.test(term);
      const pattern = han
        ? null
        : new RegExp(
            (/^[a-z0-9]/i.test(term) ? "(?<![a-z0-9])" : "") +
              parts.join("[^\\p{L}\\p{N}\\p{M}]*") +
              (/[a-z0-9]$/i.test(term) ? "(?![a-z0-9])" : ""),
            "iu",
          );
      const found = [];
      for (let i = messages.length - 1; i >= 0 && found.length < limit; i--) {
        const m = messages[i];
        if (han ? m.text.includes(term) : pattern.test(m.text))
          found.push({ messageId: m.id, createdAtMs: m.time, body: m.text });
      }
      return found;
    },
  };
  const { pointers } = precheckConversation(db, {
    sessionId: input.space || "root",
    userText: input.text.slice(0, 2000),
    frontContextMessageIds: visible,
  });
  const results = [];
  for (const pointer of pointers) {
    const index = messages.findIndex((m) => m.id === pointer.messageId);
    const m = messages[index];
    const answer = messages[index + 1];
    const result = {
      time: pointer.time,
      role: m.role,
      text: m.text.length > 480 ? pointer.snippet : m.text,
    };
    if (
      m.role === "user" &&
      answer?.role === "assistant" &&
      m.space === answer.space &&
      !front.includes(answer)
    )
      result.answer = clip(answer.text, 300);
    results.push(result);
  }
  return budget(results, 1500);
}

function briefs(state, input) {
  const tasks = new Map();
  const live = new Set(["running", "queued", "approval", "review"]);
  for (let i = state.tasks.length - 1; i >= 0; i--) {
    const t = state.tasks[i];
    if (input.space && t.space !== input.space) continue;
    if (!tasks.has(t.space)) tasks.set(t.space, { active: [], closed: [] });
    const { active, closed } = tasks.get(t.space);
    if (live.has(t.state)) {
      if (active.length < 8) active.push(t);
    } else if (closed.length < 3) closed.push(t);
  }
  const query = input.text.slice(0, 4000);
  function priority(s) {
    if (query.includes(s.name)) return 2;
    return tasks.get(s.id)?.active.length ? 1 : 0;
  }
  function recent(id) {
    const group = tasks.get(id);
    if (!group) return [];
    const { active, closed } = group;
    const latest = closed.slice(0, Math.max(0, 3 - active.length));
    return [...latest.reverse(), ...active.reverse()].map((t) => [
      clip(t.title, 80),
      t.state,
      clip(t.progress, 100),
      live.has(t.state) ? "" : clip(t.result, 300),
    ]);
  }
  const spaces = state.spaces
    .filter((s) => !input.space || s.id === input.space)
    .sort((a, b) => priority(b) - priority(a) || b.time - a.time)
    .slice(0, 24);
  return budget(
    spaces.map((s) => ({
      name: clip(s.name, 100),
      goal: clip(s.goal),
      recent: recent(s.id),
    })),
    2800,
  );
}

export function buildContext(state, input) {
  const messages = [];
  for (const [index, m] of state.messages.entries()) {
    if (m.id === input.key) break;
    if (m.time > input.time || (input.space && input.space !== m.space))
      continue;
    if (input.space && m.relatedSpaces?.length > 1) continue;
    if (
      m.memoryReply ||
      (m.role === "user" && state.messages[index + 1]?.memoryReply)
    )
      continue;
    messages.push(m);
  }
  const short = (m) => [m.role, clip(m.text, 900)];
  const front = budget(messages.slice(-24).reverse(), 4200, short).reverse();
  return {
    history: front.map(short),
    recall: recalls(messages, front, input),
    spaces: briefs(state, input),
    selectedSpace: state.spaces.find((s) => s.id === input.space)?.name,
    files: input.files,
    request: input.text,
  };
}
