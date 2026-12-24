// Live test, sends only these synthetic messages through the real desktop pipe.
import assert from "node:assert/strict";
import { start, post, wait, snapshot as s, end } from "./harness.mjs";
try {
  await start();
  const turns = new Set();
  for (const text of [
    "你好啊",
    "只重复我刚才的原话，不要加标点或解释。",
    "你好啊",
  ]) {
    const t = performance.now();
    await post("send", { text });
    const ack = Math.round(performance.now() - t);
    assert(s.thinking);
    await wait(() => !s.thinking);
    const m = s.messages.at(-1);
    console.log(
      "ack_ms",
      ack,
      "end_ms",
      Math.round(performance.now() - t),
      "role",
      m.role,
      m.text.slice(0, 110),
      m.source,
    );
    assert.equal(m.role, "assistant");
    assert.equal(m.source.timings.at(-1).id, m.source.providerTurn);
    assert(m.source.timings.at(-1).elapsedMs > 0);
    assert.equal(m.source.kind, "model");
    assert(
      m.source.providerTurn &&
        m.source.providerTurn !== m.source.turn &&
        !turns.has(m.source.providerTurn),
    );
    assert(m.source.totalMs > 0 && m.source.rounds >= 1);
    if (turns.size === 1) assert.match(m.text, /你好啊/);
    turns.add(m.source.providerTurn);
    assert(!s.tasks.length);
  }
  console.log(
    "PASS real coordinator repeated greeting, next-turn recall, distinct provider turns",
  );
} finally {
  await end();
}
