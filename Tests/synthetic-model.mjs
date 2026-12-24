#!/usr/bin/env node
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
const file = process.env.DESK_TEST_MODEL_QUEUE;
if (!file || !process.argv.includes("app-server")) process.exit(1);
const emit = (data) => console.log(JSON.stringify(data));
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id == null) continue;
  if (method === "thread/start") {
    emit({
      id,
      result: {
        thread: { id: randomUUID() },
        model: params.model || "local-test",
      },
    });
    continue;
  }
  if (method === "model/list") {
    emit({
      id,
      result: { data: [{ model: "local-test" }, { model: "second-model" }] },
    });
    continue;
  }
  if (method !== "turn/start") {
    emit({ id, result: {} });
    continue;
  }
  const { threadId } = params;
  const turn = { id: randomUUID(), status: "completed" };
  const event = (method, fields = {}) =>
    emit({ method, params: { ...fields, threadId } });
  emit({ id, result: { turn } });
  event("turn/started", { turn });
  const queue = JSON.parse(readFileSync(file, "utf8"));
  const prompt = params.input[0].text;
  const match = queue.findIndex(
    (step) => !step.when || prompt.includes(step.when),
  );
  const step = match < 0 ? null : queue.splice(match, 1)[0];
  writeFileSync(file, JSON.stringify(queue));
  const excluded = !!step?.excludes && prompt.includes(step.excludes);
  appendFileSync(
    file + ".log",
    JSON.stringify({
      id: turn.id,
      excluded,
      has: step?.contains ? prompt.includes(step.contains) : true,
      bytes: prompt.length,
    }) + "\n",
  );
  if (!step || excluded || (step.contains && !prompt.includes(step.contains))) {
    event("turn/completed", {
      turn: {
        ...turn,
        status: "failed",
        error: { message: "Unexpected test request" },
      },
    });
    continue;
  }
  if (step.delay) await delay(step.delay);
  const text = JSON.stringify(step.result);
  event("item/agentMessage/delta", { delta: text });
  event("item/completed", { item: { type: "agentMessage", text } });
  event("turn/completed", { turn });
}
