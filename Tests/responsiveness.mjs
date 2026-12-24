import assert from "node:assert/strict";
import { start, end, wait, snapshot as s, post } from "./harness.mjs";
try {
  await start({ offline: true });
  for (const text of ["你好", "正在做什么？", "你在干嘛", "到哪一步了"]) {
    const startTime = performance.now();
    await post("send", { text });
    assert.equal(s.thinking, false, text);
    assert.equal(s.messages.at(-1).role, "assistant");
    console.log(
      text,
      Math.round(performance.now() - startTime),
      "ms including test polling",
    );
  }
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: process.execPath,
      arguments: ["-e", "console.log('ok')"],
    },
  });
  await post("send", {
    text: "请实际读取当前项目下的 sample.txt，只回复六位数字。",
  });
  await wait(() => s.tasks.length > 0);
  assert.equal(s.tasks[0].state, "approval");
  await post("send", { text: "请讨论一下这个方法好吗，先别执行" });
  const id = s.planning?.id;
  assert.ok(id);
  await post("cancelPlan", { id });
  await wait(() => !s.thinking);
  assert.equal(s.tasks.length, 1);
  assert.equal(s.tasks[0].state, "approval");
  console.log("PASS targeted cancellation and direct dispatch");
} finally {
  await end();
}
const { partialReply } = await import("../Runtime/coordinator.mjs");
const raw = JSON.stringify({
  reply: '你好，"测试"\n\\完成。',
  jobs: [{ goal: "INTERNAL" }],
});
for (let i = 0; i < raw.length; i++)
  assert.ok(JSON.parse(raw).reply.startsWith(partialReply(raw.slice(0, i))));
assert.equal(partialReply(raw), JSON.parse(raw).reply);
assert.equal(partialReply('{"jobs":[{"reply":"secret"}]}'), "");
console.log("PASS partial reply never shows internal JSON");
