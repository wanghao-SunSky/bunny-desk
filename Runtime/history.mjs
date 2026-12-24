import { writeFile } from "node:fs/promises";
import { extname, isAbsolute } from "node:path";

const conversation = (item) => item.conversation || "main";
const unique = (values) => [...new Set(values.filter(Boolean))];

function literal(value) {
  const text = value.replace(/[\n\r]+/g, " ");
  const fence = "`".repeat(
    1 +
      (text.match(/`+/g) ?? []).reduce(
        (n, part) => Math.max(n, part.length),
        0,
      ),
  );
  return fence + " " + text + " " + fence;
}

function transcript(state, ids) {
  const groups = new Map(ids.map((id) => [id, []]));
  for (const message of state.messages)
    groups.get(conversation(message))?.push(message);
  const missing = [...groups]
    .filter(
      ([, rows]) =>
        !rows.length ||
        rows.some(
          (m) =>
            !m.id ||
            typeof m.text !== "string" ||
            !Number.isFinite(new Date(m.time).getTime()),
        ),
    )
    .map(([id]) => id);
  if (missing.length)
    throw Error("这些会话读取失败：" + missing.join("、") + "。请重试。");

  const tasks = new Map(),
    deliveries = new Map(),
    requests = new Map();
  for (const task of state.tasks ?? []) {
    tasks.set(task.id, task);
    if (task.requestId) {
      if (!requests.has(task.requestId)) requests.set(task.requestId, []);
      requests.get(task.requestId).push(task.id);
    }
    for (const version of [task, ...(task.versions ?? [])])
      if (version.messageId)
        deliveries.set(version.messageId, { task, version });
  }
  const spaces = new Map((state.spaces ?? []).map((s) => [s.id, s.name]));
  const roles = {
    user: "你",
    assistant: "Bunny",
    system: "系统",
    delivery: "任务交付",
  };
  const lines = [
    "# Bunny 历史对话",
    "",
    "导出内容只包含附件的引用。附件需要单独保存。",
    "",
  ];
  for (const [id, messages] of groups) {
    lines.push("## 会话 " + literal(id), "");
    for (const m of messages) {
      const delivered = deliveries.get(m.id);
      const version = delivered?.version;
      const taskIDs = unique([
        m.task,
        ...(m.taskIds ?? []),
        ...(requests.get(m.id) ?? []),
        delivered?.task.id,
      ]);
      const spaceIDs = unique([
        m.space,
        ...(m.relatedSpaces ?? []),
        ...taskIDs.map((t) => tasks.get(t)?.space),
      ]);
      lines.push(
        "### " +
          (roles[m.role] ?? m.role) +
          " · " +
          new Date(m.time).toISOString(),
        "",
        "- 消息 ID " + literal(m.id),
      );
      if (m.replyTo) lines.push("- 回复 " + literal(m.replyTo));
      for (const t of taskIDs)
        lines.push(
          "- 任务 " + literal(tasks.get(t)?.title ?? "") + " " + literal(t),
        );
      for (const s of spaceIDs)
        lines.push("- 事项 " + literal(spaces.get(s) ?? "") + " " + literal(s));
      lines.push("", (m.role === "delivery" && version?.result) || m.text, "");
      const files = unique([
        ...(m.files ?? []),
        ...(version?.files ?? []),
        ...(version?.evidence ?? []),
        version?.receipt,
      ]);
      if (files.length)
        lines.push(
          "**附件引用**",
          "",
          ...files.map((path) => "- " + literal(path)),
          "",
        );
    }
  }
  return lines.join("\n");
}

function busyConversations(state) {
  const busy = new Set();
  for (const request of state.pending ?? [])
    if (!request.cancelled) busy.add(conversation(request));
  if (state.question || state.backgroundTurn)
    busy.add(state.engineChat || conversation(state));
  const jobs = new Set(),
    requests = new Set();
  for (const task of state.tasks ?? []) {
    if (
      task.continuing ||
      task.returning ||
      ["approval", "queued", "running", "review", "waiting_answer"].includes(
        task.state,
      ) ||
      (!task.ignored &&
        ["failed", "interrupted", "review_failed"].includes(task.state))
    ) {
      busy.add(conversation(task));
      jobs.add(task.id);
      if (task.requestId) requests.add(task.requestId);
    }
  }
  if (jobs.size)
    for (const message of state.messages) {
      if (
        requests.has(message.id) ||
        jobs.has(message.task) ||
        message.taskIds?.some((id) => jobs.has(id))
      )
        busy.add(conversation(message));
    }
  return busy;
}

export function reconcileArchives(state) {
  const archived = new Set(state.archivedConversations);
  if (!archived.size) return archived;
  archived.delete(conversation(state));
  for (const id of busyConversations(state)) archived.delete(id);
  state.archivedConversations = [...archived];
  return archived;
}

export async function historyAction(state, value) {
  const { action, id } = value ?? {};
  if (action === "export") {
    const { ids, path } = value;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some((id) => typeof id !== "string" || !id)
    )
      throw Error("请选择要导出的会话。");
    if (
      typeof path !== "string" ||
      !isAbsolute(path) ||
      ![".md", ".markdown"].includes(extname(path).toLowerCase())
    )
      throw Error("请选择本机 Markdown 文件。");
    const markdown = transcript(state, ids);
    try {
      await writeFile(path, markdown, { flag: "wx", mode: 0o600, flush: true });
    } catch (error) {
      if (error.code === "EEXIST")
        throw Error("已有同名文件，请换一个文件名。");
      throw Error("导出文件保存失败，请重试。");
    }
    return;
  }
  if (!["archive", "restore"].includes(action)) throw Error("未知的会话操作。");
  if (!state.messages.some((m) => conversation(m) === id))
    throw Error("对话不存在。");
  const archived = new Set(state.archivedConversations);
  if (action === "restore") archived.delete(id);
  else {
    if (id === conversation(state))
      throw Error("请先切换对话，再归档当前对话。");
    if (busyConversations(state).has(id))
      throw Error("对话中还有进行中或待处理的任务，暂时无法归档。");
    archived.add(id);
  }
  state.archivedConversations = [...archived];
}
