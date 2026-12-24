import { DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  copyFileSync,
  constants,
  statSync,
  realpathSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { join, basename } from "node:path";
import { randomUUID as uuid } from "node:crypto";
import { createInterface } from "node:readline";
import { initializeAssignments } from "./upstream/assignments.js";
import { sessionEvents, taskRepository } from "./assignment-ports.mjs";
import {
  expectedFiles,
  criteriaFor,
  watchDeliveries,
  verifyDelivery,
} from "./acceptance.mjs";
import {
  execute,
  validCommand,
  terminateAll,
  preparePlanner,
} from "./agent.mjs";
import { plan } from "./plan.mjs";
process.umask(0o077);
const home = process.argv[2];
mkdirSync(home, { recursive: true });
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
  sessions: {
    root: { sessionId: "root", agentName: "bunny", sessionType: "root" },
  },
  assignments: {},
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
const now = Date.now,
  root = state.sessions.root;
const job = (id) => state.tasks.find((j) => j.id === id);
const space = (id) => state.spaces.find((s) => s.id === id);
const live = (t) =>
  ["queued", "running", "review", "approval"].includes(t.state);
const statusText = {
  approval: "等待批准",
  queued: "排队中",
  running: "进行中",
  review: "核对中",
  done: "已完成",
  stopped: "已停止",
  failed: "执行失败",
  interrupted: "已中断",
};
function message(text, task, role = "assistant", id = uuid(), ref) {
  state.messages.push({
    id,
    conversation: task?.conversation ?? state.conversation ?? "main",
    role,
    text,
    time: now(),
    task: task?.id,
    space: task?.space || ref || undefined,
  });
}
let focusMessage;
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
  persist.run(JSON.stringify(state));
  const { messages, spaces, tasks, settings } = state;
  const conversation = state.conversation || "main";
  const history = new Map();
  const visible = [];
  for (const m of messages) {
    const id = m.conversation || "main";
    if (!history.has(id))
      history.set(id, { id, title: m.text.slice(0, 45), time: m.time });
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
    settings,
    conversation,
    history: [...history.values()].reverse(),
    focusMessage,
    messages: focusMessage ? visible : visible.slice(-500),
    spaces: [...spaces].sort((a, b) => b.time - a.time),
    tasks: tasks.map(
      ({
        id,
        space,
        title,
        state,
        progress,
        result,
        time,
        agent,
        files,
        startedAt,
        finishedAt,
        activity,
        prompt,
      }) => ({
        id,
        space,
        title,
        state,
        progress,
        result: result.slice(0, 64000),
        time,
        agent,
        files,
        startedAt,
        finishedAt,
        activity,
        prompt,
      }),
    ),
    thinking: state.pending.some((q) => !q.cancelled),
  };
  process.stdout.write(JSON.stringify({ snapshot, ...extra }) + "\n");
}
function status(ref) {
  const list = state.tasks.filter((t) => !ref || t.space === ref);
  let rows = list.filter(live);
  if (!rows.length) rows = list.slice(-3);
  return (
    rows
      .map(
        (j) => "「" + j.title + "」" + statusText[j.state] + " · " + j.progress,
      )
      .join("\n") ||
    (state.pending.length
      ? "正在梳理你的要求，还没有派出任务。"
      : "目前没有在执行的任务。")
  );
}
const isStatus = (text) =>
  /^(?:那|你|你那|现在|目前|这边|那个|任务|工作|事情|做得|弄得|搞得|所有任务|各个任务|整体|查一下|看一下|帮我看看|现在的|的|有啥|有没有|有|什么|啥|最新|咋|怎么样|如何|进展|进度|状态|到哪|到哪一步|好了|完成了|做完了|了|吗|呢|吧|呀|啊|[?？。！!\s]){1,16}$/.test(
    text,
  ) && /如何|怎么样|进度|进展|状态|咋|到哪|好了|做完了|完成了/.test(text);
