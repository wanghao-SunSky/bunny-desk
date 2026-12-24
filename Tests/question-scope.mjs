import { start, post, snapshot as s, profile, end, wait } from "./harness.mjs";
import { join, resolve } from "node:path";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const file = join(profile, "queue");
const options = {
  offline: true,
  executable: resolve("Tests/synthetic-model.mjs"),
  extra: { DESK_TEST_MODEL_QUEUE: file },
};
const set = (...rows) => writeFileSync(file, JSON.stringify(rows));
const step = (name, args, reply = "") => ({
  result: { name, arguments: JSON.stringify(args), reply },
});
const done = (t) => step("send_to_user", { end_turn: true }, t);
const spec = {
  cron_name: "停用的周报规则",
  prompt: "样本",
  enabled: false,
  schedule: "30 8 * * 1",
  timezone: "Asia/Shanghai",
};
try {
  await start(options);
  for (const id of ["A", "B"])
    await post("space", {
      value: { id, name: "事项 " + id, goal: "", files: [], project: profile },
    });
  set(
    { result: { reply: "询问", end_turn: false } },
    step("ask_user", {
      steps: [
        {
          question: "A-timing 选择日期？",
          options: [{ label: "A-周一" }, { label: "A-周二" }],
        },
      ],
    }),
  );
  await post("send", {
    text: "A-timing 先询问日期，再建立停用的周报",
    space: "A",
  });
  await wait(() => (s.question && !s.thinking) || s.coordinatorError);
  const q = s.question;
  assert(q, s.coordinatorError);
  const answer = {
    id: q.id,
    value: {
      schemaVersion: q.schemaVersion,
      answers: [
        {
          stepId: q.steps[0].id,
          selectedOptionIds: [q.steps[0].options[0].id],
        },
      ],
    },
  };
  const chat = s.conversation;
  await post("newChat");
  assert(!s.question);
  assert.equal(s.questionConversation, chat);
  await assert.rejects(post("answer", answer), /原对话/);
  set({ result: { reply: "B-hello", end_turn: true }, excludes: "A-timing" });
  await post("send", { text: "B-hello", space: "B" });
  await wait(() => !s.thinking);
  assert.equal(s.messages.at(-1).text, "B-hello");
  await end();
  await start(options);
  assert(!s.question);
  await post("switchChat", { id: chat });
  assert.equal(s.question?.id, q.id);
  assert.equal(s.question?.space, "A");
  set(
    { ...step("cron_create", spec), excludes: "B-hello", contains: "A-周一" },
    { ...done("A-answered"), excludes: "B-hello", contains: "A-timing" },
  );
  await post("answer", answer);
  await wait(() => s.routineApproval || s.coordinatorError);
  assert.equal(s.routineApproval?.name, spec.cron_name, s.coordinatorError);
  await post("routineReply", { id: s.routineApproval.id, value: false });
  await wait(
    () => s.messages.at(-1)?.text === "A-answered" || s.coordinatorError,
  );
  assert(!s.coordinatorError, s.coordinatorError);
  assert.equal(s.messages.at(-1).space, "A");
  assert.equal(s.messages.at(-1).conversation, chat);
  assert(!s.question);
  await post("schedule", { value: { action: "list" } });
  assert.equal(s.schedule.length, 0);
  console.log(
    "PASS question retains its conversation, space, answer and scheduling tools across a second chat and restart",
  );
} finally {
  await end();
}
