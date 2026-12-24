#!/usr/bin/env node
// Exercise the local handshake, then leave every turn pending for cancellation.
import { existsSync, readFileSync, watchFile, unwatchFile } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
const profile = process.env.BUNNY_DESK_PROFILE;
if (profile && existsSync(join(profile, "test-controller-unavailable")))
  process.exit(1);
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (method === "turn/start" && profile) {
    const file = join(profile, "preview-fixture.txt");
    const threadId = params.threadId;
    const turn = { id: randomUUID() };
    const emit = (method, other) =>
      console.log(JSON.stringify({ method, params: { threadId, ...other } }));
    const send = () => {
      if (!existsSync(file)) return;
      unwatchFile(file, send);
      const text = readFileSync(file, "utf8");
      console.log(JSON.stringify({ id, result: { turn } }));
      emit("turn/started", { turn });
      emit("item/agentMessage/delta", {
        turnId: turn.id,
        delta: JSON.stringify({ reply: text }).slice(0, -2),
      });
    };
    watchFile(file, { persistent: false, interval: 50 }, send);
    send();
  }
  if (id === undefined || method === "turn/start") continue;
  const result =
    method === "thread/start"
      ? { thread: { id: randomUUID() }, model: "离线测试模型" }
      : method === "model/list"
        ? { data: [{ model: "离线测试模型" }, { model: "测试 2" }] }
        : {};
  console.log(JSON.stringify({ id, result }));
}
