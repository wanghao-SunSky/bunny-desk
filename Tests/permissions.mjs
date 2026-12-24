// The user's active conversation must never grant access to another chat.
import assert from "node:assert/strict";
import { start, wait, post, end, snapshot as s } from "./harness.mjs";
const choose = (permission, conversation = s.conversation) =>
  post("settings", { conversation, value: { ...s.settings, permission } });
const send = async (text) => {
  await post("send", { text: "/run " + text });
  await wait(() => !s.thinking);
  return s.tasks.at(-1);
};
try {
  await start({ offline: true });
  const a = s.conversation;
  await choose("default");
  const first = await send("在第一个对话里核对数字");
  assert.equal(first.state, "approval");
  await post("newChat");
  const b = s.conversation;
  assert.equal(
    s.settings.permission,
    "follow",
    "permission leaked across conversations",
  );
  assert.equal(s.settings.writable, false);
  await assert.rejects(choose("bypassPermissions", a), /对话/);
  assert.equal(s.settings.permission, "follow");
  await post("settings", {
    value: {
      ...s.settings,
      writable: true,
      model: "configured-worker",
      permission: "auto",
    },
  });
  const second = await send("请整理一份结果，保存成 second.md");
  assert.equal(second.state, "approval");
  assert.deepEqual(second.execution, {
    custom: false,
    permission: "auto",
    defaultWritable: true,
    requestedModel: "configured-worker",
    writable: true,
    tools: [],
    approvalRequired: true,
  });
  assert.equal(first.execution.permission, "default");
  assert.equal(first.execution.writable, false);
  assert.equal(s.tasks[0].execution.defaultWritable, false);
  assert(!("config" in first));
  await post("reject", { id: second.id });
  await post("switchChat", { id: a });
  assert.equal(s.settings.permission, "default");
  assert.equal(s.settings.writable, true);
  await post("reject", { id: first.id });
  const consent = await send("核对新对话的数字");
  assert.equal(consent.state, "approval");
  assert.equal(consent.execution.defaultWritable, true);
  assert.equal(
    consent.execution.writable,
    false,
    "explicit consent must not request unnecessary writes",
  );
  await post("reject", { id: consent.id });
  const writing = await send("保存核对结果为 figures.md");
  assert.equal(writing.state, "approval");
  assert.equal(writing.execution.writable, true);
  await post("reject", { id: writing.id });
  await choose("follow");
  const globalDefault = await send("读取数字");
  assert.equal(globalDefault.state, "approval");
  assert.equal(globalDefault.execution.writable, true);
  await post("reject", { id: globalDefault.id });
  await choose("default");
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/bin/cat",
      arguments: [
        "--sandbox",
        "--print",
        "--model=private-marker",
        "--unknown-private-marker",
        "{prompt}",
      ],
    },
  });
  const described = await send("核对外部程序参数");
  assert.equal(described.state, "approval");
  assert.deepEqual(described.execution.optionNames, [
    "--sandbox",
    "--print",
    "--model",
  ]);
  assert.equal(described.execution.argumentCount, 5);
  assert.equal(described.execution.promptArgument, true);
  assert(!JSON.stringify(described).includes("private-marker"));
  await post("reject", { id: described.id });
  await choose("bypassPermissions");
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/bin/cat",
      arguments: [],
    },
  });
  const external = await send("验收一次外部任务");
  assert.equal(external.state, "approval");
  assert.equal(external.execution.custom, true);
  assert.equal(external.execution.command, "/bin/cat");
  assert.equal(external.execution.argumentCount, 0);
  assert.equal(external.execution.promptArgument, false);
  assert(!external.execution.requestedModel);
  await post("approve", { id: external.id });
  await wait(() => s.tasks.at(-1)?.state === "done");
  assert(s.tasks.at(-1).execution.approvedAt > 0);
  await end();
  await start({ offline: true });
  assert.equal(s.settings.permission, "bypassPermissions");
  await post("switchChat", { id: b });
  assert.equal(s.settings.permission, "auto");
  assert.equal(s.tasks[0].execution.permission, "default");
  await post("newChat");
  assert.equal(s.settings.permission, "follow");
  assert.equal(s.settings.writable, true);
  console.log(
    "PASS scoped and persistent permissions, global defaults, stale save rejection, actual task configuration and approval receipts",
  );
} finally {
  await end();
}
