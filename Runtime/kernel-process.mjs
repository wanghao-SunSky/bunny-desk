import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import { openBunny } from "./bunny-host.mjs";
process.umask(0o077);
const [, , dataDir, workspace] = process.argv;
const pending = new Map(),
  requests = new Map();
let shuttingDown = false,
  app;
const send = (type, data, id, error, code) => {
  if (process.connected) process.send({ type, data, id, error, code });
};
const event = (name, payload = {}) => send("event", { type: name, ...payload });
async function bridge(type, { signal, onPreview, ...data }) {
  signal.throwIfAborted();
  const id = randomUUID();
  const stop = () => {
    send("cancel", undefined, id);
    pending.get(id)?.reject(Error("已停止"));
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    return await new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      send(type, data, id);
    });
  } finally {
    signal.removeEventListener("abort", stop);
    pending.delete(id);
  }
}
function executeTask({
  sessionId,
  turnId,
  dispatchTurnId,
  direct,
  task,
  title,
  spaceId,
  workspace,
  signal,
  assignment,
  files,
}) {
  return bridge("executeTask", {
    sessionId,
    turnId,
    dispatchTurnId,
    direct,
    task,
    title,
    spaceId,
    workspace,
    signal,
    assignment,
    files,
  });
}
function visible(message) {
  if (
    message.role !== "assistant" ||
    !message.content?.trim() ||
    message.toolCalls?.length
  )
    return;
  event("reply", {
    id: message.id,
    text: message.content,
    turnId: message.turnId,
    time: message.timestamp,
    origin: message.origin?.kind,
  });
}
async function finalMessages(turnId) {
  const { messages } = await app.cli.getMessages({
    id: app.root.mainSessionId,
    limit: 80,
  });
  for (const m of messages)
    if (m.turnId === turnId)
      visible({
        id: m.msgId,
        role: m.role,
        content: m.msgContent,
        turnId,
        time: m.timestamp,
        toolCalls: m.toolCalls,
      });
}
async function refreshQuestion() {
  const { request } = await app.cli.getPendingQuestionnaire({
    name: "bunny",
    sessionId: app.root.mainSessionId,
  });
  event("question", { request: request ?? null });
}
async function notify({
  type,
  frame,
  sessionId,
  turnId,
  event: activity,
  message,
}) {
  if (shuttingDown || !app) return;
  if (type === "frame" && frame.type === "message") visible(frame.message);
  if (type === "error") event("host-error", { sessionId, turnId, message });
  if (type !== "activity") return;
  if (activity.type === "workline.updated") await publishSpaces();
  if (activity.type.startsWith("questionnaire.")) await refreshQuestion();
  if (activity.type === "assignment.updated") {
    const a = activity.payload.assignment;
    if (a?.session?.sessionId)
      event("assignment", {
        sessionId: a.session.sessionId,
        spaceId: a.worklineId,
        title: a.session.title,
        state: a.state,
        stalled: a.stallReason,
        successor: a.assignment?.completion?.successorSessionId,
        completion: a.assignment?.completion?.state,
      });
  }
  if (
    sessionId === app.root.mainSessionId &&
    activity.type.startsWith("session.")
  ) {
    if (activity.type === "session.finish") {
      await finalMessages(turnId);
      await publishSpaces();
    }
    if (
      [
        "session.start",
        "session.finish",
        "session.error",
        "session.abort",
      ].includes(activity.type)
    )
      event("root", { phase: activity.type, turnId });
  }
}
const ready = openBunny({
  dataDir,
  workspace,
  coordinate: (data) => bridge("coordinate", data),
  executeTask,
  notify,
}).then((value) => (app = value));
ready.catch(() => {});
async function listSpaces() {
  const spaces = await app.worklines.list();
  return spaces.map((w) => {
    const { summary, directory } = app.worklines.readContext(w.id);
    return { ...w, brief: summary, folder: directory };
  });
}
async function publishSpaces() {
  event("spaces", { spaces: await listSpaces() });
}

