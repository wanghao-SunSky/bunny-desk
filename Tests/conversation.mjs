import assert from "node:assert/strict";
import { start, end, post, wait, snapshot as s } from "./harness.mjs";
try {
  await start();
  await post("send", {
    text: "先不执行任务，跟我聊一下，做周报要包含哪三个部分？只给三个词。",
  });
  await wait(() => !s.thinking);
  console.log("discussion", s.messages.at(-1).text);
  assert.equal(s.tasks.length, 0);
  assert(!s.messages.at(-1).text.includes("未能派单"));
  const dispatchStart = Date.now();
  await post("send", {
    text: "请分成两个独立事项并行执行。第一件叫折扣核算，算 800 打七折的价格，只返回整数。第二件叫术语翻译，把数据库翻译成英文，只回复英文单词。",
  });
  await wait(() => !s.thinking);
  console.log(
    "tasks",
    s.tasks.map((t) => t.title),
  );
  assert.equal(s.tasks.length, 2);
  console.log(
    "dispatch",
    s.tasks.map((t) => Math.round((t.startedAt ?? t.time) - dispatchStart)),
    "ms",
    "visible calls",
    s.messages
      .filter((m) => m.source?.kind === "model")
      .map((m) => m.source.rounds),
  );
  await post("send", { text: "目前进度怎么样了？" });
  await wait(() => !s.thinking);
  console.log("status", s.messages.at(-1).text);
  assert.equal(s.tasks.length, 2);
  await wait(() => s.tasks.every((t) => ["done", "failed"].includes(t.state)));
  console.log(
    "results",
    s.tasks.map((t) => t.result.slice(0, 150)),
  );
  assert(s.tasks.every((t) => t.state === "done"));
  assert(s.tasks.some((t) => t.result.includes("560")));
  assert(s.tasks.some((t) => /database/i.test(t.result)));
  await wait(
    () =>
      s.coordinatorError ||
      (!s.backgroundTurn && s.tasks.every((t) => !t.returning)),
  );
  assert(!s.coordinatorError, s.coordinatorError);
  assert(
    s.tasks.every(
      (t) => t.versions?.length === undefined || t.versions.length === 0,
    ),
  );
  console.log(
    "V2 terminal reports",
    s.tasks.map((t) => [t.nativeState, t.completion]),
    "dialogue model calls",
    s.messages
      .filter((m) => m.source?.kind === "model")
      .map((m) => m.source.rounds),
  );
  console.log("PASS discussion, two independent jobs, status, two reports");
} finally {
  await end();
}
