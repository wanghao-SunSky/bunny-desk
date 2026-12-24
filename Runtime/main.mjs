import { calendar } from "./routines.mjs";
import {
  acquireProfile,
  checkProject,
  checkProjects,
  backups,
  recoverProfile,
  exchangeProfile,
  validateAction,
} from "./backups.mjs";
import { toolInventory, enabledToolNames } from "./tools.mjs";
import { historyAction, reconcileArchives } from "./history.mjs";
import { DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  statSync,
  realpathSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { join, basename } from "node:path";
import { randomUUID as uuid } from "node:crypto";
import { createInterface } from "node:readline";
import {
  expectedFiles,
  criteriaFor,
  watchDeliveries,
  verifyDelivery,
} from "./acceptance.mjs";
import {
  execute,
  validCommand,
  codex,
  checkModel,
  terminateAll,
  preparePlanner,
} from "./agent.mjs";
import { connectDesk } from "./desk.mjs";
import {
  changeFiles,
  importFile,
  visibleReferences,
  freezeDelivery,
} from "./library.mjs";
import { readMemory } from "./context.mjs";
process.umask(0o077);
mkdirSync(process.argv[2], { recursive: true });
const home = realpathSync(process.argv[2]);
if (!acquireProfile(home)) await new Promise(() => {});
recoverProfile(home);
const db = new DatabaseSync(join(home, "desk.sqlite"));
db.exec(
  "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS desk(id INTEGER PRIMARY KEY,body TEXT NOT NULL)",
);
const persist = db.prepare("INSERT OR REPLACE INTO desk VALUES (1,?)");
const state = JSON.parse(
  db.prepare("SELECT body FROM desk WHERE id=1").get()?.body || "null",
) ?? {
  messages: [],
  tasks: [],
  spaces: [],
  pending: [],
  seen: [],
  sessions: {},
  settings: {
    agent: "codex",
    command: "",
    arguments: [],
    model: "",
    directory: "",
    writable: false,
    parallel: 3,
  },
};
state.settings.coordinatorModel ??= state.settings.model || "";
// The V2 root serves multiple desktop conversations. An execution grant is
// local to one chat and must not elevate the shared root or the next chat.
state.chatPermissions ??= {};
if (state.settings.permission && state.settings.permission !== "follow") {
  state.chatPermissions[state.conversation || "main"] ??=
    state.settings.permission;
}
delete state.settings.permission;
function settingsFor(conversation) {
  return {
    ...state.settings,
    permission: state.chatPermissions[conversation || "main"] ?? "follow",
  };
}
const now = Date.now;
const job = (id) => state.tasks.find((j) => j.id === id);
const space = (id) => state.spaces.find((s) => s.id === id);
const live = (t) =>
  ["queued", "running", "review", "approval"].includes(t.state);
function message(text, task, role = "system", id = uuid(), ref) {
  state.messages.push({
    id,
    conversation: task?.conversation ?? state.conversation ?? "main",
    role,
    text,
    time: now(),
    task: task?.id,
    space: task?.space || ref || undefined,
  });
  return state.messages.at(-1);
}
for (const t of state.tasks) {
  if (!t.receipt)
    t.receipt = t.files.find(
      (f) =>
        basename(f) === "result.md" &&
        basename(join(f, "..")).startsWith("receipt-"),
    );
  if (!t.messageId && t.state === "done" && t.result) {
    const prior = state.messages.findLast(
      (m) =>
        m.task === t.id &&
        (m.text === t.result ||
          m.text === t.result.slice(0, 4400) + "\n\n完整结果见右侧事项资料。"),
    );
    if (prior) {
      t.messageId = prior.id;
      prior.files ??= [...t.files];
      prior.source ??= { kind: "worker", model: t.agent, turn: t.turn };
    }
  }
}
for (const m of state.messages) {
  if (m.role === "assistant" && !m.source) m.source = { kind: "legacy" };
}
let focusMessage;
const panel = {};
function profileBusy() {
  return !!(
    state.pending.length ||
    state.backgroundTurn ||
    state.question ||
    panel.routineApproval ||
    controllers.size ||
    state.tasks.some((t) => live(t) || t.continuing || t.returning)
  );
}
function save(extra = {}) {
  for (const t of state.tasks) {
    if (
      !t.progress ||
      t.activity?.at(-1)?.text ===
        (t.state === "approval" ? "等待批准" : t.progress.slice(0, 250))
    )
      continue;
    (t.activity ??= []).push({
      text: t.state === "approval" ? "等待批准" : t.progress.slice(0, 250),
      time: now(),
    });
    t.activity = t.activity.slice(-80);
  }
  const archived = reconcileArchives(state);
  persist.run(JSON.stringify(state));
  const { messages, spaces, tasks } = state;
  const conversation = state.conversation || "main";
  const history = new Map();
  const visible = [];
  for (const m of messages) {
    const id = m.conversation || "main";
    if (!history.has(id))
      history.set(id, {
        id,
        title: m.text.slice(0, 45),
        time: m.time,
        archived: archived.has(id),
      });
    else history.get(id).time = m.time;
    if (id === conversation) visible.push(m);
  }
  const current = state.pending.find((q) => !q.cancelled);
  const snapshot = {
    planning: current && {
      id: current.key,
      since: current.time,
      phase: current.phase || "正在安排任务",
      count: state.pending.filter((q) => !q.cancelled).length,
    },
    settings: settingsFor(conversation),
    conversation,
    history: [...history.values()].sort((a, b) => b.time - a.time),
    focusMessage,
    unread: visible
      .filter((m) => m.unread)
      .map((m) => ({ id: m.id, space: m.space })),
    messages: focusMessage ? visible : visible.slice(-500),
    spaces: [...spaces].sort((a, b) => b.time - a.time),
    tasks: tasks.map(
      ({
        config,
        dispatchSettings,
        expected,
        review,
        correction,
        report,
        thread,
        ...task
      }) => ({
        ...task,
        result: task.result.slice(0, 64000),
        instruction: state.sessions[task.id]?.instruction,
      }),
    ),
    ...panel,
    engineRoot: state.engineRoot,
    backgroundTurn: state.backgroundTurn,
    profileBusy: profileBusy(),
    questionConversation: state.question?.conversation,
    question:
      state.question?.conversation === conversation
        ? state.question
        : undefined,
    routineApproval:
      panel.routineApproval?.conversation === conversation
        ? panel.routineApproval
        : undefined,
    routineConversation: panel.routineApproval?.conversation,
    coordinatorError: state.coordinatorError,
    thinking: state.pending.some((q) => !q.cancelled),
  };
  process.stdout.write(JSON.stringify({ snapshot, ...extra }) + "\n");
}
async function receive(input) {
  const { kind, key, id, value } = input;
  if (kind === "checkModel") {
    const name = typeof value === "string" ? value.trim() : "";
    void checkModel(state.settings, safeDir, name).then((modelCheck) => {
      if (!closing)
        process.stdout.write(JSON.stringify({ ack: key, modelCheck }) + "\n");
    });
    return;
  }
  if (kind === "backups") {
    panel.backups = backups(home);
    return save({ ack: key });
  }
  if (kind === "profileAction") {
    if (profileBusy()) throw Error("请等任务和审批结束后再操作资料。");
    if (value.action !== "create") checkProjects(home, state);
    const from = validateAction(home, value);
    save();
    closing = true;
    let error;
    try {
      terminateAll();
      await desk.close(true);
      if (db.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get().busy)
        throw Error("资料库正在使用，请稍后重试。");
      db.close();
      exchangeProfile(home, value.action, from);
    } catch (e) {
      error = e.message;
    }
    return new Promise(() => {
      process.stdout.write(
        JSON.stringify({
          ack: key,
          restart: true,
          error,
          changed: !error && value.action !== "create",
        }) + "\n",
        () => process.exit(0),
      );
    });
  }
  if (kind === "search") {
    const query = input.text.trim().toLowerCase();
    const matches = [];
    for (
      let i = state.messages.length - 1;
      query && i >= 0 && matches.length < 60;
      i--
    ) {
      const m = state.messages[i],
        pos = m.text.toLowerCase().indexOf(query);
      if (pos >= 0)
        matches.push({
          id: m.id,
          conversation: m.conversation || "main",
          time: m.time,
          snippet: m.text.slice(Math.max(0, pos - 24), pos + 95),
        });
    }
    return process.stdout.write(
      JSON.stringify({ matches, query: input.text }) + "\n",
    );
  }
  if (state.seen.includes(key)) return save({ ack: key });
  if (kind === "latest") {
    focusMessage = undefined;
  } else if (kind === "locate") {
    const target = state.messages.find((m) => m.id === id);
    if (!target) throw Error("该消息不存在。");
    const targetChat = target.conversation || "main";
    if (
      targetChat !== (state.conversation || "main") &&
      state.pending.some((q) => !q.cancelled)
    )
      throw Error("请等当前消息处理完再切换。");
    state.conversation = targetChat;
    focusMessage = id;
  } else if (
    kind === "newChat" ||
    kind === "switchChat" ||
    (kind === "send" && input.text.trim() === "/new-bunny")
  ) {
    if (state.pending.some((q) => !q.cancelled))
      throw Error("请等 Bunny 安排完当前消息，或先停止安排。");
    if (
      kind === "switchChat" &&
      !state.messages.some((m) => (m.conversation || "main") === id)
    )
      throw Error("对话不存在。");
    focusMessage = undefined;
    state.conversation = kind === "switchChat" ? id : uuid();
  } else if (kind === "send") {
    focusMessage = undefined;
    const text = input.text.trim();
    if (!text || text.length > 100000) throw Error("消息为空或过长。");
    if (input.space && !space(input.space)) throw Error("请重新选择事项。");
    const files = (input.files || []).map((p) => realpathSync(p));
    const quote =
      input.replyTo &&
      state.messages.find(
        (m) =>
          m.id === input.replyTo &&
          (m.conversation || "main") === (state.conversation || "main"),
      );
    if (input.space && quote?.space && quote.space !== input.space)
      throw Error("引用来自其他事项，请取消引用或切换事项。");
    const entry = message(text, null, "user", key, input.space);
    entry.deliveryState = "pending";
    if (quote) entry.replyTo = quote.id;
    if (files.length) entry.files = files;
    state.pending.push({
      text,
      key,
      quoteId: quote?.id,
      settings: settingsFor(state.conversation),
      space: input.space,
      conversation: state.conversation || "main",
      files,
      time: now(),
    });
  } else if (kind === "cancelPlan") {
    const item = state.pending.find((q) => q.key === id && !q.cancelled);
    if (item) {
      item.cancelled = true;
      const sent = state.messages.find((m) => m.id === item.key);
      if (sent) sent.deliveryState = "cancelled";
      if (item === state.pending[0]) planning?.abort();
      message("已停止安排这条消息。", null, "system", uuid(), item.space);
    }
  } else if (kind === "pin" || kind === "spaceStatus") {
    const item = space(id);
    if (!item) throw Error("找不到该事项。");
    if (kind === "pin") item.pinned = !!value;
    else if (["待办", "进行中", "已完成", ""].includes(value))
      item.status = value;
  } else if (kind === "reaction") {
    const entry = state.messages.find(
      (m) =>
        m.id === id &&
        (m.conversation || "main") === (state.conversation || "main"),
    );
    if (!entry || entry.source?.kind !== "model" || typeof value !== "string")
      throw Error("只能回应当前对话里的 Bunny 回复。");
    entry.reaction = await desk.request("reaction", { id, value });
  } else if (kind === "markRead") {
    const ids = new Set(value.ids || []);
    const found = state.messages.filter(
      (m) =>
        m.unread &&
        (m.conversation || "main") === (state.conversation || "main") &&
        (value.all ||
          ids.has(m.id) ||
          (value.space && value.space === m.space)),
    );
    if (found.length) {
      const marked = found
        .filter((m) => m.source?.kind === "model")
        .map((m) => m.id);
      if (marked.length) await desk.request("read", { ids: marked });
      for (const m of found) delete m.unread;
    }
  } else if (kind === "history") {
    await historyAction(state, value);
  } else if (kind === "tools") {
    panel.tools = toolInventory({ codex });
  } else if (kind === "library") {
    changeFiles(home, space(id), state.tasks, value.action, value.paths);
  } else if (kind === "memory") {
    if (id && !space(id)) throw Error("找不到该事项。");
    panel.memory = await readMemory(safeDir, id, value, key, desk);
    panel.memoryScope = id || "";
  } else if (kind === "answer") {
    if (state.question?.id !== id) throw Error("这条问题已处理。");
    if (state.question.conversation !== (state.conversation || "main"))
      throw Error("请回到原对话回答。");
    await desk.request("answer", { ...value, id });
  } else if (kind === "schedule") {
    await routines.manage(value);
  } else if (kind === "routineReply") {
    routines.decide(id, value);
  } else if (kind === "closeTask") {
    const t = job(id);
    if (
      !t?.native ||
      t.nativeTurn !== input.ticket ||
      t.continuing ||
      t.completion ||
      t.successor ||
      !["completed", "cancelled"].includes(value) ||
      (value === "completed" && live(t))
    )
      throw Error("当前任务状态已变化，请重新查看。");
    const summary = value === "completed" ? "由你标记完成" : "由你取消任务";
    const closure = await desk.request("complete", {
      id,
      by: "user",
      state: value,
      summary,
    });
    if (closure?.state !== value) throw Error("任务尚未关闭。");
    if (value === "cancelled" && live(t)) stop(t);
    t.completion = value;
    t.state = value === "completed" ? "closed" : "cancelled";
    t.progress = summary;
    t.finishedAt ??= now();
    delete t.returning;
    delete t.approvalTicket;
    message(
      "「" +
        t.title +
        "」" +
        (value === "completed" ? "已由你标记完成。" : "已取消。"),
      t,
    );
  } else if (kind === "ignoreTask") {
    const t = job(id);
    if (t) t.ignored = !!value;
  } else if (kind === "retry" && job(id)) {
    const t = job(id);
    if (
      t.continuing ||
      t.successor ||
      !["stopped", "failed", "interrupted"].includes(t.state)
    )
      throw Error("任务状态已更改。");
    const files = state.messages.find((m) => m.id === t.requestId)?.files ?? [];
    t.continuing = key;
    try {
      await resumeTask(t, t.prompt, files, key, true);
    } finally {
      delete t.continuing;
    }
  } else if (kind === "follow") {
    const t = job(id);
    if (
      !t ||
      live(t) ||
      t.continuing ||
      t.successor ||
      ["cancelled", "taken_over"].includes(t.completion)
    )
      throw Error("当前任务暂时无法继续。");
    const text = input.text?.trim();
    if (!text) throw Error("请填写补充要求。");
    const files = (input.files ?? []).map((f) => realpathSync(f));
    const m = message(text, t, "user", key);
    m.files = files;
    t.continuing = key;
    try {
      await resumeTask(t, text, files, key);
    } catch (e) {
      if (t.continuing === key)
        state.messages = state.messages.filter((m) => m.id !== key);
      throw e;
    } finally {
      delete t.continuing;
    }
  } else if (kind === "settings") {
    const chat = state.conversation || "main";
    if (input.conversation && input.conversation !== chat)
      throw Error("对话已切换，请重新打开设置。");
    validCommand(value);
    if (
      value.permission &&
      !["follow", "default", "auto", "bypassPermissions"].includes(
        value.permission,
      )
    )
      throw Error("请选择有效的权限模式。");
    if (value.directory && !statSync(value.directory).isDirectory())
      throw Error("请选择项目目录。");
    if (value.directory) value.directory = checkProject(home, value.directory);
    const { permission, ...global } = value;
    state.settings = {
      ...global,
      enabledTools: enabledToolNames(value.enabledTools),
      parallel: Math.min(8, Math.max(1, value.parallel)),
    };
    if (permission && permission !== "follow")
      state.chatPermissions[chat] = permission;
    else delete state.chatPermissions[chat];
    preparePlanner(state.settings, safeDir);
  } else if (kind === "space") {
    if (!value.name.trim() || !/^[-\w]+$/.test(value.id))
      throw Error("请填写事项名称。");
    if (value.project && !statSync(value.project).isDirectory())
      throw Error("请选择项目目录。");
    if (state.spaces.some((x) => x.name === value.name && x.id !== value.id))
      throw Error("已经有同名事项。");
    const old = space(value.id);
    if (value.goal.length > 8000) throw Error("目标不能超过 8000 字。");
    const projects = [
      ...new Set(
        [value.project, ...(value.projects || [])].filter(Boolean).map((p) => {
          if (!statSync(p).isDirectory()) throw Error("项目目录不可用。");
          return checkProject(home, p);
        }),
      ),
    ];
    const files = [...new Set(value.files || [])].map((f) => {
      if (old?.files.includes(f)) return f;
      return importFile(home, value.id, f);
    });
    if (old)
      Object.assign(old, {
        name: value.name,
        goal: value.goal,
        project: projects[0] || "",
        projects,
        files,
        time: now(),
      });
    else
      state.spaces.push({
        ...value,
        project: projects[0] || "",
        projects,
        files,
        time: now(),
      });
    const updated = space(value.id);
    updated.changed = true;
    updated.fileTimes = Object.fromEntries(
      files.map((f) => [f, old?.fileTimes?.[f] || now()]),
    );
  } else {
    const t = job(id);
    if (
      (kind === "approve" || kind === "reject") &&
      (!t?.approvalTicket ||
        t.state !== "approval" ||
        t.approvalTicket !== input.ticket)
    )
      throw Error("这次审批已经失效，请查看当前请求。");
    act(kind, t);
  }
  if (
    !["tools", "markRead"].includes(kind) &&
    (!["memory", "schedule"].includes(kind) || value?.action !== "list")
  )
    state.seen.push(key);
  save({ ack: key });
  setImmediate(pump);
}
function init() {
  const lines = createInterface({ input: process.stdin });
  let serial = Promise.resolve();
  lines.on("line", (line) => {
    serial = serial.then(async () => {
      let input;
      try {
        input = JSON.parse(line);
        await receive(input);
      } catch (e) {
        save({ ack: input?.key, error: e.message });
      }
    });
  });
  lines.on("close", () => void serial.finally(shutdown));
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  process.stdout.on("error", shutdown);
  save();
}
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  planning?.abort();
  terminateAll();
  void desk.close();
  setTimeout(() => process.exit(0), 1800).unref();
}
const controllers = new Map();
let routing = false,
  planning;
