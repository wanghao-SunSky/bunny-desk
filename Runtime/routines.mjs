import { randomUUID } from "node:crypto";

const strings = (keys) =>
  Object.fromEntries(keys.map((key) => [key, { type: "string" }]));
const fields = {
  ...strings(["cron_name", "prompt", "timezone", "schedule", "at"]),
  after: { type: "integer", minimum: 1 },
  enabled: { type: "boolean" },
};
const timing =
  "Provide exactly one of schedule (five-field cron in local timezone), at (ISO 8601 with offset), after (seconds from now). A user confirmation is required before changing any reminder. Never delegate scheduling to a worker.";
const definition = (name, description, properties, required = []) => ({
  type: "function",
  function: {
    name,
    description,
    parameters: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
  },
});
const id = strings(["cron_id"]);
export const routineTools = [
  definition(
    "cron_read",
    "List the user's reminders in the selected scope.",
    id,
  ),
  definition(
    "cron_create",
    "Schedule a reminder or recurring task in this chat. " + timing,
    fields,
    ["cron_name", "prompt"],
  ),
  definition(
    "self_reminder",
    "Ask to schedule one follow-up. " + timing,
    { after: fields.after, ...strings(["prompt", "cron_name"]) },
    ["after", "prompt"],
  ),
  definition(
    "cron_update",
    "Edit a reminder. Omit unchanged fields. " + timing,
    { ...fields, ...id },
    ["cron_id"],
  ),
  definition("cron_delete", "Ask to remove the specified reminder.", id, [
    "cron_id",
  ]),
];
const names = new Set(routineTools.map((t) => t.function.name));
export const isRoutine = (name) => names.has(name);

function plan(name, args, record) {
  if (name === "cron_delete")
    return { action: "delete", cronId: record.cronId };
  const title =
    args.cron_name?.trim() ||
    record?.name ||
    (name === "self_reminder" ? "Bunny · 跟进" : "");
  const prompt = args.prompt?.trim() || record?.prompt;
  if (!title || !prompt || prompt.length > 10000 || title.length > 160)
    throw Error("请填写定时任务名称和内容。");
  let schedule = record?.schedule;
  const supplied = [args.at, args.after, args.schedule].filter(
    (x) => x != null,
  ).length;
  if (supplied > 1 || (!supplied && !schedule))
    throw Error("请选择一个执行时间。");
  if (args.schedule != null) {
    const timezone =
      args.timezone ||
      record?.schedule?.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone;
    new Intl.DateTimeFormat("zh-CN", { timeZone: timezone });
    schedule = {
      kind: "recurring",
      expression: args.schedule.trim(),
      timezone,
    };
  } else if (supplied) {
    const at = args.at ? Date.parse(args.at) : Date.now() + 1000 * args.after;
    if (
      !Number.isSafeInteger(at) ||
      at <= Date.now() ||
      !Number.isFinite(new Date(at).valueOf())
    )
      throw Error("请提供未来的执行时间。");
    schedule = { kind: "once", runAtMs: at };
  }
  const enabled = args.enabled ?? record?.enabled ?? true;
  if (typeof enabled !== "boolean") throw Error("启用状态无效。");
  return {
    action: record ? "update" : "create",
    cronId: record?.cronId,
    name: title,
    prompt,
    schedule,
    enabled,
  };
}

export function calendar({ state, panel, save, request }) {
  let waiting;
  const owns = (item, turn) => {
    const owner = state.routineOwners?.[item.cronId];
    if (!owner) return !turn.space;
    return (
      owner.conversation === turn.conversation &&
      (!turn.space || turn.space === owner.space)
    );
  };
  async function manage(value, turn) {
    const { items, id } = await request("schedule", value);
    const owners = (state.routineOwners ??= {});
    if (value.action === "create" && id)
      owners[id] = {
        conversation: turn?.conversation || state.conversation || "main",
        space: turn?.space,
      };
    if (value.action === "delete") delete owners[value.cronId];
    panel.schedule = items.map((item) => ({
      ...item,
      space: owners[item.cronId]?.space,
    }));
    return panel.schedule;
  }
  function decide(id, accept) {
    if (
      !waiting ||
      waiting.id !== id ||
      waiting.signal.aborted ||
      waiting.conversation !== (state.conversation || "main")
    )
      throw Error("这次确认已失效。");
    waiting.finish(accept === true);
  }
  async function apply({ name, arguments: args }, turn, signal) {
    const items = (await manage({ action: "list" })).filter((item) =>
      owns(item, turn),
    );
    const found = items.find((item) => item.cronId === args.cron_id);
    if (name === "cron_read") {
      return (
        args.cron_id ? items.filter((item) => item === found) : items
      ).map(({ cronId, name, prompt, enabled, schedule, nextRunAtMs }) => ({
        cron_id: cronId,
        name,
        prompt,
        enabled,
        schedule,
        nextRunAtMs,
      }));
    }
    const editing = ["cron_delete", "cron_update"].includes(name);
    if (editing && !found) throw Error("当前对话找不到这个定时任务。");
    const command = plan(name, args, editing ? found : null);
    signal.throwIfAborted();
    if (waiting) throw Error("请先处理当前的定时任务请求。");
    const id = randomUUID();
    const approved = await new Promise((resolve) => {
      function finish(value) {
        signal.removeEventListener("abort", abort);
        waiting = undefined;
        delete panel.routineApproval;
        resolve(value);
      }
      const abort = () => finish(false);
      waiting = { id, finish, signal, conversation: turn.conversation };
      signal.addEventListener("abort", abort, { once: true });
      const details = command.action === "delete" ? found : command;
      panel.routineApproval = {
        id,
        space: turn.space,
        conversation: turn.conversation,
        action: command.action,
        name: details.name,
        prompt: details.prompt,
        enabled: details.enabled,
        schedule: details.schedule,
      };
      save();
    });
    signal.throwIfAborted();
    if (!approved) {
      save();
      return { approved: false, changed: false };
    }
    if (editing) {
      const updated = (await manage({ action: "list" })).find(
        (item) => item.cronId === found.cronId,
      );
      if (
        !updated ||
        !owns(updated, turn) ||
        ["name", "prompt", "schedule", "enabled"].some(
          (k) => JSON.stringify(updated[k]) !== JSON.stringify(found[k]),
        )
      )
        throw Error("定时任务已经变更，请重新确认。");
    }
    signal.throwIfAborted();
    const changed = await manage(command, turn);
    save();
    const current = changed.find(
      (item) =>
        item.cronId === command.cronId ||
        (command.action === "create" &&
          !items.some((x) => x.cronId === item.cronId) &&
          owns(item, turn)),
    );
    return {
      approved: true,
      changed: true,
      cron_id: current?.cronId ?? command.cronId,
      enabled: current?.enabled,
      nextRunAtMs: current?.nextRunAtMs,
    };
  }
  return { apply, decide, manage };
}