function receive(input) {
  const { kind, key, id, value } = input;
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
  if (kind === "locate") {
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
    message(text, null, "user", key, input.space);
    if (files.length) state.messages.at(-1).files = files;
    if (
      !files.length &&
      /^(?:你好[呀啊吗]?|您好|嗨|哈[啰喽]|hi|hello|在吗|在不在)[~～！!。？?\s]*$/i.test(
        text,
      )
    )
      message("我在，今天想做点什么？", null, "assistant", uuid(), input.space);
    else if (
      !files.length &&
      (isStatus(text) ||
        /^(?:你|Bunny)?(?:现在|目前|这会儿)?正?在(?:做什么|干嘛|干什么|忙什么)(?:呀|呢|啊)?[？?!！。\s]*$/i.test(
          text,
        ))
    )
      message(status(input.space), null, "assistant", uuid(), input.space);
    else if (
      /^(?:全部|所有)?(?:停止|取消|停下|停掉|别做了|暂停)(?:所有|全部|当前|这个)?(?:任务|工作)?[。！!]*$/.test(
        text,
      )
    ) {
      const active = state.tasks.filter(
        (t) => live(t) && (!input.space || t.space === input.space),
      );
      const queue = state.pending.filter(
        (q) => !q.cancelled && (!input.space || q.space === input.space),
      );
      if (active.length + queue.length > 1 && !/全部|所有/.test(text))
        message("有多项工作正在处理。可在右侧选择任务，或说“全部停止”。");
      else {
        for (const q of queue) {
          q.cancelled = true;
          if (q === state.pending[0]) planning?.abort();
        }
        for (const task of active) stop(task);
        if (queue.length) message("已取消尚未派出的工作。");
        if (!queue.length && !active.length) message("目前没有在执行的任务。");
      }
    } else
      state.pending.push({
        text,
        key,
        space: input.space,
        conversation: state.conversation || "main",
        files,
        time: now(),
      });
  } else if (kind === "cancelPlan") {
    const item = state.pending.find((q) => q.key === id && !q.cancelled);
    if (item) {
      item.cancelled = true;
      if (item === state.pending[0]) planning?.abort();
      message("已停止安排这条消息。", null, "assistant", uuid(), item.space);
    }
  } else if (kind === "pin" || kind === "spaceStatus") {
    const item = space(id);
    if (!item) throw Error("找不到该事项。");
    if (kind === "pin") item.pinned = !!value;
    else if (["待办", "进行中", "已完成", ""].includes(value))
      item.status = value;
  } else if (kind === "settings") {
    validCommand(value);
    if (value.directory && !statSync(value.directory).isDirectory())
      throw Error("请选择项目目录。");
    state.settings = {
      ...value,
      parallel: Math.min(8, Math.max(1, value.parallel)),
    };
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
          return realpathSync(p);
        }),
      ),
    ];
    const files = [...new Set(value.files || [])].map((f) => {
      if (old?.files.includes(f)) return f;
      const source = realpathSync(f);
      if (!statSync(source).isFile()) throw Error("请添加文件。");
      const dest = join(home, "spaces", value.id, "references", uuid());
      mkdirSync(dest, { recursive: true });
      const path = join(dest, basename(source));
      copyFileSync(
        source,
        path,
        constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE,
      );
      return path;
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
  } else act(kind, job(id));
  state.seen.push(key);
  save({ ack: key });
  setImmediate(pump);
}
function init() {
  const lines = createInterface({ input: process.stdin });
  lines.on("line", (line) => {
    let input;
    try {
      input = JSON.parse(line);
      receive(input);
    } catch (e) {
      save({ ack: input?.key, error: e.message });
    }
  });
  lines.on("close", shutdown);
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  process.stdout.on("error", shutdown);
  save();
}
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  terminateAll();
  void assignments.close();
  setTimeout(() => process.exit(0), 1800).unref();
}
const controllers = new Map();
let routing = false,
  planning;
