// Uses the packaged upstream engine. Only provider decisions and the local
// approval gate are test inputs. No connection or external model is required.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { openBunny } from "../Runtime/bunny-host.mjs";

const call = (name, args) => ({ name, arguments: args });
const reply = (text) =>
  call("send_to_user", { content: [text], end_turn: true });
const until = async (ready, label) => {
  const end = Date.now() + 15000;
  while (!ready()) {
    assert(Date.now() < end, "Timed out waiting for " + label);
    await delay(35);
  }
};

const fixture = (t) => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "desk-engine-")));
  const home = join(base, "home");
  mkdirSync(home);
  const previous = process.env.HOME;
  process.env.HOME = home;
  const connections = [];
  const connect = Socket.prototype.connect;
  t.mock.method(Socket.prototype, "connect", function (...args) {
    const dst = Array.isArray(args[0]) ? args[0][0] : args[0];
    if (dst?.path) return connect.apply(this, args);
    connections.push(dst?.port);
    throw new Error("Unexpected network access");
  });
  const hosts = [];
  t.after(async () => {
    try {
      await Promise.all(hosts.map((host) => host.close()));
      assert.deepEqual(connections, []);
      assert.deepEqual(readdirSync(home), []);
    } finally {
      if (previous === undefined) delete process.env.HOME;
      else process.env.HOME = previous;
      rmSync(base, { recursive: true, force: true, maxRetries: 3 });
    }
  });
  return async (options, name = "profile") => {
    const dataDir = join(base, name),
      workspace = join(base, name + "-workspace");
    mkdirSync(workspace, { recursive: true });
    const events = [],
      requests = [];
    const app = await openBunny({
      dataDir,
      workspace,
      notify: (e) => {
        events.push(e);
        return options.notify?.(e);
      },
      coordinate: (req) => {
        if (!req.tools.length) return { content: "auxiliary" };
        requests.push(req);
        return options.coordinate(req, requests.length);
      },
      executeTask:
        options.executeTask ?? (() => assert.fail("Unexpected execution")),
    });
    hosts.push(app);
    const finished = () =>
      events.filter(
        (e) =>
          e.event?.type === "session.finish" &&
          e.sessionId === app.root.mainSessionId,
      ).length;
    const send = (text, extra = {}) =>
      app.send({ text, signal: AbortSignal.timeout(20000), ...extra });
    return { app, dataDir, workspace, events, requests, finished, send };
  };
};

