import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { start, post, end, snapshot as s, profile } from "./harness.mjs";
const file = join(profile, "queue");
const live = process.argv.includes("--live");
try {
  await start(
    live
      ? {}
      : {
          offline: true,
          executable: resolve("Tests/synthetic-model.mjs"),
          extra: { DESK_TEST_MODEL_QUEUE: file },
        },
  );
  const result = (await post("checkModel", { value: "" })).modelCheck;
  assert.equal(result.connected, true);
  assert(result.model);
  assert.equal(s.messages.length, 0);
  assert(!existsSync(file + ".log"));
  if (live)
    console.log(
      "Codex local process",
      result.model,
      "model count",
      result.models.length,
    );
  else {
    assert.equal(result.model, "local-test");
    assert.deepEqual(result.models, ["local-test", "second-model"]);
  }
  console.log("PASS model discovery uses no conversation or user messages");
} finally {
  await end();
}
try {
  await start({ offline: true, executable: "/usr/bin/false" });
  const result = (await post("checkModel", { value: "" })).modelCheck;
  assert.equal(result.connected, false);
  assert.equal(s.messages.length, 0);
  assert(result.detail);
  console.log(
    "PASS disconnected executable reported without an invented model",
  );
} finally {
  await end();
}