const assignment = (id) => state.assignments[id];
const bus = sessionEvents();
const ports = {
  sessions: {
    get: (id) => state.sessions[id],
    update: (id, changes) => Object.assign(state.sessions[id], changes),
  },
  coordinators: {
    coordinationOf: (name) =>
      name === "bunny" ? { role: "coordinator" } : undefined,
  },
  messages: {
    listRecent: async (id) => [{ msg_content: job(id)?.progress || "" }],
  },
  stream: bus.stream,
  events: bus.events,
  tasks: taskRepository(state, () => persist.run(JSON.stringify(state))),
  worklines: {
    list: async () => state.spaces.map(({ id, name }) => ({ id, name })),
    directory: (id) => join(home, "spaces", id),
    sessionSpace: (id) => state.sessions[id]?.ref,
  },
  agents: {
    taskAgent: async (name) => name || "codex",
    displayName: async () => "Bunny",
    currentRoot: async () => "root",
  },
  records: {
    createSession(s) {
      state.sessions[s.sessionId] = s;
      return s;
    },
  },
  nowMs: now,
  logger: console,
  assets: async (id) => (job(id)?.files || []).map((path) => ({ path })),
  reviewChecks: () => true,
  facts: {
    status: async (s) => ({
      state: engineStatus(job(s.sessionId)),
      pendingQuestionCount: 0,
    }),
    lastTurn: async (id) =>
      job(id)?.turn && !["approval", "queued"].includes(job(id).state)
        ? { turnId: job(id).turn, state: engineStatus(job(id)) }
        : undefined,
    messages: async (id) => [
      { role: "assistant", content: job(id)?.result || "" },
    ],
  },
  conversation: {
    lifecycle: {
      deleteSession(id) {
        delete state.sessions[id];
        delete state.assignments[id];
      },
    },
    ingress: {
      submit: async ({ sessionId, message: body }) => {
        if (sessionId === "root") {
          for (const entry of body.origin.assignmentReport.items) {
            const t = job(entry.sessionId);
            if (t && entry.reportKey === t.id + ":" + t.turn + ":completed")
              t.report = body.content;
          }
          return { turnId: uuid() };
        }
        const session = state.sessions[sessionId];
        session.instruction = body.content;
        setImmediate(pump);
        return { turnId: uuid() };
      },
    },
  },
};
const engineStatus = (t) =>
  ({
    review: "completed",
    done: "completed",
    stopped: "stopped",
    interrupted: "failed",
    approval: "waiting_approval",
  })[t?.state] ||
  t?.state ||
  "completed";