test("Bunny dispatches once, waits for approval, wakes for the receipt, and restores its root", async (t) => {
  const launch = fixture(t),
    marker = randomUUID();
  let grant;
  const approval = new Promise((resolve) => {
    grant = resolve;
  });
  let executed = 0,
    worker,
    f;
  const options = {
    executeTask: async (info) => {
      worker = info;
      await approval;
      info.signal.throwIfAborted();
      executed++;
      return execFileSync("/bin/echo", ["result-" + marker], {
        cwd: info.workspace,
        encoding: "utf8",
      }).trim();
    },
    coordinate: async (req, n) => {
      switch (n) {
        case 1:
          return reply("first-" + marker);
        case 2:
          return call("bunny_task_space_create", {
            name: "smoke-" + marker,
            goal: "dispatch",
            projects: [f.workspace],
          });
        case 3:
          return call("assignment_create", {
            space: (await f.app.cli.listBunnySpaces())[0].id,
            title: "sample",
            content: "return " + marker,
            user_words: "second " + marker,
            done_when: ["Return marker"],
          });
        case 4:
          return reply("queued-" + marker);
        case 5:
          return call("assignment_summary", {
            items: [
              { session_id: worker.sessionId, summary: "accepted-" + marker },
            ],
          });
        case 6:
          return reply("finished-" + marker);
        default:
          assert.fail("Unexpected coordinator request " + n);
      }
    },
  };
  f = await launch(options);
  const { cli, root } = f.app;
  const turnId = randomUUID();
  const first = await f.send("first " + marker, { turnId });
  assert(
    first.messages.some(
      (m) => m.role === "assistant" && m.content.includes("first-" + marker),
    ),
  );
  const second = await f.send("second " + marker);
  await until(() => worker, "worker");
  assert.equal(executed, 0);
  assert.equal(worker.workspace, f.workspace);
  assert.equal(worker.direct, false);
  assert.equal(worker.dispatchTurnId, second.turnId);
  assert(worker.task.includes(marker));
  assert.equal(worker.assignment.assignerSessionId, root.mainSessionId);
  assert.equal(worker.spaceId, (await cli.listBunnySpaces())[0].id);
  assert.equal(f.requests[0].turnId, turnId);
  assert.deepEqual(
    f.requests.map((r) => r.opening),
    [true, true, false, false],
  );
  assert(JSON.stringify(f.requests[1].messages).includes("first-" + marker));
  grant();
  await until(() => f.finished() === 3, "official receipt");
  assert.equal(executed, 1);
  const tasks = await cli.listDispatchedTaskSessions([root.mainSessionId]);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].assignmentCompletionState, "completed");
  assert.equal((await cli.listBunnyOpenAssignments("bunny")).length, 0);
  assert.equal(f.requests[4].source, "background");
  assert.equal(f.requests[4].userTurn, false);
  assert(JSON.stringify(f.requests[4].messages).includes("result-" + marker));
  assert(
    f.events.some((e) => e.event?.payload?.assignment?.state === "running"),
  );
  assert(f.events.some((e) => e.type === "task-finished"));
  await f.app.close();
  const next = await launch({
    ...options,
    coordinate: (req, n) => {
      if (n === 1) return reply("continued");
      if (n === 4)
        return call("send_to_user", { content: "checking", end_turn: false });
      if (n === 5)
        return call("assignment_send", {
          session_id: sessionId,
          content: "supplement " + marker,
          reason: "supplement",
          attachments: [filename],
        });
      if (n === 6) return reply("sent");
      assert.equal(req.source, "background");
      if (n === 2 || n === 7)
        return call("assignment_summary", {
          items: [{ session_id: worker.sessionId, summary: "verified" }],
        });
      return reply("updated");
    },
  });
  assert.equal(next.app.root.mainSessionId, root.mainSessionId);
  await next.send("third " + marker);
  assert(
    JSON.stringify(next.requests[0].messages).includes("finished-" + marker),
  );
  assert.equal(executed, 1);
  const sessionId = worker.sessionId,
    directId = randomUUID();
  await assert.rejects(
    next.app.sendTask({ sessionId: root.mainSessionId, text: "invalid" }),
    /派发任务/,
  );
  await assert.rejects(
    next.app.sendTask({ sessionId: randomUUID(), text: "invalid" }),
    /任务不存在/,
  );
  const filename = join(next.workspace, "direct.txt");
  writeFileSync(filename, marker);
  const resumed = await next.app.sendTask({
    sessionId,
    turnId: directId,
    text: "extend " + marker,
    files: [filename],
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(resumed.turnId, directId);
  assert(
    resumed.messages.some(
      (m) => m.role === "assistant" && m.content.includes("result-" + marker),
    ),
  );
  assert.equal(worker.turnId, directId);
  assert.equal(worker.dispatchTurnId, directId);
  assert.equal(worker.direct, true);
  assert.equal(worker.sessionId, sessionId);
  assert.equal(worker.task, "extend " + marker);
  assert.equal(worker.files[0].meta.fileName, "direct.txt");
  assert(
    !next.events.some((e) => e.type === "frame" && e.sessionId === sessionId),
  );
  await until(() => next.finished() === 2, "direct task report");
  assert.equal(next.requests.length, 3);
  assert.equal(executed, 2);
  const reopened = await next.app.cli.listDispatchedTaskSessions([
    root.mainSessionId,
  ]);
  assert.equal(reopened.length, 1);
  assert.equal(reopened[0].assignmentCompletionState, "completed");

  const supplement = await next.send("fourth " + marker, {
    allowedFiles: [filename],
  });
  await until(() => next.finished() === 4, "coordinator follow-up report");
  assert.equal(worker.dispatchTurnId, supplement.turnId);
  assert.equal(worker.direct, false);
  assert.equal(worker.sessionId, sessionId);
  assert.equal(worker.task, "supplement " + marker);
  assert.equal(worker.files[0].meta.fileName, "direct.txt");
  assert.equal(executed, 3);
  assert.equal(
    (await next.app.cli.listBunnyOpenAssignments("bunny")).length,
    0,
  );
});

