import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, writeFileSync, readFileSync, realpathSync } from "node:fs";
import { resolve, join } from "node:path";
import { start, end, wait, post, snapshot as s, profile } from "./harness.mjs";

const queueFile = join(profile, "next");
const queue = (...steps) => writeFileSync(queueFile, JSON.stringify(steps));
const tool = (name, args, reply = "") => ({
  result: { reply, name, arguments: JSON.stringify(args) },
});
const answer = (reply) => tool("send_to_user", { end_turn: true }, reply);
const project = (key) => join(realpathSync(profile), "workspace-" + key);
const settings = (key) => ({
  ...s.settings,
  agent: "custom",
  command: process.execPath,
  arguments: [
    "-e",
    'const fs=require("fs");if(process.argv[1]==="FAIL") process.exit(1);console.log("WORKER-"+process.argv[1]+"\\n"+process.cwd()+"\\n"+fs.readFileSync(0,"utf8"))',
    key,
  ],
  directory: project(key),
});
const chat = {};
const jobs = {};
const task = (key) => s.tasks.find((j) => j.id === jobs[key]);
async function dispatch(key) {
  mkdirSync(project(key));
  await post("settings", { value: settings(key) });
  const ref = join(profile, key + "-reference.txt");
  writeFileSync(ref, "REFERENCE-" + key);
  await post("space", {
    value: {
      id: key,
      name: "Project " + key,
      project: project(key),
      files: [ref],
      goal: "project-" + key,
    },
  });
  const text = "REQUEST-" + key + "-only";
  queue(
    { contains: text, result: { reply: "收到", end_turn: false } },
    tool("assignment_create", {
      content: text,
      title: "Task " + key,
      user_words: text,
      done_when: ["检查"],
    }),
    answer("已安排"),
  );
  chat[key] = s.conversation;
  await post("send", { text, space: key });
  await wait(() => !s.thinking);
  await wait(() => s.tasks.some((t) => t.space === key) || s.coordinatorError);
  const t = s.tasks.find((t) => t.space === key);
  assert.equal(
    t?.state,
    "approval",
    s.coordinatorError ?? s.messages.at(-1).text,
  );
  jobs[key] = t.id;
}
function history() {
  const db = new DatabaseSync(join(profile, "desk.sqlite"), { readOnly: true });
  try {
    return JSON.parse(
      db.prepare("SELECT body FROM desk WHERE id=1").get().body,
    );
  } finally {
    db.close();
  }
}
function scope(key, step) {
  const marker = "REQUEST-" + key + "-only";
  return {
    ...step,
    when: marker,
    contains: marker,
    excludes: "REQUEST-" + (key === "A" ? "B" : "A") + "-only",
  };
}
function reported(key) {
  return history().messages.find((m) => m.text === "REPORT-" + key);
}
function verify(key) {
  const reply = reported(key);
  assert.equal(reply.conversation, chat[key]);
  assert.equal(reply.space, key);
  assert(reply.taskIds.includes(jobs[key]));
  assert(
    !reply.taskIds.some((id) => s.tasks.find((t) => t.id === id).space !== key),
  );
  assert(reply.source.providerTurn);
}
const fail = process.argv.includes("--failure");
try {
  await start({
    offline: true,
    executable: resolve("Tests/synthetic-model.mjs"),
    extra: { DESK_TEST_MODEL_QUEUE: queueFile },
  });
  await dispatch(fail ? "FAIL" : "A");
  if (process.argv.includes("--disconnect")) {
    queue();
    await post("approve", { id: jobs.A });
    await wait(
      () =>
        s.coordinatorError && task("A").state === "done" && !s.backgroundTurn,
    );
    assert(!task("A").returning);
    assert(task("A").reportError);
    await end();
    await start({ offline: true });
    assert(!task("A").returning);
    assert(task("A").reportError);
    await post("profileAction", {
      value: { action: "create", confirmed: true },
    });
    console.log(
      "PASS failed report leaves worker result available and allows backup after restart",
    );
  } else {
    await post("newChat");
    await dispatch("B");
    const key = fail ? "FAIL" : "A";
    if (fail) {
      queue({
        ...scope(key, answer("REPORT-FAIL")),
        excludes: "REQUEST-B-only",
      });
      await post("approve", { id: jobs[key] });
      await wait(() => reported(key) || s.coordinatorError);
      assert(!s.coordinatorError, s.coordinatorError);
      verify(key);
      assert.equal(task("B").state, "approval");
      assert.equal(task(key).state, "failed");
      console.log(
        "PASS failure report returned to its original conversation while a second project waits for approval",
      );
    } else {
      const create = tool("assignment_create", {
        title: "追加检查",
        content: "A follow up",
        space: s.spaces.find((t) => t.id === "A").nativeId,
        user_words: "REQUEST-A-only",
        done_when: ["复核"],
      });
      const summary = (x) =>
        tool("assignment_summary", {
          items: [{ session_id: jobs[x], summary: "done " + x }],
        });
      queue(
        ...[create, summary("A"), answer("REPORT-A")].map((step) =>
          scope("A", step),
        ),
        ...[summary("B"), answer("REPORT-B")].map((step) => scope("B", step)),
      );
      await post("approve", { id: jobs.A });
      await post("approve", { id: jobs.B });
      await wait(
        () =>
          s.coordinatorError ||
          (reported("A") &&
            reported("B") &&
            s.tasks.length === 3 &&
            !s.backgroundTurn),
      );
      assert(!s.coordinatorError, s.coordinatorError);
      verify("A");
      verify("B");
      assert.notEqual(reported("A").source.turn, reported("B").source.turn);
      for (const key of ["A", "B"])
        assert.equal(task(key).completion, "completed");
      const follow = s.tasks.at(-1);
      assert.equal(follow.space, "A");
      assert.equal(follow.requestId, task("A").requestId);
      assert.equal(follow.state, "approval");
      assert(!follow.instruction.includes("B-reference"));
      assert(follow.instruction.includes("A-reference"));
      queue(
        tool("assignment_summary", {
          items: [{ session_id: follow.id, summary: "verified" }],
        }),
        answer("追加任务已检查"),
      );
      await post("approve", { id: follow.id });
      await wait(
        () =>
          s.coordinatorError ||
          (s.tasks.at(-1).completion === "completed" && !s.backgroundTurn),
      );
      assert(!s.coordinatorError, s.coordinatorError);
      assert(s.tasks.at(-1).result.startsWith("WORKER-A\n" + project("A")));
      assert(!s.tasks.at(-1).result.includes("B-reference"));
      console.log(
        "PASS simultaneous results, summary and follow-up retain original conversation, files, project and executable",
      );
    }
    const rows = readFileSync(queueFile + ".log", "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert(rows.every((m) => m.has && !m.excluded));
  }
} finally {
  await end();
}
