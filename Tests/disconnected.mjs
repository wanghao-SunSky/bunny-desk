import assert from "node:assert/strict";
import { start, end, wait, post, snapshot as s } from "./harness.mjs";
try {
  await start({ offline: true, executable: "/usr/bin/false" });
  for (const text of [
    "你好啊",
    "在吗？",
    "进度怎么样？",
    "停止",
    "记住：今天的随机设置",
    "读取 sample.txt",
  ]) {
    const n = s.messages.length;
    await post("send", { text });
    await wait(() => !s.thinking);
    const added = s.messages.slice(n);
    assert.equal(added[0].role, "user");
    assert.equal(added[0].deliveryState, "failed");
    assert.equal(added[0].connectionFailed, true);
    assert(added[0].deliveryError.includes("Codex"));
    assert.equal(added.at(-1).role, "system");
    assert.equal(added.at(-1).connectionIssueFor, added[0].id);
    assert(added.every((m) => !m.source && m.role !== "assistant"));
    assert.equal(s.tasks.length, 0);
  }
  console.log(
    "PASS unavailable real transport returns errors only, no local replies",
  );
} finally {
  await end();
}