test("An immediate answer wakes Bunny and preserves memory, project and attachment context", async (t) => {
  const launch = fixture(t),
    marker = randomUUID();
  let answer;
  const f = await launch({
    notify: (e) => {
      if (e.event?.type !== "questionnaire.ask") return;
      const { request } = e.event.payload;
      const [step] = request.steps;
      answer = f.app.cli.replyQuestionnaire({
        name: "bunny",
        requestId: request.id,
        schemaVersion: request.schemaVersion,
        answers: [{ stepId: step.id, selectedOptionIds: [step.options[1].id] }],
      });
      return answer;
    },
    coordinate: (_, n) => {
      if (n === 1)
        return call("remember", {
          action: "add",
          type: "倾向",
          content: "测试标记 " + marker,
          basis: "用户原话",
          quote: "测试标记 " + marker,
        });
      if (n === 2)
        return call("ask_user", {
          steps: [
            {
              question: "选哪个？",
              options: [{ label: "LEFT" }, { label: "RIGHT" }],
            },
          ],
        });
      return reply("step " + n);
    },
  });
  assert.deepEqual(
    f.app.cron.listDefinitions({ agentName: "bunny" }).items,
    [],
  );
  const workspaceDir = join(f.workspace, "project");
  mkdirSync(workspaceDir);
  const project = await f.app.projects.create({
    displayName: "Project",
    workspaceDir,
  });
  assert.equal(project.workspaceDir, workspaceDir);
  const space = await f.app.worklines.create({
    name: "Assigned item",
    projects: [workspaceDir],
    goal: "test",
  });
  await f.send("测试标记 " + marker, { space });
  await until(() => f.finished() >= 2, "questionnaire response");
  assert.equal((await answer).injected, true);
  assert.equal(f.requests[2].source, "background");
  assert(JSON.stringify(f.requests[2].messages.at(-1)).includes("RIGHT"));
  assert((await f.app.memory.store.read())["MEMORY.md"].includes(marker));
  assert((await f.app.memory.renderBunnyMemory()).includes(marker));
  const filename = join(f.workspace, "fixture.txt");
  writeFileSync(filename, marker);
  await f.send("read file", { files: [filename] });
  assert(JSON.stringify(f.requests[3].messages.at(-1)).includes("fixture.txt"));
});

test("Two live profiles keep independent roots and histories", async (t) => {
  const launch = fixture(t);
  const profiles = await Promise.all(
    ["a", "b"].map(async (name) => {
      const marker = randomUUID();
      const f = await launch(
        { coordinate: () => reply("reply-" + marker) },
        name,
      );
      return { ...f, marker };
    }),
  );
  for (let i = 0; i < 2; i++)
    await Promise.all(profiles.map((f) => f.send("message " + i)));
  const [a, b] = profiles;
  assert.notEqual(a.app.root.mainSessionId, b.app.root.mainSessionId);
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const history = JSON.stringify(x.requests[1].messages);
    assert(history.includes("reply-" + x.marker));
    assert(!history.includes(y.marker));
    assert.equal(
      (await x.app.bunny.ensure()).bunny.homeDir,
      join(x.dataDir, "bunny"),
    );
  }
});