const safeDir = join(home, "coordinator");
mkdirSync(safeDir, { recursive: true });
const routines = calendar({
  state,
  panel,
  save,
  request: (type, value) => desk.request(type, value),
});
const desk = connectDesk({
  home,
  state,
  save,
  routines,
  findTask: job,
  closing: () => closing,
  sendPreview(id, text) {
    if (!closing)
      process.stdout.write(JSON.stringify({ preview: { id, text } }) + "\n");
  },
  accept: acceptTask,
  onAbort(id) {
    const t = job(id);
    if (!closing && t && live(t)) {
      stop(t);
      save();
    }
  },
});
function archiveTask(t) {
  if (
    t.turn &&
    (t.result || t.files.length || t.activity?.length || t.execution)
  ) {
    (t.versions ??= []).push({
      id: t.turn,
      agent: t.agent,
      state: t.state,
      execution: t.execution,
      cwd: t.cwd,
      events: t.events,
      activity: t.activity,
      startedAt: t.startedAt,
      time: t.finishedAt || t.time,
      prompt: t.prompt,
      result: t.result,
      files: t.files,
      outputPaths: t.outputPaths,
      receipt: t.receipt,
      messageId: t.messageId,
      evidence: t.evidence,
    });
  }
  for (const name of [
    "turn",
    "activity",
    "events",
    "execution",
    "finishedAt",
    "startedAt",
    "correction",
    "review",
    "receipt",
    "evidence",
    "messageId",
    "nativeState",
    "completion",
    "stalled",
    "verifiedTurn",
    "returning",
    "ignored",
  ])
    delete t[name];
  t.result = "";
  t.files = [];
  delete t.outputPaths;
}
async function resumeTask(t, text, files, key, retry = false) {
  if (t.native) {
    if (retry) delete t.thread;
    return desk.follow(t, text, files, key, retry);
  }
  if (!space(t.space)) throw Error("原任务的事项不可用。");
  // A v0.2 record has no upstream session. Create one once, preserving its
  // original receipt and the relation in both directions.
  const input = {
    key,
    predecessor: t.id,
    conversation: t.conversation || "main",
    space: t.space,
    files,
    time: now(),
    retry,
  };
  await desk.direct(input, text, AbortSignal.timeout(30000));
}
function acceptTask(info, s, ref) {
  const id = info.sessionId,
    config = structuredClone(ref.settings ?? settingsFor(ref.conversation)),
    a = info.assignment;
  if (
    ref.routine ||
    (ref.background &&
      JSON.stringify(config) !== JSON.stringify(settingsFor(ref.conversation)))
  )
    config.permission = "default";
  const registered = new Set(
    [s.project, ...(s.projects || []), config.directory].filter(Boolean),
  );
  const base = registered.has(info.workspace)
    ? info.workspace
    : s.project || config.directory || info.workspace;
  const cwd = realpathSync(base);
  if (!statSync(cwd).isDirectory()) throw Error("项目文件夹不可用。");
  const old = job(id);
  if (old && (live(old) || old.nativeTurn === info.turnId))
    throw Error("此任务已提交，不重复运行。");
  const task = old || { id, space: s.id, conversation: ref.conversation };
  const prior = ref.predecessor && job(ref.predecessor);
  if (ref.predecessor && (!prior || prior.space !== s.id || prior.successor))
    throw Error("旧任务已转入新的执行会话。");
  const predecessor = state.tasks.find((t) => t.successor === id);
  if (predecessor) task.predecessor = predecessor.id;
  const previous = task.result || prior?.result;
  if (old) {
    if (
      old.cwd !== cwd ||
      old.config.agent !== config.agent ||
      old.config.model !== config.model ||
      old.config.writable !== config.writable
    )
      delete task.thread;
    archiveTask(task);
  }
  const prompt = old ? info.task : a.userWords || a.goal || info.task;
  const expected = expectedFiles({ goal: old ? prompt : a.goal || info.task });
  delete task.continuing;
  const selectedFiles =
    info.files?.map((f) => f.local?.filePath).filter(Boolean) ?? [];
  const files = [
    ...new Set([
      ...(ref.files || []),
      ...selectedFiles,
      ...visibleReferences(s),
    ]),
  ];
  s.time = now();
  const workspaceDir = join(home, "spaces", s.id, "tasks", id);
  mkdirSync(workspaceDir, { recursive: true, mode: 0o700 });
  state.sessions[id] = {
    sessionId: id,
    workspaceDir,
    status: "queued",
    instruction: [
      info.task,
      files.length ? "相关资料路径：\n" + files.join("\n") : "",
      previous ? "上一次回复（背景）：\n" + previous.slice(0, 4500) : "",
      "只执行这一项工作。禁止另派 Agent、付款、对外发布或发送消息。需要生成文件时实际核对内容。",
    ]
      .filter(Boolean)
      .join("\n"),
  };
  Object.assign(task, {
    native: true,
    dispatchSettings: structuredClone(config),
    reportBack: a.reportBack !== false,
    nativeTurn: info.turnId,
    manualContinuation: !!info.direct,
    requestId: ref.key,
    title: info.title || "任务",
    time: now(),
    config,
    cwd,
    prompt,
    result: "",
    files: [],
    expected,
    agent: config.agent === "custom" ? basename(config.command) : "Codex",
    checks: [...(old ? [] : a.doneWhen || []), ...criteriaFor(expected)],
  });
  if (prior) {
    task.predecessor = prior.id;
    prior.successor = task.id;
    delete prior.continuing;
    if (ref.retry) task.requestId = prior.requestId;
    else {
      const linked = state.messages.find((m) => m.id === ref.key);
      if (linked) linked.task = id;
    }
  }
  if (!old) state.tasks.push(task);
  arm(task);
  if (task.reportBack === false && !old)
    message(
      task.state === "approval"
        ? "请确认「" + task.title + "」的执行权限。"
        : "已派给 " + task.agent + " 处理。",
      task,
    );
  save();
  setImmediate(pump);
}
function needsConfirm(config) {
  return (
    config.agent === "custom" ||
    config.writable ||
    !!config.enabledTools?.length ||
    config.permission === "default"
  );
}
// Receipts identify familiar CLI options, never positional arguments or values.
const publicOptions = new Set([
  "--sandbox",
  "--print",
  "--model",
  "--output-format",
  "--permission-mode",
  "--allowedTools",
  "--disallowedTools",
  "--dangerously-skip-permissions",
  "--yes",
  "--yolo",
  "--no-sandbox",
  "-p",
  "-m",
]);
function visibleOptions(args = []) {
  const names = new Set();
  for (const arg of args) {
    if (arg === "--") break;
    const name = arg.split("=", 1)[0];
    if (publicOptions.has(name)) names.add(name);
  }
  return [...names];
}
function arm(t) {
  const custom = t.config.agent === "custom";
  if (t.config.permission === "auto" || t.config.permission === "default")
    t.config.writable = false;
  if (t.config.permission === "bypassPermissions" && !custom)
    t.config.writable = true;
  if (!t.expected) {
    t.expected = expectedFiles({ goal: t.prompt });
    t.checks ??= criteriaFor(t.expected);
  }
  // config is a task-local copy. An explicit output needs a write grant for
  // this assignment only. A retry takes a fresh copy and requests approval.
  const once =
    !custom &&
    !t.config.writable &&
    (t.expected.names.length > 0 || t.expected.formats.length > 0);
  if (once) t.config.writable = true;
  const trusted =
    !custom &&
    t.config.permission === "bypassPermissions" &&
    !t.config.enabledTools?.length;
  t.state = needsConfirm(t.config) && !trusted ? "approval" : "queued";
  t.execution = {
    custom,
    permission: t.config.permission || "follow",
    defaultWritable: !!(t.dispatchSettings ?? t.config).writable,
    ...(custom
      ? {
          command: t.config.command,
          argumentCount: t.config.arguments?.length ?? 0,
          optionNames: visibleOptions(t.config.arguments),
          promptArgument: !!t.config.arguments?.some((v) =>
            v.includes("{prompt}"),
          ),
        }
      : {}),
    requestedModel: custom ? undefined : t.config.model || undefined,
    writable: custom ? undefined : !!t.config.writable,
    tools: custom ? [] : (t.config.enabledTools ?? []),
    approvalRequired: t.state === "approval",
  };
  if (t.state === "approval") t.approvalTicket = uuid();
  else delete t.approvalTicket;
  t.progress =
    t.state === "queued"
      ? "等待执行"
      : (custom
          ? "外部程序使用自身权限 · " + t.config.command
          : once
            ? "仅本次允许 Codex 在工作目录内写入"
            : t.config.writable
              ? "允许 Codex 在工作目录内写入"
              : "允许 Codex 在工作目录内只读执行") +
        "\n" +
        t.cwd +
        (!custom && t.config.enabledTools?.length
          ? "\n授权工具 · " + t.config.enabledTools.join("、")
          : "") +
        "\n" +
        t.prompt.slice(0, 600);
}
async function route() {
  if (routing || !state.pending.length || closing) return;
  routing = true;
  const input = state.pending[0];
  const sent = state.messages.find((m) => m.id === input.key);
  planning = new AbortController();
  try {
    if (input.cancelled) return;
    const direct = input.text.match(/^\/run\s+([\s\S]+)/);
    const brief = direct?.[1]?.trim();
    if (!brief) {
      await desk.send(input, planning.signal);
      return;
    }
    await desk.direct(input, brief, planning.signal);
  } catch (e) {
    if (!closing && !input.cancelled) {
      if (sent) {
        sent.deliveryState = sent.taskIds?.length ? "partial" : "failed";
        sent.deliveryError = e.message;
        if (e.code === "CODEX_DISCONNECTED") sent.connectionFailed = true;
      }
      const issue = message(
        "本次请求没有完成。" + e.message,
        null,
        "system",
        uuid(),
        input.space,
      );
      if (sent?.connectionFailed) issue.connectionIssueFor = sent.id;
    }
  } finally {
    if (!closing) {
      if (sent?.deliveryState === "pending")
        sent.deliveryState = input.cancelled ? "cancelled" : "handled";
      state.pending.shift();
      planning = null;
      routing = false;
      save();
      setImmediate(pump);
    }
  }
}
function pump() {
  if (closing) return;
  void route();
  for (const t of state.tasks) {
    if (controllers.size >= state.settings.parallel) break;
    if (
      t.state !== "queued" ||
      !state.sessions[t.id]?.instruction ||
      controllers.has(t.id)
    )
      continue;
    if (
      state.tasks.some(
        (other) =>
          other !== t &&
          ["running", "review"].includes(other.state) &&
          other.cwd === t.cwd &&
          (needsConfirm(other.config) || needsConfirm(t.config)),
      )
    )
      continue;
    void run(t);
  }
}
function publishDelivery(t) {
  if (t.verifiedTurn === t.turn) return;
  t.verifiedTurn = t.turn;
  t.state = "done";
  t.time = t.finishedAt = now();
  t.progress =
    t.files.length > 1
      ? "已交付 · " + (t.files.length - 1) + " 份文件"
      : "已交付";
  const delivery = message(
    t.result.length > 4500
      ? t.result.slice(0, 4400) + "\n\n完整结果见右侧事项资料。"
      : t.result,
    t,
    "delivery",
  );
  delivery.source = {
    kind: "worker",
    model: t.execution?.reportedModel || t.agent,
    turn: t.turn,
    totalMs: t.startedAt ? now() - t.startedAt : undefined,
  };
  delivery.files = [...t.files];
  delivery.unread = true;
  t.messageId = delivery.id;
}

