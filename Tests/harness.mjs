import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
const profile = mkdtempSync(join(tmpdir(), "desk-check-"));
let p, s, exited, err, events;
process.once("exit", () => {
  if (exited && !process.env.DESK_KEEP_FIXTURE)
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
});
const wait = async (fn) => {
  for (let i = 0; i < 4500; i++) {
    if (fn()) return;
    if (exited || err) throw Error(err || "Backend stopped");
    await new Promise((r) => setTimeout(r, 40));
  }
  throw Error("timeout " + JSON.stringify(s).slice(-650));
};
const start = async ({ offline = false, executable, extra = {} } = {}) => {
  err = null;
  s = null;
  events = [];
  exited = false;
  p = spawn(
    process.env.DESK_TEST_NODE || process.execPath,
    [
      "--no-warnings",
      process.env.DESK_TEST_ENTRY || "Runtime/main.mjs",
      profile,
    ],
    {
      stdio: ["pipe", "pipe", "inherit"],
      env: offline
        ? {
            ...process.env,
            BUNNY_SKIP_PREWARM: "1",
            BUNNY_CODEX_PATH:
              executable || join(process.cwd(), "Tests/local-planner.mjs"),
            ...extra,
          }
        : process.env,
    },
  );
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
  const ticket = ["approve", "reject"].includes(kind)
    ? s.tasks.find((t) => t.id === props.id)?.approvalTicket
    : undefined;
  p.stdin.write(JSON.stringify({ key, kind, ticket, ...props }) + "\n");
  await wait(() => events.slice(n).some((x) => x.ack === key));
  if (err) {
    const e = err;
    err = null;
    throw Error(e);
  }
  return events.slice(n).find((x) => x.ack === key);
};
const search = async (text) => {
  const n = events.length;
  p.stdin.write(JSON.stringify({ kind: "search", text }) + "\n");
  await wait(() => events.slice(n).some((e) => e.query === text));
  return events.slice(n).find((e) => e.query === text).matches;
};
const end = async () => {
  p.stdin.end();
  err = null;
  await wait(() => exited);
};
export { start, end, post, wait, search, s as snapshot, profile };

export async function batch(...requests) {
  const keys = requests.map(() => randomUUID());
  const offset = events.length;
  p.stdin.write(
    requests
      .map((request, i) => JSON.stringify({ ...request, key: keys[i] }))
      .join("\n") + "\n",
  );
  const results = () =>
    events.slice(offset).filter((event) => keys.includes(event.ack));
  await wait(() => results().length === requests.length);
  err = null;
  return results();
}
