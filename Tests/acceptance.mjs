import assert from "node:assert/strict";
import { start, end, post, wait, snapshot as s, profile } from "./harness.mjs";
import { join } from "node:path";
import { existsSync, writeFileSync, readFileSync } from "node:fs";

const last = () => s.tasks.at(-1);
const terminal = () => ["done", "failed", "approval"].includes(last().state);
async function dispatch(prompt, program) {
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: process.execPath,
      directory: profile,
      arguments: ["-e", `const fs=require("node:fs");${program}`, "{prompt}"],
    },
  });
  const n = s.tasks.length;
  await post("send", { text: "/run " + prompt });
  await wait(() => s.tasks.length > n);
  assert.equal(last().state, "approval");
  const start = performance.now();
  await post("approve", { id: last().id });
  await wait(terminal);
  return Math.round(performance.now() - start);
}

try {
  await start({ offline: true });
  const initial = { ...s.settings, directory: profile, writable: false };
  await post("settings", { value: initial });
  await post("send", { text: "/run 创建 one-off.csv" });
  await wait(() => last());
  assert.equal(last().state, "approval");
  assert.match(last().progress, /仅本次/);
  assert.match(last().progress, /one-off.csv/);
  assert.equal(s.settings.writable, false);
  await post("reject", { id: last().id });
  assert(!existsSync(join(profile, "one-off.csv")));
  await post("settings", { value: { ...initial, parallel: 1 } });
  await post("retry", { id: last().id });
  assert.equal(last().state, "approval");
  assert.equal(s.settings.writable, false);
  await post("reject", { id: last().id });
  console.log(
    "PASS task-scoped write consent, rejection and retry without changing defaults",
  );
  const ms = await dispatch(
    "读取 input.txt，只回复文本",
    'console.log("TEXT")',
  );
  console.log("worker through visible delivery", ms, "ms");
  assert.equal(last().state, "done");
  assert(ms < 1500, "result waited for the coordinator batch");
  writeFileSync(join(profile, "book.xlsx"), "old");
  await dispatch("生成 book.xlsx", 'console.log("已完成")');
  assert.notEqual(last().state, "done");
  assert.match(last().progress, /book\.xlsx/);
  assert.equal(readFileSync(join(profile, "book.xlsx"), "utf8"), "old");
  console.log("PASS stale workbook and success text rejected");
  await dispatch(
    "制作一份 Excel 表格",
    'fs.writeFileSync("new.xlsx","fake");console.log("已完成")',
  );
  assert.notEqual(last().state, "done");
  console.log("PASS renamed text rejected as a workbook");
  await dispatch(
    "写入 report.json",
    'fs.writeFileSync("report.json","{");console.log("已完成")',
  );
  assert.notEqual(last().state, "done");
  console.log("PASS invalid JSON rejected");
  await post("approve", { id: last().id });
  await wait(terminal);
  assert.equal(last().state, "failed");
  assert.match(last().progress, /返工后/);
  console.log("PASS maximum one rework, no false completion");
  await dispatch("生成 result.md", 'console.log("回复文本")');
  assert.equal(last().state, "approval");
  assert.match(last().progress, /result[.]md/);
  console.log(
    "PASS internal receipt cannot substitute for requested result.md",
  );
  await dispatch(
    "生成 out/目标.txt",
    `
    if(process.argv[1].includes("返工依据")) {
      fs.mkdirSync("out",{recursive:true}); fs.writeFileSync("out/目标.txt","交付");
    }
    console.log("执行结束");
  `,
  );
  assert.equal(last().state, "approval");
  assert.match(last().progress, /返工/);
  assert(!existsSync(join(profile, "out/目标.txt")));
  await post("approve", { id: last().id });
  await wait(terminal);
  assert.equal(last().state, "done");
  assert(last().files.some((f) => f.endsWith("/out/目标.txt")));
  console.log(
    "PASS approved rework retained original assignment and checked nested output",
  );
  const count = s.messages.length;
  await end();
  await start({ offline: true });
  await new Promise((r) => setTimeout(r, 2300));
  assert.equal(last().state, "done");
  assert.equal(s.messages.length, count);
  console.log("PASS no duplicate messages after recovery or batched reports");
} finally {
  await end();
}
