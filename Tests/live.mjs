import assert from "node:assert/strict";
import { start, end, post, wait, snapshot as s, profile } from "./harness.mjs";
import { join } from "node:path";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
const dir = join(profile, "sandbox");
mkdirSync(dir);
const gemini = process.argv.includes("--gemini");
const expected = Math.floor(100000 + Math.random() * 890000).toString();
writeFileSync(join(dir, "sample.txt"), expected);
const read = () => s.tasks.at(-1);
try {
  await start();
  console.log(profile);
  const settings = gemini
    ? {
        ...s.settings,
        agent: "custom",
        command: join(homedir(), ".local/bin/agy"),
        arguments: ["--sandbox", "--print", "{prompt}"],
      }
    : { ...s.settings };
  await post("settings", { value: settings });
  await post("space", {
    value: {
      id: "project",
      name: "样本核验",
      goal: "核验测试数据",
      files: [],
      time: Date.now(),
      project: dir,
    },
  });
  const text = gemini
    ? "/run 计算 23 乘 17，最后只回复三个数字。不要调用工具。"
    : "请实际读取当前项目下的 sample.txt，只回复文件里的六位数字，禁止修改文件。";
  await post("send", { text, space: "project" });
  await wait(() => read() || !s.thinking);
  if (!read()) throw Error(s.messages.at(-1).text);
  console.log("planned", read().agent, read().title, read().state);
  await post("send", { text: "你那如何了？" });
  await wait(() => !s.thinking);
  assert.equal(s.tasks.length, 1);
  if (gemini) {
    assert.equal(read().state, "approval");
    await post("approve", { id: read().id });
  }
  await wait(() => ["failed", "done"].includes(read().state));
  console.log(
    "result",
    read().state,
    read().result.slice(0, 100),
    read().progress,
  );
  assert.equal(read().state, "done");
  assert.equal(read().execution.custom, gemini);
  assert.equal(read().execution.approvalRequired, gemini);
  assert.equal(read().execution.permission, "follow");
  if (gemini) assert(read().execution.approvedAt > 0);
  else assert.equal(read().execution.writable, false);
  assert(read().result.includes(gemini ? "391" : expected));
  assert.equal(readFileSync(read().files[0], "utf8"), read().result);
  console.log("PASS agent + file report + status");
  if (!gemini) {
    await post("settings", { value: { ...s.settings, writable: true } });
    await post("send", {
      text: "/run 将 sample.txt 原样复制为同目录 output.txt，确认内容一致，简要回复。",
      space: "project",
    });
    await wait(() => s.tasks.length === 2);
    assert.equal(read().state, "approval");
    assert(!existsSync(join(dir, "output.txt")));
    await post("approve", { id: read().id });
    await wait(() => ["failed", "done"].includes(read().state));
    console.log(
      "write",
      read().state,
      read().result.slice(0, 160),
      read().progress,
    );
    assert.equal(readFileSync(join(dir, "output.txt"), "utf8"), expected);
    assert(read().execution.approvedAt > 0);
    assert.equal(read().execution.writable, true);
    assert.equal(read().execution.approvalRequired, true);
    console.log("PASS confirmed project write, permission receipt preserved");
  }
} finally {
  await end();
}
