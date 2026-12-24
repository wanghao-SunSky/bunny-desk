import assert from "node:assert/strict";
import { resolve, join } from "node:path";
import { writeFileSync } from "node:fs";
import {
  start,
  end,
  wait,
  post,
  batch,
  snapshot as s,
  profile,
} from "./harness.mjs";
const file = join(profile, "queue");
const options = {
  offline: true,
  executable: resolve("Tests/synthetic-model.mjs"),
  extra: { DESK_TEST_MODEL_QUEUE: file },
};
const begin = { result: { reply: "我来查看设置", end_turn: false } };
const step = (name, args, reply = "") => ({
  result: { name, arguments: JSON.stringify(args), reply },
});
const done = (reply) => step("send_to_user", { end_turn: true }, reply);
const send = async (text, ...steps) => {
  writeFileSync(file, JSON.stringify([begin, ...steps]));
  await post("send", { text, space: "work" });
  await wait(() => s.routineApproval || !s.thinking);
};
try {
  await start(options);
  await post("space", {
    value: { id: "work", name: "工作", goal: "", project: profile, files: [] },
  });
  const definition = {
    cron_name: "Bunny · 周报",
    prompt: "汇总工作",
    enabled: false,
    schedule: "30 8 * * 1",
    timezone: "Asia/Shanghai",
  };
  await send(
    "建立暂停的周报规则",
    step("cron_create", definition),
    done("已取消变更"),
  );
  assert.equal(s.routineApproval?.name, definition.cron_name);
  assert.equal(s.routineApproval.enabled, false);
  const ticket = s.routineApproval.id;
  await assert.rejects(
    post("routineReply", { id: "stale", value: true }),
    /失效/,
  );
  await post("routineReply", { id: ticket, value: false });
  await wait(() => !s.thinking);
  await post("schedule", { value: { action: "list" } });
  assert.equal(s.schedule.length, 0);
  await send(
    "保存停用的周报规则",
    step("cron_create", definition),
    done("已保存停用规则"),
  );
  await post("routineReply", { id: s.routineApproval.id, value: true });
  await wait(() => !s.thinking);
  assert.equal(s.schedule.length, 1);
  const id = s.schedule[0].cronId;
  assert(!s.schedule[0].enabled);
  assert.equal(s.schedule[0].space, "work");
  await send("查看周报规则", step("cron_read", {}), {
    ...done("已停用"),
    contains: id,
  });
  assert.equal(s.messages.at(-1).text, "已停用");
  await send(
    "修改停用的规则",
    step("cron_update", {
      cron_id: id,
      cron_name: "Bunny · 修改",
      enabled: false,
    }),
    done("修改好了"),
  );
  await post("routineReply", { id: s.routineApproval.id, value: true });
  await wait(() => !s.thinking);
  assert.equal(s.schedule[0].name, "Bunny · 修改");
  assert(!s.schedule[0].enabled);
  await send(
    "删除上面的周报",
    step("cron_delete", { cron_id: id }),
    done("已删除"),
  );
  await post("routineReply", { id: s.routineApproval.id, value: true });
  await wait(() => !s.thinking);
  assert.equal(s.schedule.length, 0);
  await send("再次确认", step("self_reminder", { after: 600, prompt: "检查" }));
  assert.equal(s.routineApproval?.action, "create");
  await post("cancelPlan", { id: s.planning.id });
  await wait(() => !s.routineApproval && !s.thinking);
  assert.equal(s.schedule.length, 0);
  await send("停用规则", step("cron_create", definition), done("测试"));
  const [cancel, next, stale] = await batch(
    { kind: "cancelPlan", id: s.planning.id },
    { kind: "newChat" },
    { kind: "routineReply", id: s.routineApproval.id, value: true },
  );
  assert(!cancel.snapshot.routineApproval && !next.snapshot.routineApproval);
  assert.match(stale.error, /失效/);
  await end();
  await start(options);
  await post("schedule", { value: { action: "list" } });
  assert.equal(s.schedule.length, 0);
  console.log("PASS simultaneous stop, new chat, late approval and restart");
  console.log(
    "PASS coordinator to V2 scheduling, explicit approval, decline, stale ticket, scope, paused CRUD and cancel",
  );
} finally {
  await end();
}
