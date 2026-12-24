import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { writeFileSync, readFileSync } from "node:fs";
import { start, end, wait, post, profile, snapshot as s } from "./harness.mjs";
const file = join(profile, "queue.json");
const queue = (steps) => writeFileSync(file, JSON.stringify(steps));
const options = {
  offline: true,
  executable: resolve("Tests/synthetic-model.mjs"),
  extra: { DESK_TEST_MODEL_QUEUE: file },
};
const samples = [
  "你好啊",
  "你好啊",
  "在吗！",
  "你在干嘛",
  "进度怎么样了？",
  "停止",
  "读取 sample.txt",
  "查看记忆",
];
const answers = samples.map(() => randomUUID());
const reply = (reply, end_turn = true) => ({ reply, end_turn });
const tool = (name, args, reply = "") => ({
  result: { reply, name, arguments: JSON.stringify(args) },
});
try {
  queue(
    samples.map((contains, i) => ({
      contains,
      result: reply(answers[i]),
      delay: 95,
    })),
  );
  await start(options);
  for (const [i, text] of samples.entries()) {
    await post("send", { text });
    assert(s.thinking);
    await wait(() => !s.thinking);
    const a = s.messages.at(-1);
    assert.equal(a.text, answers[i]);
    const actualReceipt = JSON.parse(
      readFileSync(file + ".log", "utf8")
        .trim()
        .split("\n")
        .at(-1),
    );
    assert.equal(a.source.providerTurn, actualReceipt.id);
    assert.equal(a.source.kind, "model");
    assert(a.source.turn && a.source.rounds === 1);
    assert.equal(s.tasks.length, 0);
  }
  assert.equal(s.messages.length, samples.length * 2);
  assert.equal(
    readFileSync(file + ".log", "utf8")
      .trim()
      .split("\n").length,
    samples.length,
  );
  console.log(
    "PASS eight unique model receipts including identical greetings, no local shortcuts",
  );
  assert.equal(s.unread.length, samples.length);
  const starred = s.messages.at(-1).id;
  await post("reaction", { id: starred, value: "👍" });
  assert.equal(s.messages.at(-1).reaction, "👍");
  await post("reaction", { id: starred, value: "🎉" });
  assert.equal(s.messages.at(-1).reaction, "🎉");
  await post("markRead", { value: { ids: [starred] } });
  assert.equal(s.unread.length, samples.length - 1);
  await end();
  await start(options);
  assert.equal(s.messages.at(-1).reaction, "🎉");
  assert.equal(s.unread.length, samples.length - 1);
  await post("reaction", { id: starred, value: "" });
  await post("markRead", { value: { all: true } });
  assert.equal(s.unread.length, 0);
  assert.equal(s.messages.at(-1).reaction, undefined);
  console.log(
    "PASS upstream emoji, replacement, removal, read state and restart",
  );
  const nonce = randomUUID();
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: process.execPath,
      arguments: ["-e", "console.log(" + JSON.stringify(nonce) + ")"],
    },
  });
  await post("space", {
    value: {
      id: "work",
      goal: "test",
      name: "test-project",
      files: [],
      project: profile,
    },
  });
  const text = "处理合成报告";
  queue([
    { contains: text, result: reply("确认收到", false) },
    tool("assignment_create", {
      title: "测试派发",
      content: "执行受控测试",
      user_words: text,
      done_when: ["返回本轮结果"],
    }),
    tool("send_to_user", { end_turn: true }, "已提交"),
  ]);
  await post("send", { text, space: "work" });
  await wait(() => !s.thinking);
  if (s.messages.at(-1).role === "system") throw Error(s.messages.at(-1).text);
  await wait(() => s.tasks.length > 0 || s.coordinatorError);
  assert(!s.coordinatorError, s.coordinatorError);
  const job = s.tasks.at(-1);
  assert.equal(job.state, "approval");
  assert.equal(job.space, "work");
  assert.equal(job.native, true);
  assert(s.messages.find((m) => m.text === text).taskIds.includes(job.id));
  queue([
    {
      ...tool("assignment_summary", {
        items: [{ session_id: job.id, summary: "done" }],
      }),
      contains: nonce,
    },
    tool("send_to_user", { end_turn: true }, "汇报完成"),
  ]);
  await post("approve", { id: job.id });
  await wait(
    () => s.tasks[0].state === "done" || s.tasks[0].state === "failed",
  );
  assert.equal(s.tasks[0].result, nonce);
  await wait(
    () => s.messages.some((m) => m.text === "汇报完成") || s.coordinatorError,
  );
  assert(!s.coordinatorError, s.coordinatorError);
  assert.equal(s.tasks[0].completion, "completed");
  assert.equal(s.messages.filter((m) => m.text === "汇报完成").length, 1);
  assert.equal(s.messages.filter((m) => m.text === nonce).length, 1);
  console.log(
    "PASS V2 assignment, approval, external result, automated summary and close",
  );
  const root = s.engineRoot;
  await end();
  await start(options);
  queue([
    { contains: "汇报完成", result: reply("继续", false) },
    tool("ask_user", {
      steps: [
        {
          question: "选择？",
          options: [{ label: "选项一" }, { label: "选项二" }],
        },
      ],
    }),
  ]);
  await post("send", { text: "询问我下一步" });
  await wait(() => s.question || s.coordinatorError);
  assert(s.question, s.coordinatorError);
  const q = s.question;
  queue([tool("send_to_user", { end_turn: true }, "继续处理")]);
  await post("answer", {
    id: q.id,
    value: {
      schemaVersion: q.schemaVersion,
      answers: [
        {
          stepId: q.steps[0].id,
          selectedOptionIds: [q.steps[0].options[1].id],
        },
      ],
    },
  });
  await wait(
    () => s.messages.some((m) => m.text === "继续处理") || s.coordinatorError,
  );
  assert(!s.coordinatorError, s.coordinatorError);
  assert(s.messages.some((m) => m.text === "继续处理"));
  assert(!s.question);
  assert.equal(s.engineRoot, root);
  assert.equal(s.tasks.length, 1);
  assert.equal(s.tasks[0].result, nonce);
  console.log(
    "PASS same root on restart, official question, answer and resume",
  );
} finally {
  await end();
}