test("The provider cannot issue shell, worktree or computer-use actions", async (t) => {
  const launch = fixture(t);
  let attempts = 0;
  const f = await launch({
    coordinate: (_, n) => {
      attempts++;
      if (n === 4) throw new Error("local provider timeout");
      if (n === 5)
        return call("bunny_task_space_create", {
          name: "foreign",
          projects: [f.dataDir],
        });
      if (n === 6) return call("assignment_create", { project: f.dataDir });
      if (n === 7)
        return call("assignment_send", {
          attachments: [join(f.workspace, "unselected")],
        });
      if (n === 8)
        return call("assignment_create", {
          attachments: [join(f.workspace, "unselected")],
        });
      if (n === 1)
        return call("bash", {
          command: "touch " + join(f.workspace, "outside"),
        });
      return call(
        "assignment_create",
        n === 2 ? { worktree: true } : { computer_use: true },
      );
    },
  });
  await assert.rejects(f.send("one"), /不可用的工具/);
  await assert.rejects(f.send("two"), /工作树/);
  await assert.rejects(f.send("three"), /设备控制/);
  await assert.rejects(f.send("four"), /local provider timeout/);
  await assert.rejects(f.send("five"), /关联项目/);
  await assert.rejects(f.send("six"), /关联项目/);
  writeFileSync(join(f.workspace, "unselected"), "private fixture");
  await assert.rejects(f.send("seven"), /选择.*附件/);
  await assert.rejects(f.send("eight"), /选择.*附件/);
  assert.equal(attempts, 8);
  assert(!f.events.some((e) => e.event?.type === "session.llm_retry"));
  assert(!existsSync(join(f.workspace, "outside")));
  assert(
    !f.requests.some((r) =>
      r.tools.some((tool) => tool.function.name === "bash"),
    ),
  );
  assert(!f.events.some((e) => e.type === "task-started"));
});

test("Closing a host aborts a worker still waiting for an approval", async (t) => {
  const launch = fixture(t);
  let signal;
  const f = await launch({
    coordinate: async (_, n) => {
      if (n === 1)
        return call("bunny_task_space_create", {
          name: "pending",
          goal: "wait",
        });
      if (n === 2)
        return call("assignment_create", {
          space: (await f.app.cli.listBunnySpaces())[0].id,
          title: "pending",
          content: "hold",
          user_words: "wait",
          done_when: ["wait"],
        });
      return reply("queued");
    },
    executeTask: async (req) => {
      signal = req.signal;
      return new Promise(() => {});
    },
  });
  await f.send("wait");
  await until(() => signal, "pending approval");
  await f.app.close();
  assert(signal.aborted);
  assert(f.events.some((e) => e.type === "task-failed" && e.aborted));
  assert(!f.events.some((e) => e.type === "task-finished"));
});

test("Queued supplements retain their own user turns while the first worker waits for approval", async (t) => {
  const launch = fixture(t);
  const workers = [];
  let space, release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const f = await launch({
    coordinate: ({ opening }) => {
      if (!opening) return reply("accepted");
      if (!workers.length)
        return call("assignment_create", {
          space: space.id,
          title: "queued",
          content: "hold",
          user_words: "hold",
          done_when: ["finish"],
        });
      return call("assignment_send", {
        session_id: workers[0].sessionId,
        content: "follow up",
        reason: "supplement",
      });
    },
    executeTask: async (info) => {
      workers.push(info);
      await gate;
      info.signal.throwIfAborted();
      return "completed";
    },
  });
  space = await f.app.worklines.create({ name: "queued", goal: "test" });
  const first = await f.send("hold");
  await until(() => workers.length, "first worker");
  const second = await f.send("second");
  const third = await f.send("third");
  assert.equal(workers.length, 1);
  assert.equal(
    (await f.app.cli.listQueueMessages({ id: workers[0].sessionId }))
      .pendingCount,
    2,
  );
  release();
  await until(
    () => f.events.filter((e) => e.type === "task-finished").length === 3,
    "queued supplements",
  );
  assert.deepEqual(
    workers.map((w) => w.dispatchTurnId),
    [first.turnId, second.turnId, third.turnId],
  );
});

