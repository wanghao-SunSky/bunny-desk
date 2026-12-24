import assert from "node:assert/strict";
import { start, end, post, wait, snapshot as s, profile } from "./harness.mjs";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
const last = () => s.tasks.at(-1);
const script = join(profile, "agent.js");
writeFileSync(
  script,
  `const fs=require('node:fs');fs.appendFileSync('events',process.argv[2]+'\\n'); setTimeout(()=>console.log('DONE:'+process.argv[2]),520)`,
);
try {
  await start({ offline: true });
  const settings = {
    ...s.settings,
    agent: "custom",
    command: process.execPath,
    arguments: [script, "{prompt}"],
    parallel: 1,
    directory: profile,
  };
  await post("settings", { value: settings });
  const create = async (text) => {
    const count = s.tasks.length;
    await post("send", { text: "/run " + text });
    await wait(() => s.tasks.length > count);
    return last().id;
  };
  const a = await create("不允许执行");
  await post("reject", { id: a });
  assert(!existsSync(join(profile, "events")));
  assert.equal(last().state, "stopped");
  const b = await create("测试停止");
  const ticket = last().approvalTicket;
  await post("approve", { id: b });
  await wait(() => last().state === "running");
  await post("stop", { id: b });
  await new Promise((r) => setTimeout(r, 700));
  assert.equal(last().state, "stopped");
  console.log("PASS reject, stop, ignore late completions");
  await post("retry", { id: b });
  assert.equal(last().state, "approval");
  assert.notEqual(last().approvalTicket, ticket);
  await assert.rejects(post("approve", { id: b, ticket }), /审批已经失效/);
  assert.equal(last().state, "approval");
  console.log("PASS stale approval cannot authorize a retry");
  const c = await create("任务第二");
  await post("approve", { id: b });
  await post("approve", { id: c });
  assert.equal(last().state, "queued");
  await wait(() => s.tasks.slice(-2).every((t) => t.state === "done"));
  assert.equal(s.tasks.length, 3);
  console.log("PASS retry, bounded concurrency, batched completion");
  const w = await create("不允许重启重跑");
  await post("approve", { id: w });
  await wait(() => last().state === "running");
  await end();
  const initial = readFileSync(join(profile, "events"), "utf8");
  await start({ offline: true });
  assert.equal(last().state, "interrupted");
  assert.equal(readFileSync(join(profile, "events"), "utf8"), initial);
  console.log("PASS interrupted execution never silently repeats");
  await post("send", { text: "请帮我整理一下资料" });
  await post("cancelPlan", { id: s.planning.id });
  await new Promise((r) => setTimeout(r, 500));
  assert(!s.thinking);
  console.log("PASS cancel while coordinating");
  await post("settings", {
    value: {
      ...settings,
      arguments: [
        "-e",
        `require('fs').writeFileSync('delivery.txt','ok');console.log('delivered')`,
      ],
    },
  });
  const out = await create("送达文件");
  await post("approve", { id: out });
  await wait(() => last().state === "done");
  assert(last().files.some((f) => f.endsWith("/delivery.txt")));
  console.log("PASS discover local deliverable");
  const launcher = join(profile, "gemini");
  writeFileSync(
    launcher,
    `#!/bin/sh
echo "private-diagnostic: UNSUPPORTED_CLIENT" >&2
exit 41
`,
    { mode: 0o700 },
  );
  await post("settings", {
    value: { ...settings, command: launcher, arguments: ["-p", "{prompt}"] },
  });
  const unsupported = await create("检查当前执行器");
  await post("approve", { id: unsupported });
  await wait(() => last().state === "failed");
  assert.match(last().progress, /Gemini CLI.*agy/);
  assert(!JSON.stringify(s).includes("private-diagnostic"));
  assert.equal(s.settings.command, launcher);
  assert.equal(last().id, unsupported);
  console.log(
    "PASS incompatible Gemini CLI gives an actionable message without exposing stderr or switching executors",
  );
} finally {
  await end();
}
