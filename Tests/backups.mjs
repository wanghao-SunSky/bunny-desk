import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { join } from "node:path";
import {
  existsSync,
  lstatSync,
  readdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import { start, end, post, wait, snapshot as s, profile } from "./harness.mjs";
const marker = join(profile, "unrelated-project");
mkdirSync(marker);
const original = join(marker, "weekly.md");
writeFileSync(original, "old report");
const offline = { offline: true };
const change = async (action, id) => {
  await post("profileAction", { value: { action, id, confirmed: true } });
  await end();
  await start(offline);
  await post("backups");
};
const work = () => post("send", { text: "/run hello", space: "project" });
try {
  await start(offline);
  const child = spawnSync(
    process.env.DESK_TEST_NODE || process.execPath,
    [
      "--no-warnings",
      process.env.DESK_TEST_ENTRY || "Runtime/main.mjs",
      profile,
    ],
    {
      input: "",
      encoding: "utf8",
      timeout: 8000,
      env: { ...process.env, BUNNY_SKIP_PREWARM: "1" },
    },
  );
  assert.equal(child.status, 73, "a second instance obtained write access");
  assert.match(child.stdout, /另一/);
  const unsafe = join(profile, "spaces", "my-own-project");
  mkdirSync(unsafe, { recursive: true });
  await assert.rejects(
    post("settings", { value: { ...s.settings, directory: unsafe } }),
    /资料目录/,
  );
  await assert.rejects(
    post("space", {
      value: {
        id: "nested",
        name: "test",
        project: unsafe,
        files: [],
        goal: "",
      },
    }),
    /资料目录/,
  );
  console.log(
    "PASS exclusive writer and rejection of nested managed project directories",
  );
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/bin/echo",
      arguments: ["OK-previous"],
      directory: marker,
    },
  });
  await post("space", {
    value: {
      id: "project",
      goal: "",
      name: "工作",
      files: [original],
      project: marker,
    },
  });
  await work();
  await wait(() => s.tasks[0]?.state === "approval");
  await assert.rejects(
    post("profileAction", { value: { action: "reset", confirmed: true } }),
    /任务/,
  );
  await post("approve", { id: s.tasks[0].id });
  await wait(() => s.tasks[0].completion === "completed");
  const receipt = s.tasks[0].receipt,
    task = s.tasks[0].id;
  const copy = s.spaces[0].files[0];
  await post("backups");
  assert.deepEqual(s.backups, []);
  await assert.rejects(
    post("profileAction", { value: { action: "reset" } }),
    /确认/,
  );
  await change("create");
  const backup = s.backups[0];
  const cache = join(profile, ".bunny-code-cache");
  assert(lstatSync(cache).isDirectory());
  assert.equal(lstatSync(cache).mode & 0o077, 0);
  assert(readdirSync(cache).length > 0);
  assert(
    !existsSync(
      join(profile, "bunny-backups", backup.id, "data", ".bunny-code-cache"),
    ),
  );
  await assert.rejects(
    post("settings", { value: { ...s.settings, directory: cache } }),
    /资料目录/,
  );
  await end();
  renameSync(cache, cache + ".prior");
  const foreign = join(marker, "outside");
  mkdirSync(foreign);
  symlinkSync(foreign, cache, "dir");
  await start(offline);
  await post("memory", { id: "", value: { action: "list" } });
  await end();
  assert.deepEqual(readdirSync(foreign), []);
  unlinkSync(cache);
  renameSync(cache + ".prior", cache);
  await start(offline);
  console.log(
    "PASS private kernel cache, excluded from backup, unavailable as project, symlink ignored",
  );
  assert.equal(backup.tasks, 1);
  assert.equal(s.tasks[0].id, task);
  writeFileSync(original, "latest project version");
  await change("reset");
  assert.equal(s.backups.length, 2);
  assert.equal(s.tasks.length, 0);
  assert.equal(s.messages.length, 0);
  assert(!existsSync(receipt));
  assert.equal(readFileSync(original, "utf8"), "latest project version");
  await change("restore", backup.id);
  assert.equal(s.tasks[0].id, task);
  assert.equal(readFileSync(copy, "utf8"), "old report");
  assert.equal(readFileSync(receipt, "utf8"), "OK-previous");
  assert.equal(readFileSync(original, "utf8"), "latest project version");
  assert.equal(s.backups.length, 3);
  console.log(
    "PASS backup, reset, restore with original task and independent external project",
  );
  await post("follow", { id: task, text: "请继续" });
  assert.equal(s.tasks[0].state, "approval");
  await post("reject", { id: task });
  await wait(() => s.tasks[0].state === "stopped");
  await assert.rejects(
    post("profileAction", {
      value: { action: "restore", id: "../", confirmed: true },
    }),
    /备份/,
  );
  const snapshot = join(
    profile,
    "bunny-backups",
    backup.id,
    "data",
    "desk.sqlite",
  );
  writeFileSync(snapshot, "damaged");
  await assert.rejects(
    post("profileAction", {
      value: { action: "restore", id: backup.id, confirmed: true },
    }),
    /备份/,
  );
  assert.equal(s.tasks[0].id, task);
  await end();
  const stage = join(profile, ".bunny-exchange");
  mkdirSync(join(stage, "old"), { recursive: true });
  writeFileSync(join(stage, "pending"), "1");
  renameSync(join(profile, "desk.sqlite"), join(stage, "old", "desk.sqlite"));
  writeFileSync(join(stage, "install"), '["desk.');
  await start(offline);
  assert.equal(s.tasks[0].id, task);
  assert(!existsSync(stage));
  await end();
  mkdirSync(stage);
  await start(offline);
  assert(!existsSync(stage));
  assert.equal(s.tasks[0].id, task);
  console.log(
    "PASS busy, cancelled, invalid, corrupt and mid-swap recovery, restored V2 follow-up",
  );
} finally {
  await end();
}
