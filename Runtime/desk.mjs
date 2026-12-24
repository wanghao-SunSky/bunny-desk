import { routineTools, isRoutine } from "./routines.mjs";
import { visibleReferences } from "./library.mjs";
import { createKernel } from "./kernel-client.mjs";
import { round, scopedTranscript } from "./provider.mjs";
import { buildContext, memoryForTurn } from "./context.mjs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

export function connectDesk({
  home,
  state,
  save,
  routines,
  accept,
  findTask,
  closing,
  sendPreview,
  onAbort,
}) {
  const bySpace = (id) =>
    id && state.spaces.find((s) => s.id === id || s.nativeId === id);
  const turns = new Map(),
    dispatch = new Map(),
    running = new Map();
  const modelDir = join(home, "coordinator");
  let initialized;
  function flush() {
    if (!closing()) save();
  }
  function updateSpaces(spaces, bindings = {}) {
    for (const s of state.spaces)
      if (bindings[s.id]) {
        s.nativeId = bindings[s.id];
        delete s.changed;
      }
    for (const w of spaces) {
      let s =
        bySpace(w.id) ??
        state.spaces.find((x) => !x.nativeId && x.name === w.name);
      if (!s) {
        s = {
          id: w.id,
          name: w.name,
          goal: w.goal || "",
          time: w.updatedAt || Date.now(),
          files: [],
          project: "",
        };
        state.spaces.push(s);
      }
      s.nativeId = w.id;
      if (w.brief != null) s.brief = w.brief;
      if (w.folder) s.folder = w.folder;
      if (!s.changed) {
        s.name = w.name;
        s.goal = w.goal || "";
        s.time = Math.max(s.time, w.updatedAt || 0);
        if (w.projects?.length && !s.project) {
          s.projects = w.projects;
          s.project = w.projects[0];
        }
      }
    }
  }
  function phase(turnId, phase) {
    const pending = state.pending.find(
      (item) => item.key === turnId && !item.cancelled,
    );
    if (pending && phase !== pending.phase) {
      pending.phase = phase;
      flush();
    }
  }
  function source(turnId) {
    return (
      turns.get(turnId) ?? {
        conversation: state.engineChat || "main",
        tasks: [],
      }
    );
  }
  function addReply(event) {
    if (!event.text || state.messages.some((m) => m.id === event.id)) return;
    const turn = source(event.turnId);
    if (turn.signal?.aborted) return;
    const related = turn.tasks.map((id) => findTask(id)?.space).filter(Boolean);
    const s = turn.space || related[0];
    state.messages.push({
      id: event.id,
      role: "assistant",
      time: Date.now(),
      text: event.text,
      unread: true,
      conversation: turn.conversation,
      space: s,
      relatedSpaces: [...new Set(related)],
      taskIds: [...turn.tasks],
      source: {
        kind: "model",
        timings: turn.timings,
        usage: turn.usage,
        routineId: turn.routineId,
        model: turn.model,
        turn: event.turnId,
        providerTurn: turn.providerTurn,
        firstMs: turn.firstMs,
        totalMs: turn.totalMs,
        rounds: turn.rounds,
      },
    });
    sendPreview(event.turnId, "");
    flush();
  }
  function remember(id, details) {
    turns.set(id, details);
    if (turns.size > 128) turns.delete(turns.keys().next().value);
  }
  const closingTasks = new Set();
  function completeLocal(item) {
    if (
      item.reportBack !== false ||
      item.state !== "done" ||
      item.nativeState !== "completed" ||
      item.completion ||
      closingTasks.has(item.id)
    )
      return;
    closingTasks.add(item.id);
    const turn = item.turn;
    void kernel
      .request("complete", {
        id: item.id,
        state: "completed",
        summary: item.result.slice(0, 450),
      })
      .then((completion) => {
        if (item.turn === turn && completion) {
          item.completion = completion.state;
          flush();
        }
      })
      .catch((e) => {
        if (item.turn === turn) {
          item.stalled = e.message;
          flush();
        }
      })
      .finally(() => closingTasks.delete(item.id));
  }
  function question(request) {
    if (!request) {
      delete state.question;
      return;
    }
    const key = request.requester?.runId;
    const prior = state.questionOwners?.[request.id];
    const turn = turns.get(key);
    const message = state.messages.find((m) => m.id === key);
    const owner = prior ?? {
      conversation:
        turn?.conversation ||
        message?.conversation ||
        state.engineChat ||
        "main",
      space: turn?.space || message?.space,
      key: turn?.questionOrigin || key,
      tasks: turn?.tasks ?? [],
    };
    const owners = (state.questionOwners ??= {});
    owners[request.id] = owner;
    const subject =
      bySpace(owner.space)?.name ||
      state.messages.find((m) => m.id === owner.key)?.text.slice(0, 55);
    state.question = {
      ...request,
      conversation: owner.conversation,
      space: owner.space,
      subject,
    };
  }
  function bindAnswer(turn, answer) {
    const owner = state.questionOwners?.[answer.id];
    if (!owner) throw Error("无法找到提问的原始对话，已停止处理。");
    const selected = bySpace(owner.space);
    if (owner.space && !selected) throw Error("这个问题所属的事项已不可用。");
    const messages = state.messages.filter(
      (m) => (m.conversation || "main") === owner.conversation,
    );
    const original = messages.find((m) => m.id === owner.key);
    const tasks = state.tasks.filter(
      (t) => (t.conversation || "main") === owner.conversation,
    );
    const input = {
      text: answer.request,
      time: Date.now(),
      space: owner.space,
      files: original?.files ?? [],
    };
    const context = buildContext({ ...state, messages, tasks }, input);
    context.originalRequest = original?.text;
    context.selectedSpaceId = selected?.nativeId;
    context.projects =
      selected?.projects ?? [selected?.project].filter(Boolean);
    context.linkedFiles = visibleReferences(selected);
    Object.assign(turn, {
      conversation: owner.conversation,
      space: owner.space,
      questionOrigin: owner.key,
      files: input.files,
      tasks: [...owner.tasks],
      context,
      questionId: answer.id,
    });
  }
  function finishReport(turnId, error) {
    const turn = turns.get(turnId);
    if (!turn?.reportOrigin) return;
    for (const id of turn.tasks) {
      const t = findTask(id);
      if (!t?.returning) continue;
      delete t.returning;
      if (error) t.reportError = "执行结果已保留，向 Bunny 汇报失败。" + error;
      else delete t.reportError;
    }
  }
  function notify(event) {
    if (closing()) return;
    switch (event.type) {
      case "reply":
        return addReply(event);
      case "spaces":
        updateSpaces(event.spaces);
        flush();
        break;
      case "question":
        question(event.request);
        flush();
        break;
      case "assignment": {
        const item = findTask(event.sessionId);
        if (
          !item &&
          !dispatch.has(event.sessionId) &&
          event.state === "queued"
        ) {
          const key = state.pending.find((q) => !q.cancelled)?.key;
          if (key) dispatch.set(event.sessionId, key);
        }
        if (
          item &&
          (item.nativeState !== event.state ||
            item.completion !== event.completion ||
            item.stalled !== event.stalled)
        ) {
          Object.assign(item, {
            nativeState: event.state,
            completion: event.completion,
            stalled: event.stalled,
          });
          if (
            event.completion === "cancelled" ||
            event.completion === "taken_over"
          ) {
            if (running.has(item.id)) onAbort(item.id);
            item.state = event.completion;
            item.progress =
              item.state === "cancelled" ? "已取消" : "已转到新任务";
            item.finishedAt ??= Date.now();
            delete item.approvalTicket;
            delete item.returning;
            if (event.successor) {
              item.successor = event.successor;
              const next = findTask(event.successor);
              if (next) next.predecessor = item.id;
            }
          }
          completeLocal(item);
          flush();
        }
        break;
      }
      case "root": {
        if (event.phase === "session.start" && !turns.has(event.turnId)) {
          remember(event.turnId, {
            conversation: state.engineChat || "main",
            tasks: [],
            started: Date.now(),
            rounds: 0,
          });
          state.backgroundTurn = event.turnId;
          flush();
        } else if (
          event.phase !== "session.start" &&
          state.backgroundTurn === event.turnId
        ) {
          state.backgroundTurn = undefined;
          finishReport(
            event.turnId,
            event.phase === "session.finish" ? null : "汇报中断。",
          );
          const questionId = turns.get(event.turnId)?.questionId;
          if (questionId) delete state.questionOwners[questionId];
          flush();
        }
        break;
      }
      case "host-error": {
        if (
          !state.pending.some((p) => p.key === event.turnId) &&
          !findTask(event.sessionId)
        ) {
          finishReport(event.turnId, event.message);
          state.coordinatorError = event.message;
          flush();
        }
        break;
      }
    }
  }
  function bindReport(turn, report) {
    const items = report.items.map((row) => findTask(row.sessionId));
    const first = items[0];
    if (
      !first ||
      items.some(
        (t) =>
          !t ||
          t.conversation !== first.conversation ||
          t.space !== first.space,
      )
    )
      throw Error("无法确定任务回报的原始会话，已停止转交。");
    const selected = bySpace(first.space);
    if (
      !selected ||
      report.items.some(
        (row) => row.worklineId && row.worklineId !== selected.nativeId,
      )
    )
      throw Error("任务回报对应的事项已变化。");
    const input = {
      text: report.request,
      space: first.space,
      time: Date.now(),
      files: [],
    };
    const messages = state.messages.filter(
      (m) => (m.conversation || "main") === (first.conversation || "main"),
    );
    const context = buildContext({ ...state, messages }, input);
    context.selectedSpaceId = selected.nativeId;
    context.projects = selected.projects ?? [selected.project].filter(Boolean);
    context.tasks = items.map((t) => ({
      id: t.id,
      title: t.title,
      state: t.state,
      prompt: t.prompt,
      result: t.result.slice(0, 16000),
      files: t.files,
    }));
    context.assignmentReport = report.items;
    Object.assign(turn, {
      conversation: first.conversation || "main",
      space: first.space,
      tasks: items.map((t) => t.id),
      reportOrigin: first.id,
      settings: first.dispatchSettings ?? first.config,
      context,
    });
  }
  async function coordinate(info) {
    const { turnId } = info,
      turn = source(turnId);
    const signal = turn.signal
      ? AbortSignal.any([turn.signal, info.signal])
      : info.signal;
    signal.throwIfAborted();
    if (turn.signal?.aborted) throw Error("已停止");
    if (!turns.has(turnId)) remember(turnId, turn);
    if (info.answerTo && !turn.questionId) bindAnswer(turn, info.answerTo);
    if (info.report && !turn.reportOrigin) bindReport(turn, info.report);
    if (info.routine && !turn.routineId) {
      const owner = state.routineOwners?.[info.routine.id];
      if (!owner) throw Error("这个定时任务没有关联对话，请在设置中重新创建。");
      const selected = bySpace(owner.space);
      if (owner.space && !selected) throw Error("定时任务对应的事项不可用。");
      const messages = state.messages.filter(
        (m) => (m.conversation || "main") === owner.conversation,
      );
      const input = {
        text: info.routine.request,
        time: Date.now(),
        space: owner.space,
        files: [],
      };
      const context = buildContext(
        {
          ...state,
          messages,
          tasks: state.tasks.filter(
            (t) => t.conversation === owner.conversation,
          ),
        },
        input,
      );
      context.projects =
        selected?.projects ?? [selected?.project].filter(Boolean);
      context.selectedSpaceId = selected?.nativeId;
      Object.assign(turn, { ...owner, routineId: info.routine.id, context });
    }
    const settings = turn.settings ?? state.settings;
    const model = settings.coordinatorModel ?? settings.model;
    const visible = info.source !== "auxiliary";
    if (visible) {
      turn.model = model || "Codex";
      turn.rounds = (turn.rounds || 0) + 1;
      turn.started ??= Date.now();
      if (turn.rounds > 45)
        throw Error("本轮工具调用达到上限，请核对任务进展。");
      if (turn.rounds > 1) phase(turnId, "正在处理第 " + turn.rounds + " 轮");
    }
    const bound = bySpace(turn.space);
    if (info.userTurn || info.answerTo || info.report || info.routine) {
      turn.firstMessageCount ??= info.messages.length;
      info.messages = scopedTranscript(
        info.messages,
        turn.firstMessageCount,
        turn.context.request,
      );
      info.tools = info.tools.filter(
        (t) =>
          !["conversation_read", "conversation_search"].includes(
            t.function.name,
          ),
      );
      if (bound || info.routine)
        info.tools = info.tools.filter(
          (t) =>
            !["bunny_task_space_list", "bunny_task_space_create"].includes(
              t.function.name,
            ),
        );
    }
    if ((info.userTurn || info.answerTo) && !info.opening)
      info.tools = [...info.tools, ...routineTools];
    let response;
    for (let n = 0; n < 8; n++) {
      response = await round({
        ...info,
        signal,
        cwd: modelDir,
        settings,
        context: turn.context,
        onReceipt: visible
          ? (receipt) => {
              if (receipt.providerTurn) {
                turn.providerTurn = receipt.providerTurn;
                const timings = (turn.timings ??= []);
                timings.push({
                  id: receipt.providerTurn,
                  startedMs: Math.max(0, Date.now() - turn.started),
                });
              }
              if (receipt.usage) turn.usage = receipt.usage;
              const current = turn.timings?.at(-1);
              if (current && receipt.phase === "first")
                current.firstMs = Math.max(
                  0,
                  Date.now() - turn.started - current.startedMs,
                );
              if (current && receipt.phase === "completed")
                current.elapsedMs = Math.max(
                  0,
                  Date.now() - turn.started - current.startedMs,
                );
              if (receipt.model) turn.model = receipt.model;
            }
          : undefined,
        onUpdate: visible ? (text) => phase(turnId, text) : undefined,
        onPreview: info.userTurn
          ? (text) => {
              if (signal.aborted || closing()) return;
              turn.firstMs ??= Date.now() - turn.started;
              if (text) phase(turnId, "正在回复");
              sendPreview(turnId, text);
            }
          : undefined,
      });
      if (response.name === "tool_search" && response.arguments.regex)
        throw Error("可按工具名称查询。");
      if (!isRoutine(response.name)) break;
      if (n === 7) throw Error("这次定时操作已达到上限。");
      let result;
      try {
        result = await routines.apply(response, turn, signal);
      } catch (error) {
        signal.throwIfAborted();
        result = { error: error.message };
      }
      signal.throwIfAborted();
      const id = "call_" + randomUUID();
      info.messages = [
        ...info.messages,
        {
          role: "assistant",
          content: "",
          tool_calls: [
            {
              id,
              type: "function",
              function: {
                name: response.name,
                arguments: JSON.stringify(response.arguments),
              },
            },
          ],
        },
        { role: "tool", tool_call_id: id, content: JSON.stringify(result) },
      ];
      turn.rounds++;
      if (turn.rounds > 45) throw Error("本轮工具调用达到上限。");
    }
    if (visible) turn.totalMs = Date.now() - turn.started;
    if (info.userTurn && response.name !== "send_to_user")
      sendPreview(turnId, "");
    for (const call of Array.isArray(response) ? response : [response]) {
      if (bound) {
        const args = call.arguments ?? {};
        const ids = [
          args.session_id,
          ...(Array.isArray(args.items)
            ? args.items.map((item) => item.session_id)
            : []),
        ].filter(Boolean);
        if (
          call.name?.startsWith("assignment_") &&
          call.name !== "assignment_create" &&
          ids.some((id) => findTask(id)?.space !== bound.id)
        )
          throw Error("目标任务不在当前事项，已停止转交。");
        if (call.name?.startsWith("bunny_task_space_")) {
          if (
            args.projects &&
            (!Array.isArray(args.projects) ||
              args.projects.some(
                (dir) =>
                  ![bound.project, ...(bound.projects || [])].includes(dir),
              ))
          )
            throw Error("目标目录未关联至当前事项。");
          for (const key of ["space_id", "workline_id", "space", "id"])
            if (args[key] && args[key] !== bound.nativeId)
              throw Error("只能访问当前选中的事项。");
        }
      }
      if (call.name === "assignment_create") {
        const args = call.arguments;
        const chosen = bySpace(turn.space);
        if (chosen?.nativeId) {
          if (
            args.space &&
            ![chosen.id, chosen.nativeId, chosen.name].includes(args.space)
          )
            throw Error("目标事项与当前任务不一致，已停止转交。");
          args.space = chosen.nativeId;
        }
        if (chosen) {
          if (
            args.project &&
            ![chosen.project, ...(chosen.projects || [])].includes(args.project)
          )
            throw Error("目标目录未关联至当前事项。");
          args.project = args.project || chosen.project || undefined;
        }
        const projects = new Set(
          [
            settings.directory,
            ...state.spaces.flatMap((s) => [s.project, ...(s.projects || [])]),
          ].filter(Boolean),
        );
        if (args.project && !projects.has(args.project))
          throw Error("请先将该项目关联到事项。");
      }
      if (info.report || info.routine || info.answerTo) {
        call.desktopScope = {
          space: bound?.nativeId,
          allowedProjects: turn.context.projects,
          allowedFiles: info.answerTo
            ? [...(turn.files ?? []), ...turn.context.linkedFiles]
            : [],
        };
      }
    }
    return response;
  }
  async function executeTask(info) {
    const turnId = info.dispatchTurnId ?? dispatch.get(info.sessionId);
    dispatch.delete(info.sessionId);
    let turn = source(turnId);
    const existing = findTask(info.sessionId);
    let s = bySpace(info.spaceId) || bySpace(turn.space);
    if (
      turn.space &&
      ((s && s.id !== turn.space) ||
        (existing && existing.space !== turn.space))
    )
      throw Error("无法将当前事项的资料转交给另一事项。");
    if (!s && info.spaceId) {
      const data = await kernel.request("ready");
      updateSpaces(data.spaces);
      s = bySpace(info.spaceId);
    }
    if (!s) {
      s = {
        id: info.spaceId || randomUUID(),
        name: info.title || "任务",
        goal: info.assignment.goal || "",
        files: [],
        project: "",
        time: Date.now(),
      };
      state.spaces.push(s);
    }
    const original = state.messages.find((m) => m.id === turnId);
    const parent = turn.reportOrigin && findTask(turn.reportOrigin);
    const conversation = existing?.conversation || turn.conversation || "main";
    const requestId =
      turn.retry && existing
        ? existing.requestId
        : (parent?.requestId ?? turnId ?? existing?.requestId);
    await kernel.request(
      "scope",
      {
        id: info.sessionId,
        key: JSON.stringify([conversation, s.id, requestId]),
      },
      info.signal,
    );
    if (!turn.tasks.includes(info.sessionId)) turn.tasks.push(info.sessionId);
    if (original) {
      original.space ??= s.id;
      original.taskIds = [...turn.tasks];
      original.relatedSpaces = [
        ...new Set([...(original.relatedSpaces || []), s.id]),
      ];
      for (const m of state.messages)
        if (m.source?.turn === turnId) {
          m.taskIds = [...turn.tasks];
          m.relatedSpaces = original.relatedSpaces;
          m.space ||= s.id;
        }
    }
    if (turn.signal?.aborted || info.signal.aborted) throw Error("已停止");
    if (running.has(info.sessionId)) throw Error("任务正在执行。");
    const id = info.sessionId;
    return new Promise((resolve, reject) => {
      const abort = () => {
        if (running.get(id)?.turnId !== info.turnId) return;
        running.delete(id);
        onAbort(id);
        reject(Error("任务已停止。"));
      };
      const finish = (error, out) => {
        info.signal.removeEventListener("abort", abort);
        running.delete(id);
        if (error) reject(error);
        else resolve(out);
      };
      running.set(id, { turnId: info.turnId, finish });
      info.signal.addEventListener("abort", abort, { once: true });
      try {
        accept(info, s, {
          predecessor: turn.predecessor,
          retry: turn.retry,
          key: requestId,
          conversation,
          settings: turn.settings,
          background: !!parent,
          routine: !!turn.routineId,
          files: original?.files ?? turn.files ?? [],
        });
        turn.accepted?.();
      } catch (error) {
        turn.accepted?.(error);
        finish(error);
      }
    });
  }
  const kernel = createKernel(home, { coordinate, executeTask, notify });
  function ready() {
    return (initialized ??= kernel
      .request("ready")
      .then((data) => {
        updateSpaces(data.spaces);
        state.engineRoot = data.root.mainSessionId;
        flush();
      })
      .catch((err) => {
        initialized = null;
        throw err;
      }));
  }
  async function sync() {
    await ready();
    const spaces = state.spaces.filter((s) => s.changed || !s.nativeId);
    if (!spaces.length) return;
    const result = await kernel.request("spaces", { spaces });
    updateSpaces(result.spaces, result.bindings);
  }
  async function send(input, signal) {
    const turnId = input.key;
    phase(turnId, "正在连接 Bunny");
    await sync();
    signal.throwIfAborted();
    if (state.engineChat && state.engineChat !== input.conversation) {
      await kernel.request("new", {}, signal);
    }
    state.engineChat = input.conversation;
    const current = state.messages.filter(
      (m) => (m.conversation || "main") === input.conversation,
    );
    const context = buildContext({ ...state, messages: current }, input);
    if (input.space) {
      const selected = bySpace(input.space);
      context.linkedFiles = visibleReferences(selected);
      context.projects =
        selected.projects ?? [selected.project].filter(Boolean);
      context.tasks = state.tasks
        .filter((t) => t.space === input.space)
        .slice(-20)
        .map((t) => ({ id: t.id, title: t.title, state: t.state }));
    }
    if (input.quoteId) {
      const quote = current.find((m) => m.id === input.quoteId);
      if (quote)
        context.quote = {
          role: quote.role,
          content: quote.text.slice(0, 8000),
          files: quote.files,
        };
    }
    const legacy = await memoryForTurn(modelDir, input, signal);
    if (legacy.memory) context.memory = legacy.memory;
    if (input.space) context.selectedSpaceId = bySpace(input.space)?.nativeId;
    remember(turnId, {
      conversation: input.conversation,
      space: input.space,
      started: input.time,
      signal,
      context,
      settings: structuredClone(input.settings ?? state.settings),
      tasks: [],
      rounds: 0,
    });
    state.coordinatorError = undefined;
    input.submitted = true;
    phase(turnId, "正在等待模型回复");
    await kernel.request(
      "send",
      {
        text: input.text,
        turnId,
        space: context.selectedSpaceId,
        files: input.files,
        allowedFiles: visibleReferences(bySpace(input.space)),
        allowedProjects: input.space
          ? context.projects
          : [
              state.settings.directory,
              ...state.spaces.flatMap((s) => s.projects || [s.project]),
            ].filter(Boolean),
      },
      signal,
    );
  }
  async function follow(task, text, files, turnId, retry = false) {
    await sync();
    const turn = {
      conversation: task.conversation,
      space: task.space,
      started: Date.now(),
      tasks: [task.id],
      files,
      retry,
      rounds: 0,
    };
    remember(turnId, turn);
    const accepted = new Promise((resolve) => {
      turn.accepted = resolve;
    });
    const signal = AbortSignal.timeout(15000);
    const timeout = () => turn.accepted(Error("Bunny 尚未确认接收。"));
    signal.addEventListener("abort", timeout, { once: true });
    void kernel
      .request("sendTask", { sessionId: task.id, text, files, turnId })
      .then(
        () => turn.accepted?.(Error("本轮未开始执行。")),
        (error) => turn.accepted?.(error),
      );
    try {
      const failure = await accepted;
      if (failure) throw failure;
    } finally {
      signal.removeEventListener("abort", timeout);
      delete turn.accepted;
    }
  }
  async function direct(input, brief, signal) {
    let space = bySpace(input.space);
    const base = brief.slice(0, 18).trim();
    if (!space) {
      let name = base,
        counter = 2;
      while (state.spaces.some((s) => s.name === name))
        name = base + " (" + counter++ + ")";
      space = {
        id: randomUUID(),
        name,
        goal: brief.slice(0, 1800),
        project: state.settings.directory || "",
        files: [],
        time: Date.now(),
      };
      state.spaces.push(space);
    }
    input.space = space.id;
    await sync();
    signal.throwIfAborted();
    const turn = {
      conversation: input.conversation,
      space: space.id,
      started: input.time,
      signal,
      tasks: [],
      rounds: 0,
      settings: input.settings,
      predecessor: input.predecessor,
      files: input.files,
      retry: input.retry,
    };
    remember(input.key, turn);
    input.submitted = true;
    const accepted = new Promise((resolve) => {
      turn.accepted = resolve;
    });
    const { id } = await kernel.request(
      "direct",
      {
        key: input.key,
        space: space.nativeId,
        text: brief,
        title: brief.slice(0, 27),
        files: input.files,
        project: space.project || state.settings.directory,
      },
      signal,
    );
    if (findTask(id)) {
      delete turn.accepted;
      return;
    }
    let timeout;
    const abort = () => turn.accepted(Error("已停止"));
    signal.addEventListener("abort", abort, { once: true });
    try {
      signal.throwIfAborted();
      timeout = setTimeout(
        () => turn.accepted(Error("Bunny 尚未接收任务，请查看执行记录。")),
        15000,
      );
      const failure = await accepted;
      if (failure) throw failure;
    } finally {
      signal.removeEventListener("abort", abort);
      clearTimeout(timeout);
      delete turn.accepted;
    }
  }
  return {
    send,
    follow,
    ready,
    sync,
    direct,
    request: kernel.request,
    close: kernel.close,
    finish(id, error, output) {
      running.get(id)?.finish(error, output);
    },
    awaiting(id) {
      return running.has(id);
    },
  };
}
