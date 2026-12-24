import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { start, end, wait, post, profile, snapshot as s } from "./harness.mjs";
const cwd = realpathSync(profile);
const oldResult = "不可覆盖的首轮结果-" + Date.now();
const report = join(cwd, "result.md");
writeFileSync(report, oldResult);
const original = {
  id: "legacy",
  state: "done",
  title: "原任务",
  space: "space",
  conversation: "main",
  progress: "已经完成",
  time: 10,
  agent: "外部程序",
  cwd,
  result: oldResult,
  files: [report],
  prompt: "整理第一版",
  requestId: "first",
  turn: "legacy-turn",
};
const failed = {
  ...original,
  id: "failed",
  requestId: "second",
  turn: "failed-turn",
  result: "",
  state: "failed",
  files: [],
  progress: "执行失败",
  prompt: "核对另一份明细",
};
const config = {
  agent: "custom",
  command: "/bin/cat",
  arguments: [],
  model: "",
  writable: false,
  directory: cwd,
  parallel: 2,
};
const db = new DatabaseSync(join(profile, "desk.sqlite"));
db.exec("CREATE TABLE desk(id INTEGER PRIMARY KEY,body TEXT NOT NULL)");
db.prepare("insert into desk values (1,?)").run(
  JSON.stringify({
    messages: [
      { id: "old-reply", role: "assistant", text: "历史原文", time: 0 },
      {
        id: "first",
        role: "user",
        text: original.prompt,
        time: 1,
        space: "space",
      },
      {
        id: "result",
        role: "assistant",
        text: oldResult,
        task: original.id,
        time: 2,
        space: "space",
      },
      {
        id: "second",
        role: "user",
        text: failed.prompt,
        time: 3,
        space: "space",
      },
    ],
    settings: config,
    tasks: [original, failed].map((t) => ({ ...t, config })),
    pending: [],
    seen: [],
    spaces: [
      {
        id: "space",
        name: "旧事项",
        time: 5,
        goal: "继续既有任务",
        project: cwd,
        files: [],
      },
    ],
    sessions: {
      legacy: { instruction: original.prompt, workspaceDir: cwd },
      failed: { instruction: failed.prompt, workspaceDir: cwd },
    },
  }),
);
db.close();
const task = (id) => s.tasks.find((t) => t.id === id);
try {
  await start({ offline: true });
  assert.equal(s.tasks.length, 2);
  assert.equal(s.messages[0].text, "历史原文");
  assert.deepEqual(s.messages[0].source, { kind: "legacy" });
  assert.equal(s.messages.find((m) => m.id === "result").source.kind, "worker");
  for (const old of [original, failed]) {
    const retry = old === failed;
    await post(retry ? "retry" : "follow", {
      id: old.id,
      ...(retry ? {} : { text: "请补完第二版" }),
    });
    const next = task(task(old.id).successor);
    assert(
      next?.native && next.nativeTurn && next.predecessor === old.id,
      "legacy operation must enter the V2 dispatcher",
    );
    assert.equal(next.state, "approval");
    assert.equal(next.space, original.space);
    assert.equal(next.cwd, cwd);
    assert.equal(next.instruction.includes(oldResult), !retry);
    assert(next.instruction.includes(retry ? failed.prompt : "请补完第二版"));
    assert.equal(task(old.id).state, old.state);
    await post("approve", { id: next.id });
    await wait(() => task(next.id).completion === "completed");
  }
  await end();
  await start({ offline: true });
  assert.equal(task("legacy").result, oldResult);
  assert.equal(readFileSync(report, "utf8"), oldResult);
  assert.equal(s.tasks.length, 4);
  assert.equal(task(task("legacy").successor).nativeState, "completed");
  console.log(
    "PASS legacy follow and retry use new V2 sessions, preserve old results and relationships on restart",
  );
} finally {
  await end();
}