const assignments = initializeAssignments(ports, (status) => {
  const t = job(status.session.sessionId);
  if (
    t?.state === "running" &&
    status.stalled &&
    status.stallReason &&
    t.progress !== status.stallReason
  ) {
    t.progress = status.stallReason;
    save();
  }
});
const service = assignments.service;
const reports = { settled: (id) => service.turnSettled(id) };
const safeDir = join(home, "coordinator");
mkdirSync(safeDir, { recursive: true });
function needsConfirm(config) {
  return config.agent === "custom" || config.writable;
}
function arm(t) {
  const custom = t.config.agent === "custom";
  if (!t.expected) {
    t.expected = expectedFiles({ goal: t.prompt });
    assignment(t.id).doneWhen = criteriaFor(t.expected);
  }
  // config is a task-local copy. An explicit output needs a write grant for
  // this assignment only. A retry takes a fresh copy and requests approval.
  const once =
    !custom &&
    !t.config.writable &&
    (t.expected.names.length > 0 || t.expected.formats.length > 0);
  if (once) t.config.writable = true;
  t.state = needsConfirm(t.config) ? "approval" : "queued";
  t.progress =
    t.state === "queued"
      ? "等待执行"
      : (custom
          ? "外部程序使用自身权限 · " + t.config.command
          : once
            ? "仅本次允许 Codex 在工作目录内写入"
            : "允许 Codex 在工作目录内写入") +
        "\n" +
        t.cwd +
        "\n" +
        t.prompt.slice(0, 600);
}
async function assign(input, desc, index) {
  const name = (desc.space || desc.title).trim().slice(0, 60);
  let s = space(input.space) || state.spaces.find((x) => x.name === name);
  if (!s) {
    s = {
      id: uuid(),
      name,
      goal: desc.goal,
      project: state.settings.directory,
      time: now(),
      files: [],
    };
    state.spaces.push(s);
  }
  s.files = [...new Set([...s.files, ...input.files])];
  s.time = now();
  const config = structuredClone(state.settings);
  const title = desc.title.slice(0, 80);
  const agent = config.agent === "custom" ? basename(config.command) : "Codex";
  const expected = expectedFiles(desc);
  const criteria = [desc.criteria, ...criteriaFor(expected)].filter(Boolean);
  const previous = state.tasks.findLast(
    (t) => t.space === s.id && t.state === "done",
  );
  const content = [
    desc.goal,
    s.goal && s.goal !== desc.goal ? "事项目标：" + s.goal : "",
    s.projects?.length > 1
      ? "其他参考项目（只读）：\n" + s.projects.slice(1).join("\n")
      : "",
    s.files.length ? "相关资料路径：\n" + s.files.join("\n") : "",
    previous
      ? "上一轮内容（仅作背景）：\n" + previous.result.slice(0, 3000)
      : "",
    ...criteriaFor(expected).map((line) => line.split("⟦")[0]),
    "只负责此项，不另派 Agent。要求交付文件时，在当前项目中实际生成并核对，回复中列出路径。工作台另存回复文本。不要执行付款、对外发布或发送消息。",
  ]
    .filter(Boolean)
    .join("\n");
  if (s.project || config.directory)
    realpathSync(s.project || config.directory);
  const accepted = await service.createFromTool({
    callerSessionId: "root",
    requestId: input.key + "-" + index,
    space: s.id,
    agent: config.agent,
    title,
    content,
    userWords: input.text,
    doneWhen: criteria,
  });
  const id = accepted.sessionId;
  if (job(id)) return job(id);
  const session = state.sessions[id];
  const cwd = realpathSync(
    s.project || config.directory || session.workspaceDir,
  );
  const t = {
    id,
    space: s.id,
    title,
    agent,
    conversation: input.conversation || "main",
    prompt: input.text,
    expected,
    result: "",
    time: now(),
    files: [],
    config,
    cwd,
  };
  arm(t);
  state.tasks.push(t);
  return t;
}
async function route() {
  if (routing || !state.pending.length || closing) return;
  routing = true;
  root.status = "started";
  const input = state.pending[0];
  planning = new AbortController();
  try {
    if (input.cancelled) return;
    const direct = input.text.match(/^\/run\s+([\s\S]+)/);
    // Unambiguous single-file reads can go straight to the configured worker.
    const readOnly =
      /^(?:请)?(?:帮我)?(?:实际)?读取(?:当前项目下的|当前目录下的)?\s*[`“"]?[\w.\-\u4e00-\u9fff/]+\.[a-z0-9]{1,8}[`”"]?(?:[，,]只(?:回复|返回|输出)[^，,。！？?]{1,26})?(?:[，,]禁止修改文件)?[。！!]?$/i.test(
        input.text,
      );
    const brief =
      direct?.[1]?.trim() ||
      (readOnly && input.files.length === 0 ? input.text : "");
    const result = brief
      ? {
          jobs: [
            {
              title: brief.slice(0, 27),
              space: brief.slice(0, 18),
              goal: brief,
              criteria: "按原要求完成",
            },
          ],
        }
      : await plan(
          state,
          input,
          safeDir,
          planning.signal,
          (phase) => {
            if (!closing && !input.cancelled && input.phase !== phase) {
              input.phase = phase;
              save();
            }
          },
          (text) => {
            if (!input.cancelled && !closing)
              process.stdout.write(
                JSON.stringify({ preview: { id: input.key, text } }) + "\n",
              );
          },
        );
    if (closing || input.cancelled) return;
    const jobs = [];
    for (const [i, desc] of result.jobs.entries()) {
      if (input.cancelled) break;
      const assigned = await assign(input, desc, i);
      if (input.cancelled) {
        stop(assigned);
        return;
      }
      jobs.push(assigned);
    }
    const original = state.messages.find((m) => m.id === input.key);
    if (original && jobs.length) {
      original.relatedSpaces = [...new Set(jobs.map((t) => t.space))];
      original.space ||= jobs[0].space;
    }
    const waiting = jobs.filter((t) => t.state === "approval");
    if (waiting.length)
      message(
        "已准备好「" +
          waiting.map((t) => t.title).join("」、「") +
          "」，请在工作台确认执行权限。",
        waiting[0],
      );
    else if (result.reply || jobs.length)
      message(
        result.reply || "已派给 " + jobs[0].agent + " 处理。",
        jobs[0],
        "assistant",
        uuid(),
        input.space,
      );
    else message("请再说一下你希望我完成什么。");
    if (result.memoryReply) state.messages.at(-1).memoryReply = true;
    if (jobs.length > 1)
      state.messages.at(-1).relatedSpaces = original?.relatedSpaces;
  } catch (e) {
    if (!closing && !input.cancelled)
      message("未能派单。" + e.message, null, "assistant", uuid(), input.space);
  } finally {
    if (!closing) {
      state.pending.shift();
      planning = null;
      root.status = "finished";
      routing = false;
      reports.settled("root");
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
      !state.sessions[t.id].instruction ||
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
  message(
    t.result.length > 4500
      ? t.result.slice(0, 4400) + "\n\n完整结果见右侧事项资料。"
      : t.result,
    t,
  );
}

async function requestRework(t, control) {
  const handoff = await service.prepareSend({
    callerSessionId: "root",
    sessionId: t.id,
    reason: "rework",
  });
  if (control.signal.aborted || closing) {
    await handoff.rollback();
    return;
  }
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
  bus.emit("session.start", t);
  save();
  try {
    if (!statSync(t.cwd).isDirectory()) throw Error("工作目录不可用。");
    const prev = state.tasks.findLast(
      (j) =>
        j.space === t.space &&
        j.id !== t.id &&
        j.state === "done" &&
        (j.cwd === t.cwd ||
          (!t.config.directory &&
            !space(t.space)?.project &&
            !t.config.writable)) &&
        j.thread &&
        j.config.writable === t.config.writable &&
        !j.followed,
    );
    if (prev && !t.thread && t.config.agent === "codex") {
      prev.followed = true;
      t.thread = prev.thread;
    }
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
      onThread: (thread) => {
        t.thread = thread;
        save();
      },
      onUpdate: (note) => {
        if (t.state === "running" && t.progress !== note) {
          t.progress = note;
          bus.update(t.id, note);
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
      assignment(t.id).doneWhen ?? [],
      delivered,
    );
    if (control.signal.aborted || closing) return;
    t.review = review;
    if (review.issues) {
      t.progress = review.issues;
      t.files = review.files;
      if (t.correction) throw Error("返工后仍未通过验收。" + review.issues);
      bus.emit("session.error", t);
      await requestRework(t, control);
      return;
    }
    const destination = join(session.workspaceDir, "receipt-" + t.turn);
    mkdirSync(destination, { mode: 0o700 });
    const path = join(destination, "result.md");
    writeFileSync(path, output, { mode: 0o600, flag: "wx" });
    if (readFileSync(path, "utf8") !== output)
      throw Error("结果文件核对失败。");
    t.files = [path, ...review.files];
    t.result = output;
    session.status = "finished";
    publishDelivery(t);
    bus.emit("session.finish", t);
  } catch (e) {
    if (control.signal.aborted || closing) return;
    session.status = "error";
    t.state = "failed";
    t.finishedAt = now();
    t.progress = e.message;
    bus.emit("session.error", t);
    message("「" + t.title + "」执行失败。" + e.message, t);
  } finally {
    controllers.delete(t.id);
    service.turnSettled(t.id);
    if (!closing) {
      save();
      setImmediate(pump);
    }
  }
}
function stop(t) {
  controllers.get(t.id)?.abort();
  t.state = "stopped";
  t.finishedAt = now();
  t.progress = "已停止";
  state.sessions[t.id].status = "aborted";
  if (assignment(t.id).pendingStart) {
    state.sessions[t.id].instruction = assignment(t.id).pendingStart.content;
    ports.tasks.clearPendingStart(t.id);
  }
  if (t.turn && controllers.has(t.id)) bus.emit("session.abort", t);
  message("已停止「" + t.title + "」。", t);
  void service.release(t.id).then(() => {
    save();
    pump();
  });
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
    t.progress = "已批准，等待执行";
  } else if (
    kind === "retry" &&
    ["stopped", "failed", "interrupted"].includes(t.state)
  ) {
    t.config = structuredClone(state.settings);
    t.agent =
      t.config.agent === "custom" ? basename(t.config.command) : "Codex";
    t.time = now();
    t.result = "";
    t.files = [];
    delete t.thread;
    delete t.turn;
    delete t.review;
    delete t.correction;
    delete t.startedAt;
    delete t.finishedAt;
    arm(t);
  }
}
root.status = "finished";
for (const t of state.tasks) {
  if (!t.expected && ["approval", "queued"].includes(t.state)) arm(t);
  if (
    t.state === "running" ||
    (t.state === "queued" && needsConfirm(t.config))
  ) {
    t.state = "interrupted";
    t.finishedAt = now();
    t.progress = "上次退出时尚未完成，可手动重试。";
    state.sessions[t.id].status = "interrupted";
    if (assignment(t.id).pendingStart) {
      state.sessions[t.id].instruction = assignment(t.id).pendingStart.content;
      ports.tasks.clearPendingStart(t.id);
    }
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
await assignments.recover();
init();
preparePlanner(state.settings, safeDir);
pump();
