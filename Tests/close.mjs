import assert from "node:assert/strict";
import { start, end, post, wait, profile, snapshot as s } from "./harness.mjs";
import { existsSync } from "node:fs";
import { join } from "node:path";
try {
  await start({ offline: true });
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: process.execPath,
      arguments: [
        "-e",
        "require('fs').writeFileSync('ran','1');process.exit(1)",
      ],
      directory: profile,
    },
  });
  async function request(text) {
    const count = s.tasks.length;
    await post("send", { text: "/run " + text });
    await wait(() => s.tasks.length > count);
    const t = s.tasks.at(-1);
    assert.equal(t.state, "approval");
    return { id: t.id, ticket: t.nativeTurn };
  }
  const first = await request("取消这项");
  await assert.rejects(
    post("closeTask", { ...first, value: "completed" }),
    /任务/,
  );
  await assert.rejects(
    post("closeTask", { ...first, ticket: "stale", value: "cancelled" }),
    /任务/,
  );
  await post("closeTask", { ...first, value: "cancelled" });
  assert.equal(s.tasks[0].completion, "cancelled");
  assert.equal(s.tasks[0].state, "cancelled");
  assert(!existsSync(join(profile, "ran")));
  await assert.rejects(post("follow", { id: first.id, text: "不再执行" }));
  const second = await request("由用户收尾");
  await post("approve", { id: second.id });
  await wait(() => s.tasks[1].nativeState === "failed");
  await post("closeTask", { ...second, value: "completed" });
  assert.equal(s.tasks[1].completion, "completed");
  assert.equal(s.tasks[1].state, "closed");
  assert(!s.messages.some((m) => m.role === "delivery"));
  await end();
  await start({ offline: true });
  assert.deepEqual(
    s.tasks.map((t) => t.state),
    ["cancelled", "closed"],
  );
  console.log(
    "PASS cancel pending V2 assignment, user close after failure, no invented output, stale clicks and restart",
  );
} finally {
  await end();
}
