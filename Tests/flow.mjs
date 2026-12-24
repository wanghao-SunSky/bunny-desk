import assert from "node:assert/strict";
import { start, end, post, wait, snapshot as s, profile } from "./harness.mjs";
try {
  await start({ offline: true });
  assert.equal(s.tasks.length, 0);
  await post("send", { text: "进度怎么样了？" });
  assert.equal(s.tasks.length, 0);
  assert.equal(s.messages.at(-1).role, "user");
  await post("cancelPlan", { id: s.planning.id });
  await wait(() => !s.thinking);
  console.log("PASS fresh profile, progress never dispatches");
  const custom = {
    ...s.settings,
    agent: "custom",
    command: "/bin/cat",
    parallel: 1,
  };
  await post("settings", { value: custom });
  await post("send", { text: "/run 提取样本 A19" }, "ticket");
  await wait(() => !s.thinking);
  assert.equal(
    s.tasks.length,
    1,
    "task visible before direct dispatch finishes",
  );
  const id = s.tasks[0].id,
    ref = s.tasks[0].space;
  assert.equal(s.tasks[0].state, "approval");
  assert(
    s.tasks[0].native && s.engineRoot && s.tasks[0].nativeTurn,
    "direct dispatch did not go through the V2 root",
  );
  assert.equal(s.tasks[0].reportBack, false);
  await post("send", { text: "/run 提取样本 A19" }, "ticket");
  await post("send", { text: "你那如何了" });
  assert.equal(s.tasks.length, 1);
  await post("cancelPlan", { id: s.planning.id });
  await wait(() => !s.thinking);
  await post("approve", { id });
  await wait(() => s.tasks[0].state === "done");
  assert.match(s.tasks[0].result, /A19/);
  assert(s.messages.at(-1).text.includes("A19"));
  assert.equal(s.tasks[0].files.length, 1);
  await wait(() => s.tasks[0].completion === "completed" || s.coordinatorError);
  assert(!s.coordinatorError);
  await end();
  await start({ offline: true });
  assert.equal(s.tasks.length, 1);
  assert.equal(s.tasks[0].state, "done");
  console.log("PASS approval, request replay, result, recovery");
} finally {
  await end();
}
