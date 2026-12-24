import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
const profile = mkdtempSync(join(tmpdir(), "desk-check-"));
let p, s, exited, err, events;
const wait = async (fn) => {
  for (let i = 0; i < 4500; i++) {
    if (fn()) return;
    if (exited || err) throw Error(err || "Backend stopped");
    await new Promise((r) => setTimeout(r, 40));
  }
  throw Error("timeout " + JSON.stringify(s).slice(-650));
};
const start = async ({ offline = false } = {}) => {
  s = null;
  events = [];
  exited = false;
  p = spawn(process.execPath, ["--no-warnings", "Runtime/main.mjs", profile], {
    stdio: ["pipe", "pipe", "inherit"],
    env: offline
      ? {
          ...process.env,
          BUNNY_SKIP_PREWARM: "1",
          BUNNY_CODEX_PATH: join(process.cwd(), "Tests/local-planner.mjs"),
        }
      : process.env,
  });
  p.once("exit", () => (exited = true));
  createInterface({ input: p.stdout }).on("line", (line) => {
    let e = JSON.parse(line);
    events.push(e);
    if (e.snapshot) s = e.snapshot;
    if (e.error) err = e.error;
  });
  await wait(() => s);
};
const post = async (kind, props = {}, key = randomUUID()) => {
  const n = events.length;
  p.stdin.write(JSON.stringify({ key, kind, ...props }) + "\n");
  await wait(() => events.slice(n).some((x) => x.ack === key));
  if (err) throw Error(err);
};
const search = async (text) => {
  const n = events.length;
  p.stdin.write(JSON.stringify({ kind: "search", text }) + "\n");
  await wait(() => events.slice(n).some((e) => e.query === text));
  return events.slice(n).find((e) => e.query === text).matches;
};
const end = async () => {
  p.stdin.end();
  await wait(() => exited);
};
export { start, end, post, wait, search, s as snapshot, profile };
