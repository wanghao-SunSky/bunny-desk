import { join } from "node:path";
import { existsSync } from "node:fs";
import {
  BunnyMemoryFileStore,
  estimateCharsToTokensCjkAware as tokens,
  parseMemory,
  precheckConversation,
  redactMemorySecrets,
} from "./upstream/context.js";

function memoryAction(text) {
  if (/^(?:查看|列出)(?:我的|全部)?记忆[。！!？?]?$/.test(text))
    return { action: "list" };
  const add = /^(?:请|帮我)?记住[：:\s]+([\s\S]+)$/.exec(text);
  if (add) return { action: "add", type: "倾向", content: add[1].trim() };
  const update = /^(?:更新|修改)记忆\s*(m-\d+)[：:\s]+([\s\S]+)$/.exec(text);
  if (update)
    return { action: "update", entry_id: update[1], content: update[2].trim() };
  const forget = /^(?:忘记|遗忘|删除)(?:记忆)?\s*(m-\d+)[。！!]?$/.exec(text);
  if (forget) return { action: "forget", entry_id: forget[1] };
}

// Serialise mutations for each data directory, including the read/modify/write
// performed by the upstream file store when it reconciles external edits.
const stores = new Map();
export async function memoryForTurn(cwd, input, signal) {
  signal?.throwIfAborted();
  const action = memoryAction(input.text);
  const scope = input.space ? "space-" + input.space : "main";
  if (!/^[-\w]+$/.test(scope)) throw Error("事项 ID 不正确。");
  const dir = join(cwd, scope);
  if (!action && !existsSync(dir)) return { memory: "" };
  if (!stores.has(dir)) stores.set(dir, new BunnyMemoryFileStore(dir));
  const store = stores.get(dir);
  if (!action) return { memory: await store.renderBunnyMemory() };
  const location = input.space ? "当前事项" : "主对话";
  if (action.action === "list") {
    const files = await store.withLock(() => store.reconcile());
    const rows = parseMemory(files["MEMORY.md"]).map(
      (e) =>
        e.id +
        "　" +
        e.content +
        (e.status === "有效" ? "" : "（" + e.status + "）"),
    );
    return {
      reply: rows.length
        ? location + "的记忆\n" + rows.join("\n")
        : location + "还没有记忆。",
    };
  }
  if (action.content && redactMemorySecrets(action.content).hitCount)
    return { reply: "未写入记忆，请移除密码或密钥。" };
  if (action.content?.length > 2000)
    return { reply: "请将单条记忆缩短到 2000 字以内。" };
  try {
    const { entry, duplicate } = await store.remember(
      { ...action, basis: "用户原话" },
      "mvs_" + scope + "/" + input.key,
    );
    const verb = duplicate
      ? "已有这条记忆"
      : action.action === "forget"
        ? "已忘记"
        : action.action === "add"
          ? "已记住"
          : "已更新";
    return { reply: location + " · " + verb + " " + entry.id };
  } catch (error) {
    if (error.message === "Memory entry not found")
      return { reply: location + "没有这条记忆。" };
    if (error.message.startsWith("Remove the forgotten rule"))
      return { reply: "这条内容已被标记为遗忘，未重新写入。" };
    throw error;
  }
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
  for (const m of state.messages) {
    if (m.id === input.key) break;
    if (m.time > input.time || (input.space && input.space !== m.space))
      continue;
    if (input.space && m.relatedSpaces?.length > 1) continue;
    if (m.memoryReply || (m.role === "user" && memoryAction(m.text))) continue;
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
