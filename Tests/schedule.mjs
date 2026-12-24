import assert from "node:assert/strict";
import { start, end, post, snapshot as s } from "./harness.mjs";
try {
  await start({ offline: true });
  const schedule = (value) => post("schedule", { value });
  await schedule({ action: "list" });
  assert.deepEqual(s.schedule, []);
  await schedule({
    action: "create",
    name: "离线核对",
    enabled: false,
    schedule: {
      kind: "recurring",
      expression: "15 9 * * 1-5",
      timezone: "Asia/Shanghai",
    },
    prompt: "测试",
  });
  const cronId = s.schedule[0].cronId;
  assert(cronId && !s.schedule[0].enabled);
  await end();
  await start({ offline: true });
  await schedule({ action: "list" });
  assert.equal(s.schedule[0].cronId, cronId);
  await schedule({
    action: "update",
    cronId,
    name: "修改",
    schedule: { kind: "once", runAtMs: Date.now() + 600_000 },
    enabled: false,
  });
  assert.equal(s.schedule[0].name, "修改");
  assert.equal(s.schedule[0].schedule.kind, "once");
  await schedule({ action: "delete", cronId });
  assert.deepEqual(s.schedule, []);
  await post("memory", {
    id: "",
    value: { action: "add", type: "倾向", content: "首行用一句话" },
  });
  assert.equal(s.memory[0].content, "首行用一句话");
  await post("memory", {
    id: "",
    value: { action: "forget", entry_id: s.memory[0].id },
  });
  assert.equal(s.memory.length, 0);
  console.log(
    "PASS official disabled schedules CRUD, restart and memory controls",
  );
} finally {
  await end();
}
