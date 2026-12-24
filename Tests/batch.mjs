import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { start, end, post, wait, profile, snapshot as s } from "./harness.mjs";
const config = join(profile, "next");
const options = {
  offline: true,
  executable: resolve("Tests/synthetic-model.mjs"),
  extra: { DESK_TEST_MODEL_QUEUE: config },
};
const submit = async (steps, space) => {
  const planned = [
    { result: { reply: "准备", end_turn: false } },
    ...steps.map(([name, args, reply = ""]) => ({
      result: { name, arguments: JSON.stringify(args), reply },
    })),
  ];
  writeFileSync(config, JSON.stringify(planned));
  await post("send", { text: "同步推进多项独立工作。", space });
  await wait(() => !s.thinking);
};
const finish = ["send_to_user", { end_turn: true }, "提交完毕"];
const make = (space, title) => ({
  space,
  title,
  content: title,
  user_words: title,
  done_when: ["独立结果"],
});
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
  await submit([
    [
      "bunny_task_space_create",
      ["甲", "乙", "丙"].map((name) => ({ name, goal: "测试" + name })),
    ],
    finish,
  ]);
  assert.equal(s.spaces.length, 3, s.messages.at(-1).text);
  const dirs = s.spaces.map((x) => x.nativeId);
  assert.equal(new Set(dirs).size, 3);
  const steps = dirs.map((space, i) => make(space, "工作" + i));
  const original = s.messages.length;
  await submit([["assignment_create", steps], finish]);
  assert.equal(s.messages.at(-1).text, "提交完毕");
  await wait(() => s.tasks.length >= 3 || s.coordinatorError);
  assert.equal(s.tasks.length, 3);
  assert.equal(new Set(s.tasks.map((t) => t.space)).size, 3);
  assert.equal(new Set(s.tasks.map((t) => t.nativeTurn)).size, 3);
  assert(
    s.tasks.every(
      (t) => t.state === "approval" && t.requestId === s.messages[original].id,
    ),
  );
  assert.equal(s.messages[original].taskIds.length, 3);
  const records = readFileSync(config + ".log", "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse);
  assert.equal(records.length, 6);
  console.log(
    "PASS three worklines and three assignments via two genuine upstream tool batches",
  );
  await submit(
    [["assignment_create", steps.slice(0, 2)], finish],
    s.spaces[0].id,
  );
  assert.equal(s.messages.at(-1).role, "system");
  assert.equal(s.tasks.length, 3);
  await submit([
    [
      "assignment_create",
      [
        make(dirs[0], "安全"),
        { ...make(dirs[1], "错误"), project: "/invalid" },
      ],
    ],
    finish,
  ]);
  assert.equal(s.messages.at(-1).role, "system");
  assert.equal(s.tasks.length, 3);
  for (const [name, args] of [
    ["assignment_create", []],
    ["cron_delete", [{}, {}]],
    ["assignment_create", [{}, 42]],
    ["send_to_user", [{}, {}]],
  ]) {
    await submit([[name, args]]);
    assert.equal(s.messages.at(-1).role, "system");
    assert.equal(s.tasks.length, 3);
  }
  for (const t of s.tasks) await post("reject", { id: t.id });
  console.log(
    "PASS invalid batch, unapproved directory and scope rejected before first dispatch",
  );
} finally {
  await end();
}
