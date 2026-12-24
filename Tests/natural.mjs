import assert from "node:assert/strict";
import { start, end, wait, snapshot as s, post } from "./harness.mjs";

// The external process cannot answer. A conversation shortcut would resolve
// immediately or mutate tasks even though the coordinator never replied.
const samples = [
  "你好啊",
  "hello!",
  "在吗",
  "你在干嘛",
  "正在做什么？",
  "到哪一步了",
  "目前进度怎么样了？",
  "停下",
  "全部停止",
  "取消任务",
  "请实际读取当前项目下的 sample.txt，只回复六位数字。",
  "记住：一个随机偏好",
  "查看记忆",
  "删除记忆 m-01",
  "hi there",
  "解释一下‘停下’的意思。",
];
try {
  await start({ offline: true });
  await post("settings", {
    value: { ...s.settings, agent: "custom", command: "/bin/cat" },
  });
  await post("send", { text: "/run 待批准的工作" });
  await wait(() => s.tasks.length === 1);
  for (const text of samples) {
    const n = s.messages.length;
    await post("send", { text });
    assert(s.thinking && s.planning?.id, "bypassed the coordinator: " + text);
    assert.equal(s.messages.length, n + 1);
    assert.equal(s.messages.at(-1).role, "user");
    assert.equal(s.tasks.length, 1);
    assert.equal(s.tasks[0].state, "approval");
    await post("cancelPlan", { id: s.planning.id });
    await wait(() => !s.thinking);
  }
  console.log(
    "PASS",
    samples.length,
    "messages wait for the coordinator, no local answers or side effects",
  );
} finally {
  await end();
}