test("Offline dispatch skips the root model and deduplicates requests after a restart", async (t) => {
  const launch = fixture(t);
  const requestId = randomUUID(),
    executions = [],
    rounds = [];
  const options = {
    coordinate: (req) => {
      rounds.push(req);
      throw new Error("Unexpected model request");
    },
    executeTask: async (info) => {
      executions.push(info);
      return requestId;
    },
  };
  const f = await launch(options);
  const callerSessionId = f.app.root.mainSessionId;
  const space = await f.app.worklines.create({
    name: "offline",
    goal: "offline",
  });
  const input = {
    callerSessionId,
    callerTurnId: requestId,
    requestId,
    trigger: "user",
    space: space.id,
    title: "offline",
    content: requestId,
    userWords: requestId,
    reportBack: false,
  };
  const task = await f.app.assignments.createFromTool(input);
  assert.equal(task.reportBack, false);
  assert.equal((await f.app.assignments.createFromTool(input)).reused, true);
  await until(
    () =>
      f.events.some((e) => e.event?.payload?.assignment?.state === "completed"),
    "offline task completion",
  );
  assert.equal(executions[0].dispatchTurnId, requestId);
  await f.app.assignments.setCompletion({
    callerSessionId,
    sessionId: task.sessionId,
    state: "completed",
    by: "assigner",
    summary: requestId,
  });
  assert.equal((await f.app.cli.listBunnyOpenAssignments("bunny")).length, 0);
  await f.app.close();
  const g = await launch(options);
  const replay = await g.app.assignments.createFromTool(input);
  assert.equal(replay.reused, true);
  assert.equal(replay.sessionId, task.sessionId);
  assert.equal(executions.length, 1);
  assert.equal(rounds.length, 0);
});

test("V2 gives each synthetic reminder a separate turn during active chat, without retrying the user request", async (t) => {
  let arrive, resume;
  const started = new Promise((r) => (arrive = r)),
    gate = new Promise((r) => (resume = r));
  const { app, requests, send } = await fixture(t)({
    async coordinate(req) {
      if (req.opening) {
        arrive();
        await gate;
      }
      return reply("收到");
    },
  });
  const make = (cronId) => {
    const runId = randomUUID();
    return () =>
      app.cli.options.turnSystem.turns.steer({
        sessionId: app.root.mainSessionId,
        input: { text: cronId + "-only" },
        producerId: "cron:" + cronId,
        idempotencyKey: runId,
        provenance: {
          source: "cron",
          routingFingerprint: "cron:" + cronId + ":" + runId,
          sourceContext: { cronId, runId },
        },
      });
  };
  const first = make("weekly"),
    second = make("daily");
  const chat = send("chat-only");
  await started;
  const pending = Promise.all([first(), second()]);
  await delay(120);
  resume();
  await chat;
  const [one, two] = await pending;
  assert.equal(one.mode, "activated");
  assert.equal(two.mode, "activated");
  await Promise.all([one.completion, two.completion]);
  const receipts = [one.turnId, two.turnId, requests[0].turnId];
  assert.equal(new Set(receipts).size, 3);
  assert.equal(requests.filter((r) => r.userTurn).length, 1);
  assert.deepEqual(
    requests
      .slice(1)
      .map((r) => r.routine.request)
      .sort(),
    ["daily-only", "weekly-only"],
  );
  const replay = await first();
  assert.equal(replay.mode, "duplicate");
  assert.equal(replay.turnId, one.turnId);
  assert.equal(requests.length, 3);
});
