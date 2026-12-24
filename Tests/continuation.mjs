import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { writeFileSync, readFileSync } from "node:fs";
import { start, end, wait, post, profile, snapshot as s } from "./harness.mjs";
const file = join(profile, "queue.json");
const queue = (...steps) => writeFileSync(file, JSON.stringify(steps));
const options = {
  offline: true,
  executable: resolve("Tests/synthetic-model.mjs"),
  extra: { DESK_TEST_MODEL_QUEUE: file },
};
const tool = (name, args, reply = "") => ({
  result: { reply, name, arguments: JSON.stringify(args) },
});
const answer = (reply) => tool("send_to_user", { end_turn: true }, reply);
const task = (id) => s.tasks.find((t) => t.id === id);
async function complete(id, suffix) {
  const done = "已验收 " + suffix;
  queue(
    tool("assignment_summary", { items: [{ session_id: id, summary: done }] }),
    answer(done),
  );
  await post("approve", { id });
  await wait(
    () =>
      s.coordinatorError ||
      (s.messages.some((m) => m.text === done) && !s.backgroundTurn),
  );
  assert(!s.coordinatorError, s.coordinatorError);
  assert.equal(task(id).state, "done");
  assert.equal(task(id).completion, "completed");
}
async function create(label) {
  queue(
    { contains: label, result: { reply: "准备", end_turn: false } },
    tool("assignment_create", {
      title: label,
      content: label,
      user_words: label,
      done_when: ["返回结果"],
    }),
    answer("交给执行器"),
  );
  await post("send", { text: label, space: "work" });
  await wait(() => !s.thinking);
  await wait(
    () =>
      s.tasks.some((t) => t.state === "approval") ||
      s.coordinatorError ||
      s.messages.at(-1).role === "system",
  );
  const job = s.tasks.at(-1);
  assert.equal(job.state, "approval");
  assert.equal(job.native, true);
  await complete(job.id, label);
  return task(job.id);
}
try {
  await start(options);
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/bin/cat",
      arguments: [],
    },
  });
  await post("space", {
    value: {
      id: "work",
      goal: "test",
      name: "同一事项",
      files: [],
      project: profile,
    },
  });
  const a = "A" + randomUUID(),
    b = "B" + randomUUID(),
    v = "v2" + randomUUID(),
    key = randomUUID();
  const first = await create(a);
  const other = await create(b);
  const attachment = join(profile, "补充.txt");
  writeFileSync(attachment, v);
  await post("settings", { value: { ...s.settings, permission: "default" } });
  await post("follow", { id: first.id, text: v, files: [attachment] }, key);
  await wait(
    () =>
      task(first.id).state === "approval" ||
      s.coordinatorError ||
      s.messages.at(-1).role === "system",
  );
  const reopened = task(first.id);
  assert.equal(
    reopened.state,
    "approval",
    s.coordinatorError || s.messages.at(-1).text,
  );
  assert.notEqual(
    reopened.nativeTurn,
    first.nativeTurn,
    "the original V2 session was bypassed",
  );
  assert.equal(reopened.requestId, key);
  assert.equal(reopened.versions[0].id, first.turn);
  assert(first.execution.approvedAt > 0);
  assert.deepEqual(reopened.versions[0].execution, first.execution);
  assert.equal(reopened.versions[0].agent, first.agent);
  assert.equal(reopened.versions[0].cwd, first.cwd);
  assert.equal(reopened.versions[0].startedAt, first.startedAt);
  assert.deepEqual(reopened.versions[0].activity, first.activity);
  assert.equal(reopened.execution.permission, "default");
  assert.equal(reopened.execution.approvedAt, undefined);
  assert.equal(reopened.activity.length, 1);
  assert.equal(
    readFileSync(reopened.versions[0].receipt, "utf8"),
    first.result,
  );
  assert(reopened.instruction.includes(attachment));
  assert(reopened.instruction.includes(a) && reopened.instruction.includes(v));
  assert(!reopened.instruction.includes(b));
  await complete(first.id, v);
  assert.notEqual(task(first.id).receipt, first.receipt);
  assert.equal(readFileSync(first.receipt, "utf8"), first.result);
  assert.equal(task(other.id).receipt, other.receipt);
  assert.equal(s.tasks.length, 2);
  await end();
  await start(options);
  assert.equal(task(first.id).versions.length, 1);
  assert.deepEqual(task(first.id).versions[0].execution, first.execution);
  assert(task(first.id).execution.approvedAt > first.execution.approvedAt);
  assert(task(first.id).result.includes(v));
  console.log(
    "PASS V2 same-space A, B, reopen A with attachment and isolated versions, summary and restart",
  );
} finally {
  await end();
}
