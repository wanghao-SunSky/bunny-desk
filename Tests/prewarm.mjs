// Live account test. Only synthetic messages are sent to the local Codex CLI.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { codex, flags } from "../Runtime/agent.mjs";
import {
  warmCoordinator,
  coordinate,
  closeCoordinator,
} from "../Runtime/coordinator.mjs";
const cwd = mkdtempSync("/tmp/bunny-latency-");
const opts = {
  command: codex,
  cwd,
  flags: flags(false, {}),
  settings: {},
  schema: fileURLToPath(new URL("../Runtime/route.json", import.meta.url)),
};
const marker = crypto.randomUUID().slice(0, 12);
const check = async (prompt, expected, options = opts) => {
  const started = performance.now();
  const value = await coordinate({ ...options, prompt });
  const reply = JSON.parse(value);
  assert.equal(reply.reply, expected);
  assert.deepEqual(reply.jobs, []);
  console.log(
    "PASS synthetic dispatch",
    Math.round(performance.now() - started),
    "ms",
  );
};
try {
  await assert.rejects(
    coordinate({ ...opts, command: cwd + "/missing", prompt: "test" }),
    (e) => e.beforeTurn === true,
  );
  const stopped = AbortSignal.abort();
  await assert.rejects(
    coordinate({ ...opts, signal: stopped, prompt: "test" }),
    (e) => !e.beforeTurn,
  );
  warmCoordinator(opts);
  await delay(3400);
  await check(
    "只回复 JSON，jobs 为空数组，reply 精确填入测试编号 " + marker,
    marker,
  );
  await delay(3000);
  await check(
    "只回复 JSON，jobs 为空数组，reply 填入上次对话的测试编号。若上下文没有提供任何上次编号，仅填 NONE。",
    "NONE",
  );
  const ac = new AbortController();
  const cancel = coordinate({
    ...opts,
    prompt: "只回复 JSON，jobs 为空数组，reply 填入完整的九九乘法表。",
    signal: ac.signal,
    onUpdate(note) {
      if (note === "正在整理思路") ac.abort();
    },
  });
  await assert.rejects(cancel, (e) => !e.beforeTurn && ac.signal.aborted);
  console.log(
    "PASS startup failure, pre-cancellation, thread isolation, turn cancellation",
  );
  const bad = { coordinatorEffort: "not-a-valid-effort" };
  await assert.rejects(
    coordinate({
      ...opts,
      settings: bad,
      flags: flags(false, bad),
      prompt: "只回复 JSON。",
    }),
    (e) => !e.beforeTurn && e.name !== "AbortError",
  );
  console.log("PASS no retry after turn submission failure");
  const settings = { coordinatorEffort: "medium" };
  const next = { ...opts, settings, flags: flags(false, settings) };
  warmCoordinator(next);
  await check("只回复 JSON，jobs 为空数组，reply 填入 READY。", "READY", next);
  const interrupted = coordinate({
    ...next,
    prompt: "只回复 JSON，jobs 为空数组，reply 填入 END。",
  });
  closeCoordinator();
  await assert.rejects(interrupted, (e) => !e.beforeTurn);
  console.log("PASS settings switch, restart, clean shutdown");
} finally {
  closeCoordinator();
}
