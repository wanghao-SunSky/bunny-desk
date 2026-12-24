import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { historyAction, reconcileArchives } from "../Runtime/history.mjs";

const state = {
  conversation: "current",
  messages: [
    { id: "start", role: "user", text: "原始请求", time: 1 },
    {
      id: "now",
      role: "assistant",
      conversation: "current",
      text: "当前对话",
      time: 2,
    },
  ],
  tasks: [{ id: "job", state: "done", requestId: "start" }],
  pending: [],
};
const archive = (id) => historyAction(state, { action: "archive", id });
await archive("main");
await archive("main");
assert.deepEqual(state.archivedConversations, ["main"]);
await historyAction(state, { action: "restore", id: "main" });
assert.deepEqual(state.archivedConversations, []);
await assert.rejects(archive("current"), /当前对话/);
await assert.rejects(archive("missing"), /不存在/);
assert.equal(state.messages.length, 2);
console.log("PASS archive, restore, legacy main and invalid targets");

const task = state.tasks[0];
for (const phase of [
  "queued",
  "approval",
  "running",
  "review",
  "waiting_answer",
  "interrupted",
  "review_failed",
  "failed",
]) {
  task.state = "done";
  await archive("main");
  task.state = phase;
  assert(!reconcileArchives(state).has("main"), phase);
  await assert.rejects(archive("main"), /任务/);
}
task.ignored = true;
await archive("main");
state.pending = [{ key: "start", conversation: "main" }];
assert(!reconcileArchives(state).has("main"));
await assert.rejects(archive("main"), /处理中|任务/);
state.pending[0].cancelled = true;
task.state = "done";
await archive("main");
task.conversation = "current";
task.continuing = "follow";
assert(!reconcileArchives(state).has("main"));
delete task.continuing;
delete task.requestId;
state.messages[0].taskIds = ["job"];
task.returning = true;
await assert.rejects(archive("main"), /任务/);
delete task.returning;
await archive("main");
state.engineChat = "main";
state.question = { id: "pending-question" };
assert(!reconcileArchives(state).has("main"));
delete state.question;
await archive("main");
state.backgroundTurn = "background";
assert(!reconcileArchives(state).has("main"));
delete state.backgroundTurn;
await archive("main");
state.conversation = "main";
assert(!reconcileArchives(state).has("main"));
assert.deepEqual(state.archivedConversations, []);
console.log(
  "PASS active, pending, resumed, cross-linked and reopened conversations stay visible",
);

const folder = await mkdtemp(join(tmpdir(), "bunny-history-"));
try {
  const path = join(folder, "会话汇总.md");
  const attachmentA = "/a 资料/报告.md";
  const attachmentB = "/b 资料/报告.md";
  state.messages[0].files = [attachmentA, attachmentB, attachmentA];
  state.messages[0].space = "workflow";
  state.messages.push(
    ...Array.from({ length: 505 }, (_, i) => ({
      id: "line-" + i,
      role: "assistant",
      text: "消息正文 #" + i + "。",
      time: 100 + i,
    })),
  );
  state.messages.push(
    {
      id: "delivered",
      role: "delivery",
      time: 605,
      text: "简短摘要",
      task: "job",
      replyTo: "start",
    },
    {
      id: "other",
      role: "user",
      conversation: "excluded",
      text: "不应导出",
      time: 606,
    },
  );
  state.spaces = [{ id: "workflow", name: "工作简报" }];
  Object.assign(task, {
    title: "整理报告",
    space: "workflow",
    config: { command: "内部配置" },
    versions: [
      {
        id: "old",
        messageId: "delivered",
        result: "旧轮次完整交付",
        files: ["/old/summary.txt"],
      },
    ],
    result: "其他轮次结果",
  });
  await archive("current");
  const selection = {
    action: "export",
    ids: ["current", "main", "current"],
    path,
  };
  const before = structuredClone(state);
  await historyAction(state, selection);
  assert.deepEqual(state, before);
  const output = await readFile(path, "utf8");
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  assert.equal(output.match(/消息正文 #/g).length, 505);
  assert.equal(output.match(/当前对话/g).length, 1);
  for (const text of [
    "原始请求",
    "消息正文 #504。",
    "整理报告",
    "工作简报",
    "job",
    "workflow",
    "附件引用",
    "start",
    "delivered",
    "旧轮次完整交付",
    "/old/summary.txt",
    attachmentA,
    attachmentB,
  ]) {
    assert(output.includes(text), text);
  }
  assert.doesNotMatch(output, /不应导出|内部配置|其他轮次结果/);
  console.log(
    "PASS full transcript, archived selection, duplicate filenames, quotes, task versions and scope",
  );
  const save = (target, ids = ["main"]) =>
    historyAction(state, { action: "export", path: target, ids });
  await assert.rejects(save(path), /同名|已存在/);
  const link = join(folder, "链接.md");
  await symlink(path, link);
  await assert.rejects(save(link), /同名|已存在/);
  assert.equal(await readFile(path, "utf8"), output);
  const other = join(folder, "会话.md");
  await assert.rejects(save(other, ["main", "missing"]), /读取失败.*missing/);
  await assert.rejects(save(other, []), /选择/);
  await assert.rejects(
    save(relative(process.cwd(), join(folder, "相对路径.md"))),
    /Markdown/,
  );
  await assert.rejects(save(join(folder, "unexpected.command")), /Markdown/);
  await assert.rejects(save(join(folder, "missing", "会话.md")), /保存失败/);
  state.messages.push({
    id: "broken",
    role: "user",
    text: "无效日期",
    conversation: "broken",
    time: "invalid",
  });
  await assert.rejects(save(other, ["main", "broken"]), /读取失败.*broken/);
  assert.deepEqual((await readdir(folder)).sort(), [
    path.split("/").at(-1),
    "链接.md",
  ]);
  const results = await Promise.allSettled([save(other), save(other)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(
    results.find((r) => r.status === "rejected").reason.message,
    /同名|已存在/,
  );
  assert.equal(
    (await readFile(other, "utf8")).match(/消息正文 #/g).length,
    505,
  );
  console.log(
    "PASS failed selections, invalid paths, existing files, symlinks and concurrent exports",
  );
} finally {
  await rm(folder, { recursive: true, force: true });
}
