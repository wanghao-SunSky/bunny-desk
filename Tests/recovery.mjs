import { join, resolve } from "node:path";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { start, end, wait, post, profile, snapshot as s } from "./harness.mjs";
import { DatabaseSync } from "node:sqlite";
const file = join(profile, "queue.json");
const options = {
  offline: true,
  executable: resolve("Tests/synthetic-model.mjs"),
  extra: { DESK_TEST_MODEL_QUEUE: file },
};
const queue = (...steps) => writeFileSync(file, JSON.stringify(steps));
const tool = (name, args, reply = "") => ({
  result: { reply, name, arguments: JSON.stringify(args) },
});
const answer = (reply) => tool("send_to_user", { end_turn: true }, reply);
try {
  await start(options);
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/usr/bin/false",
      arguments: [],
    },
  });
  await post("space", {
    value: {
      id: "work",
      goal: "test",
      name: "验证重试",
      files: [],
      project: profile,
    },
  });
  const text = "为我核对上述内容";
  queue(
    { contains: text, result: { reply: "开始", end_turn: false } },
    tool("assignment_create", {
      title: "测试",
      content: "执行受控测试",
      user_words: text,
      done_when: ["返回结果"],
    }),
    answer("已提交"),
  );
  await post("send", { text, space: "work" });
  await wait(() => !s.thinking);
  await wait(() => s.tasks.length > 0 || s.coordinatorError);
  let task = s.tasks[0];
  queue(answer("上一次失败了"), answer("回报"));
  await post("approve", { id: task.id });
  await wait(() => ["done", "failed"].includes(s.tasks[0].state));
  await wait(() => s.tasks[0].nativeState === "failed" && !s.backgroundTurn);
  assert.equal(s.tasks[0].state, "failed");
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/bin/echo",
      arguments: ["new-result-887"],
    },
  });
  queue(
    tool("assignment_summary", {
      items: [{ session_id: task.id, summary: "完成" }],
    }),
    answer("已汇报"),
  );
  await post("retry", { id: task.id });
  await post("approve", { id: task.id });
  await wait(() => ["done", "failed"].includes(s.tasks[0].state));
  await wait(
    () =>
      s.tasks[0].nativeState === "completed" &&
      s.tasks[0].completion === "completed",
  );
  assert.equal(s.tasks[0].state, "done");
  assert.notEqual(s.tasks[0].nativeTurn, task.nativeTurn);
  await end();
  await start(options);
  assert.equal(s.tasks[0].result, "new-result-887");
  assert.equal(s.tasks[0].id, task.id);
  const db = new DatabaseSync(
    join(profile, "bunny-v2/v2/sqlite/runtime-state.sqlite"),
    { readOnly: true },
  );
  const row = db
    .prepare(
      "select session_id,status,(select count(*) from local_runtime_message_rows where session_id=? and data_json like ?) as resultRows from local_runtime_sessions where session_id=?",
    )
    .get(task.id, "%new-result-887%", task.id);
  db.close();
  assert.equal(row.status, "idle");
  assert.equal(row.resultRows, 1);
  console.log("PASS V2 database and UI agree on retry result after restart");
} finally {
  await end();
}