async function syncSpaces(input) {
  const current = await app.worklines.list();
  const bindings = {};
  const projectPaths = new Set(
    (await app.assignments.projects())
      .filter((p) => !p.hidden)
      .map((p) => p.workspaceDir),
  );
  for (const s of input.spaces) {
    const paths = s.projects?.length
      ? s.projects
      : s.project
        ? [s.project]
        : [];
    for (const dir of paths)
      if (!projectPaths.has(dir)) {
        await app.projects.create({
          displayName: basename(dir),
          workspaceDir: dir,
        });
        projectPaths.add(dir);
      }
    const existing =
      current.find((x) => x.id === (s.nativeId ?? s.id)) ??
      current.find((x) => x.name === s.name);
    const fields = { name: s.name, goal: s.goal || "", projects: paths };
    if (!existing) {
      const made = await app.worklines.create(fields);
      bindings[s.id] = made.id;
    } else {
      if (
        s.changed &&
        (existing.name !== s.name ||
          (existing.goal || "") !== fields.goal ||
          JSON.stringify(existing.projects) !== JSON.stringify(paths))
      )
        await app.worklines.update(existing.id, fields);
      bindings[s.id] = existing.id;
    }
  }
  return { bindings, spaces: await listSpaces() };
}
async function handle(type, data, signal) {
  if (type === "close") {
    shuttingDown = true;
    await ready.catch(() => {});
    await app?.close();
    return;
  }
  await ready;
  signal.throwIfAborted();
  switch (type) {
    case "ready":
      return { root: app.root, spaces: await listSpaces() };
    case "spaces":
      return syncSpaces(data);
    case "scope": {
      const { desktopScopes } = await import("./upstream/bunny/engine.mjs");
      desktopScopes.set(data.id, data.key);
      return true;
    }
    case "direct": {
      const { key, space, text, title, project, files } = data;
      const result = await app.assignments.createFromTool({
        callerSessionId: app.root.mainSessionId,
        callerTurnId: key,
        requestId: key,
        trigger: "user",
        space,
        project: project || undefined,
        title,
        content: text,
        userWords: text,
        reportBack: false,
        attachments: files,
      });
      return { id: result.sessionId, reused: result.reused };
    }
    case "complete": {
      const result = await app.assignments.setCompletion({
        callerSessionId: app.root.mainSessionId,
        sessionId: data.id,
        state: data.state,
        by: data.by === "user" ? "user" : "assigner",
        summary: data.summary,
      });
      return result.assignment?.completion;
    }
    case "sendTask":
    case "send": {
      const result = await app[type]({ ...data, signal });
      return { turnId: result.turnId };
    }
    case "abort":
      return app.cli.abortSession({
        id: data.sessionId,
        turnId: data.turnId,
        reason: "user",
      });
    case "new": {
      const r = await app.cli.requestCompaction({
        id: app.root.mainSessionId,
        name: "bunny",
        reason: "bunny_user_reset",
      });
      if (!r.success) throw Error(r.code || "新对话创建失败。");
      return true;
    }
    case "question":
      await refreshQuestion();
      return;
    case "answer": {
      const action = data.dismiss
        ? "dismissQuestionnaire"
        : "replyQuestionnaire";
      const result = await app.cli[action]({
        name: "bunny",
        requestId: data.id,
        schemaVersion: data.schemaVersion,
        answers: data.answers,
      });
      await refreshQuestion();
      return result;
    }
    case "reaction": {
      const record = await app.cli.options.bunnyMessageReactions.set({
        sessionId: app.root.mainSessionId,
        messageId: data.id,
        partId: "bubble",
        emoji: data.value,
      });
      return record?.emoji;
    }
    case "read": {
      const userId = "desktop",
        sessionId = app.root.mainSessionId;
      const store = app.cli.options.bunnyReadStates;
      const current = store.get(userId, sessionId).state;
      const before = current ? JSON.parse(current.stateJson).ids : [];
      const ids = [...new Set([...(before || []), ...data.ids])].slice(-2000);
      const result = store.save({
        userId,
        sessionId,
        baseRevision: current?.revision ?? 0,
        stateJson: JSON.stringify({ ids }),
      });
      if (result.conflict) throw Error("已读记录已更新，请重试。");
      return result.state.revision;
    }
    case "schedule": {
      const api = app.cron;
      const { action, cronId, ...value } = data;
      const target = { mode: "sessionId", sessionId: app.root.mainSessionId };
      let created;
      if (action === "create")
        created = await api.createDefinition({
          ...value,
          agentName: "bunny",
          sessionTarget: target,
        });
      else if (action === "update")
        await api.updateDefinition({ ...value, cronId });
      else if (action === "delete") await api.deleteDefinition({ cronId });
      else if (action === "run") await api.triggerManualRun(cronId);
      else if (action !== "list") throw Error("未知定时任务操作。");
      const { items } = api.listDefinitions({ agentName: "bunny", limit: 100 });
      return {
        id: created?.cronId ?? cronId,
        items: items.map((d) => ({
          ...d,
          runs: api.listRuns({ cronId: d.cronId, limit: 12 }).items,
        })),
      };
    }
    case "memory": {
      const store = app.memory.store;
      if (data.action && data.action !== "list")
        await store.remember(
          { ...data, basis: "用户原话" },
          app.root.mainSessionId + "/" + randomUUID(),
        );
      const files = await store.withLock(() => store.reconcile());
      return files["MEMORY.md"] ?? "";
    }
    default:
      throw Error("未知的 Bunny 请求。");
  }
}
process.on("disconnect", () => {
  shuttingDown = true;
  app?.close().finally(() => process.exit());
  setTimeout(() => process.exit(), 2000).unref();
});
process.on("message", async ({ type, id, data, error, code }) => {
  if (type === "cancel") return requests.get(id)?.abort();
  if (type === "response") {
    const job = pending.get(id);
    if (error) job?.reject(Object.assign(Error(error), { code }));
    else job?.resolve(data);
    return;
  }
  const controller = new AbortController();
  requests.set(id, controller);
  try {
    send("response", await handle(type, data, controller.signal), id);
  } catch (e) {
    send("response", undefined, id, e.message || "Bunny 运行失败。", e.code);
  } finally {
    requests.delete(id);
  }
});