async function requestRework(t, control) {
  if (control.signal.aborted || closing) return;
  t.correction =
    "返工依据：" +
    t.review.issues +
    "。仅补齐未通过验收的交付物，保留已完成的工作，不要重复执行其他操作。";
  state.sessions[t.id].status = "finished";
  // A custom executable may do arbitrary work each time it starts. Ask again.
  if (t.config.agent === "custom") {
    arm(t);
    t.progress = "返工需确认 · " + t.review.issues + "\n" + t.progress;
    message(
      "「" +
        t.title +
        "」未通过验收。" +
        t.review.issues +
        "。请确认是否允许外部程序返工。",
      t,
    );
  } else {
    t.state = "queued";
    t.progress = "正在返工 · " + t.review.issues;
    message("「" + t.title + "」" + t.review.issues + "，已退回补齐。", t);
  }
}

async function run(t) {
  const control = new AbortController();
  controllers.set(t.id, control);
  const session = state.sessions[t.id];
  t.turn = uuid();
  t.startedAt = now();
  delete t.finishedAt;
  t.state = "running";
  t.progress = "正在启动 " + t.agent;
  session.status = "started";
  session.updatedAtMs = t.startedAt;
  save();
  try {
    if (!statSync(t.cwd).isDirectory()) throw Error("工作目录不可用。");
    const watcher = needsConfirm(t.config)
      ? await watchDeliveries(t.cwd, t.expected)
      : null;
    if (control.signal.aborted || closing) return;
    const output = await execute({
      onFile: watcher?.onFile,
      settings: t.config,
      thread: t.thread,
      cwd: t.cwd,
      prompt: [session.instruction, t.correction].filter(Boolean).join("\n"),
      signal: control.signal,
      onEvent: (event) => {
        if (control.signal.aborted || t.state !== "running") return;
        const events = (t.events ??= []);
        const id = t.turn + ":" + event.id;
        const prior = events.find((x) => x.id === id);
        const record = prior ?? { id, turn: t.turn, time: now() };
        Object.assign(record, {
          kind: event.kind,
          stage: event.stage,
          detail: event.detail || record.detail,
          status: event.status,
          exitCode: event.exitCode,
        });
        if (event.stage === "finished") record.finishedAt = now();
        if (!prior) events.push(record);
        t.events = events.slice(-250);
      },
      onModel: (model) => {
        if (t.execution && !control.signal.aborted && t.state === "running") {
          t.execution.reportedModel = model;
          save();
        }
      },
      onThread: (thread) => {
        t.thread = thread;
        save();
      },
      onUpdate: (note) => {
        if (t.state === "running" && t.progress !== note) {
          t.progress = note;
          save();
        }
      },
    });
    if (closing || control.signal.aborted) return;
    t.state = "review";
    t.progress = "正在核对交付物";
    save();
    const files = (await watcher?.current()) ?? [];
    if (control.signal.aborted || closing) return;
    const delivered = [
      ...new Set([...files, ...(t.correction ? t.files : [])]),
    ];
    const review = await verifyDelivery(
      t.cwd,
      t.expected,
      t.checks ?? criteriaFor(t.expected),
      delivered,
    );
    if (control.signal.aborted || closing) return;
    t.review = review;
    if (review.issues) {
      t.progress = review.issues;
      t.files = review.files;
      if (t.correction) throw Error("返工后仍未通过验收。" + review.issues);
      await requestRework(t, control);
      return;
    }
    const destination = join(session.workspaceDir, "receipt-" + t.turn);
    mkdirSync(destination, { mode: 0o700 });
    const path = join(destination, "result.md");
    writeFileSync(path, output, { mode: 0o600, flag: "wx" });
    if (readFileSync(path, "utf8") !== output)
      throw Error("结果文件核对失败。");
    const snapshots = await freezeDelivery(destination, t.cwd, review.files);
    if (control.signal.aborted || closing) return;
    t.receipt = path;
    t.outputPaths = review.files;
    t.files = [path, ...snapshots];
    t.result = output;
    session.status = "finished";
    publishDelivery(t);
    if (t.native) {
      if (desk.awaiting(t.id)) {
        if (t.reportBack) t.returning = true;
        desk.finish(t.id, null, output);
      }
    }
  } catch (e) {
    if (control.signal.aborted || closing) return;
    session.status = "error";
    t.state = "failed";
    t.finishedAt = now();
    t.progress = e.message;
    if (t.native) desk.finish(t.id, e);
    message("「" + t.title + "」执行失败。" + e.message, t);
  } finally {
    controllers.delete(t.id);
    if (!closing) {
      save();
      setImmediate(pump);
    }
  }
}
function stop(t) {
  controllers.get(t.id)?.abort();
  delete t.approvalTicket;
  t.state = "stopped";
  t.finishedAt = now();
  t.progress = "已停止";
  state.sessions[t.id].status = "aborted";
  message("已停止「" + t.title + "」。", t);
  if (t.native) {
    if (desk.awaiting(t.id)) desk.finish(t.id, Error("用户已停止任务。"));
    if (t.nativeTurn)
      void desk
        .request("abort", { sessionId: t.id, turnId: t.nativeTurn })
        .catch(() => {});
    return;
  }
}
function act(kind, t) {
  if (!t) return;
  if (
    (kind === "stop" && live(t)) ||
    (kind === "reject" && t.state === "approval")
  )
    stop(t);
  else if (kind === "approve" && t.state === "approval") {
    t.state = "queued";
    delete t.approvalTicket;
    if (t.execution) t.execution.approvedAt = now();
    t.progress = "已批准，等待执行";
  }
}
for (const t of state.tasks) {
  if (t.returning) {
    delete t.returning;
    if (!t.completion) t.reportError = "上次退出时汇报中断，仍可查看执行结果。";
  }
  if (t.continuing) {
    delete t.continuing;
    message("上次关闭时补充要求还在提交，请核对后再试。", t);
  }
  if (["running", "queued", "approval"].includes(t.state)) {
    delete t.approvalTicket;
    t.state = "interrupted";
    t.finishedAt = now();
    t.progress = "上次退出时尚未完成，可手动重试。";
    state.sessions[t.id].status = "interrupted";
  }
  if (t.state === "review") {
    // A legacy pending report has already run. Validate its real files before
    // showing it. Never repeat an external command during recovery.
    const expected = t.expected ?? expectedFiles({ goal: t.prompt });
    const files = t.files.slice(1);
    const review = await verifyDelivery(
      t.cwd,
      expected,
      criteriaFor(expected),
      files,
    );
    if (!review.issues && t.result) publishDelivery(t);
    else {
      t.state = "interrupted";
      t.progress = review.issues || "上次验收中断，可手动重试。";
      t.finishedAt = now();
      state.sessions[t.id].status = "interrupted";
    }
  }
}
for (const input of state.pending)
  if (input.submitted) {
    input.cancelled = true;
    const sent = state.messages.find((m) => m.id === input.key);
    if (sent) sent.deliveryState = "interrupted";
    message(
      "上次关闭时这条消息仍在处理，请先核对任务记录。",
      null,
      "system",
      uuid(),
      input.space,
    );
  }
delete state.backgroundTurn;
if (state.question && !state.question.conversation) {
  const origin = state.messages.find(
    (m) => m.id === state.question.requester?.runId,
  );
  state.question.conversation =
    origin?.conversation || state.engineChat || "main";
  state.question.space = origin?.space;
}
init();
preparePlanner(state.settings, safeDir);
if (process.env.BUNNY_SKIP_PREWARM !== "1")
  void desk.ready().catch((e) => {
    if (!closing) save({ error: e.message });
  });
pump();
