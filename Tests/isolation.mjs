import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { start, end, post, wait, profile, snapshot as s } from "./harness.mjs";

const file = join(profile, "turns");
const queue = (...steps) => writeFileSync(file, JSON.stringify(steps));
const tool = (name, args) => ({
  result: { reply: "", name, arguments: JSON.stringify(args) },
});
const answer = (reply, end_turn = true) => ({ result: { reply, end_turn } });
const project = (id) => join(realpathSync(profile), id);
const configure = (directory) =>
  post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: "/bin/pwd",
      arguments: [],
      directory,
    },
  });
const send = async (text, space, files = []) => {
  await post("send", { text, space, files });
  await wait(() => !s.thinking);
};
const last = () => s.tasks.at(-1);
const done = async (id) => {
  await post("approve", { id });
  await wait(
    () => s.tasks.find((t) => t.id === id)?.completion === "completed",
  );
};
try {
  await start({
    offline: true,
    executable: resolve("Tests/synthetic-model.mjs"),
    extra: { DESK_TEST_MODEL_QUEUE: file },
  });
  const marker = randomUUID();
  for (const id of ["A", "B"]) {
    mkdirSync(project(id));
    await post("space", {
      value: {
        id,
        name: id + "-project",
        goal: "test",
        files: [],
        project: project(id),
      },
    });
  }
  await configure(project("A"));
  const command = "/run 请给出当前目录";
  await send(command);
  const first = last();
  assert(
    !["A", "B"].includes(first.space),
    "A global task should not attach to an unsynced named space",
  );
  await done(first.id);
  await configure(project("B"));
  await post("newChat");
  await send(command);
  assert.notEqual(last().space, first.space);
  assert.equal(last().cwd, project("B"));
  await done(last().id);
  assert(last().result.includes(project("B")));
  console.log(
    "PASS unscoped direct commands ignore unrelated and same-name workspaces",
  );
  queue(
    { ...answer("好的"), contains: marker },
    { ...answer("仅 B"), contains: "仅处理事项 B", excludes: marker },
  );
  await send(marker, "A");
  await send("仅处理事项 B", "B");
  assert.equal(s.messages.at(-1).text, "仅 B");
  const logs = readFileSync(file + ".log", "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse.bind(JSON));
  assert(logs.every((row) => row.has && row.excluded === false));
  const original = s.messages.find((m) => m.text === marker);
  await assert.rejects(
    post("send", { text: "引用", replyTo: original.id, space: "B" }),
    /其他事项/,
  );
  console.log("PASS selected project excludes other conversations and quotes");
  await send("/run 仅处理 A", "A");
  const before = last();
  const attachment = join(project("B"), "only-B.txt");
  writeFileSync(attachment, "B-private");
  queue(
    answer("处理中", false),
    tool("assignment_send", {
      session_id: before.id,
      content: "B-only",
      reason: "supplement",
      attachments: [attachment],
    }),
  );
  await send("在 B 处理本附件", "B", [attachment]);
  assert.match(s.messages.at(-1).text, /不在当前事项/);
  await done(before.id);
  assert.equal(last().space, "A");
  assert.equal(last().cwd, project("A"));
  assert(!last().instruction.includes(attachment));
  assert(!last().instruction.includes("B-only"));
  queue(
    answer("待检查", false),
    tool("bunny_task_space_update", {
      space_id: s.spaces.find((z) => z.id === "B").nativeId,
      projects: [project("A")],
    }),
  );
  await send("更新 B", "B");
  assert.match(s.messages.at(-1).text, /关联项目目录|未关联至当前事项/);
  assert.equal(s.spaces.find((z) => z.id === "B").project, project("B"));
  console.log("PASS cross-project transfers and directory changes refused");
} finally {
  await end();
}
