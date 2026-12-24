import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { mkdirSync, realpathSync, statSync } from "node:fs";
import { basename, extname, isAbsolute } from "node:path";

// This address has no listener. The embedded provider calls the in-process fetch
// adapter, and the bundle disables the upstream fallback network transport.
const endpoint = "http://127.0.0.1:1/v1";
const providerId = "custom_provider:desk";
const coordinatorModel = { providerId, modelId: "coordinator" };
const workerModel = { providerId, modelId: "worker" };
const toolNames = new Set([
  "bunny_task_space_list",
  "bunny_task_space_get",
  "bunny_task_space_create",
  "bunny_task_space_update",
  "bunny_task_space_context_read",
  "bunny_task_space_context_write",
  "assignment_create",
  "assignment_send",
  "assignment_summary",
  "assignment_cancel",
  "assignment_stop",
  "assignment_claim_verdict",
  "ask_user",
  "send_to_user",
  "conversation_search",
  "conversation_read",
  "working_state",
  "tool_search",
  "remember",
]);

function localConfig(resolveConfigFromRaw, dataDir) {
  const limit = { context: 131072, output: 8192 };
  const config = resolveConfigFromRaw(
    {
      defaultModel: providerId + "/worker",
      custom_provider: {
        desk: {
          name: "Bunny Desk",
          kind: "custom",
          enabled: true,
          api: "openai-completions",
          options: { apiKey: "local", baseURL: endpoint, authMode: "api-key" },
          models: { coordinator: { limit }, worker: { limit } },
        },
      },
      bunny: { enabled: true, memory: { enabled: true }, helperAgents: false },
      memory: { enabled: false },
      beta: { ptc: false, mcodeTools: false },
      promptSuggestion: { enabled: false },
      smartCleanup: { enabled: false },
      permissionMode: "default",
    },
    dataDir,
  );
  if (
    config.defaultModel !== providerId + "/worker" ||
    !config.custom_provider?.desk?.enabled
  )
    throw new Error("Bunny 本地模型配置不可用。");
  return config;
}

function toolReply(answer, tools) {
  const calls = Array.isArray(answer) ? answer : [answer];
  if (!calls.length) throw new Error("Bunny 未返回工具调用。");
  const offered = new Set(tools.map((tool) => tool.function.name));
  return {
    role: "assistant",
    tool_calls: calls.map((call, index) => {
      const name = call?.name;
      if (!toolNames.has(name) || !offered.has(name))
        throw new Error("Bunny 请求了不可用的工具。");
      const args =
        typeof call.arguments === "string"
          ? JSON.parse(call.arguments)
          : (call.arguments ?? {});
      if (!args || typeof args !== "object" || Array.isArray(args))
        throw new Error("工具参数格式无效。");
      if (
        (name === "assignment_create" || name === "assignment_send") &&
        ((args.worktree != null && args.worktree !== false) ||
          (args.computer_use != null && args.computer_use !== false))
      )
        throw new Error("任务不能直接启用工作树或设备控制。");
      return {
        id: "call_" + randomUUID(),
        type: "function",
        index,
        function: { name, arguments: JSON.stringify(args) },
      };
    }),
  };
}

function contentReply(content) {
  if (typeof content !== "string" || !content.trim())
    throw new Error("模型返回了空内容。");
  return { role: "assistant", content };
}

function completion({ model, stream }, message) {
  const meta = {
    id: "desk-" + randomUUID(),
    model,
    created: Math.floor(Date.now() / 1000),
  };
  const finish_reason = message.tool_calls ? "tool_calls" : "stop";
  if (!stream)
    return Response.json({
      ...meta,
      object: "chat.completion",
      choices: [{ index: 0, message, finish_reason }],
    });
  const chunk = (delta, reason) =>
    "data: " +
    JSON.stringify({
      ...meta,
      object: "chat.completion.chunk",
      choices: [{ index: 0, delta, finish_reason: reason }],
    }) +
    "\n\n";
  return new Response(
    chunk(message, null) + chunk({}, finish_reason) + "data: [DONE]\n\n",
    { headers: { "Content-Type": "text/event-stream" } },
  );
}

const mimeByExtension = {
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};
function attachment(input) {
  const filePath = realpathSync(
    typeof input === "string" ? input : (input.filePath ?? input.path),
  );
  const stat = statSync(filePath);
  if (!stat.isFile()) throw new Error("附件必须是文件。");
  const mimeType =
    input.mimeType ??
    mimeByExtension[extname(filePath).toLowerCase()] ??
    "application/octet-stream";
  return {
    meta: {
      attachmentType: mimeType.startsWith("image/") ? "image" : "file",
      fileName: basename(filePath),
      sizeBytes: stat.size,
      mimeType,
    },
    local: { filePath },
  };
}

function errorMessage(error) {
  return String(error?.message || error || "Bunny 运行失败。")
    .replace(/(bearer\s+|sk-|key=|token=)\S+/gi, "[已隐藏]")
    .slice(0, 440);
}

async function currentTask(cli, sessionId, turnId) {
  const { messages = [] } = await cli.getMessages({
    id: sessionId,
    limit: 100,
  });
  const user = messages.filter((m) => m.turnId === turnId && m.role === "user");
  const task = user
    .map((m) => m.msgContent)
    .filter(Boolean)
    .join("\n\n");
  if (!task.trim()) throw new Error("任务会话缺少本轮指令。");
  return { task, files: user.flatMap((m) => m.attachments ?? []) };
}

// The open-source owner binds V2's prepareAssignment but delegates sendSession
// to the legacy synchronous adapter. It drops follow-up files and never records
// the caller's turn. Bind the V2 admission path through the owner's own proxy.
function bindFollowUps(api) {
  const bound = api.boundAssignmentTools;
  const ingress = api.runtimeConversation?.ingress;
  if (!bound?.prepareAssignment || !ingress?.submit)
    throw new Error("官方任务续接接口不可用。");
  api.bindAssignmentTools({
    ...bound,
    async sendSession(input, signal) {
      if (
        !input.reason ||
        (input.source && input.source !== "local") ||
        input.computerUse
      )
        throw new Error("只能继续本地派发任务。");
      signal?.throwIfAborted();
      const attachments = [...new Set(input.attachments ?? [])].map((path) => {
        const { meta, local } = attachment(path);
        return {
          type: meta.attachmentType,
          filePath: local.filePath,
          fileName: meta.fileName,
          mimeType: meta.mimeType,
        };
      });
      const prepared = await bound.prepareAssignment(input, signal);
      let accepted;
      try {
        signal?.throwIfAborted();
        // A submitted CLI run is immutable. Queue a supplement behind it.
        accepted = await ingress.submit({
          sessionId: input.sessionId,
          source: "communication",
          allowQueue: true,
          message: {
            content: input.content,
            attachments,
            origin: {
              ...prepared.origin,
              assignment: {
                ...prepared.origin.assignment,
                dispatchTurnId: input.callerTurnId,
              },
            },
          },
        });
      } catch (error) {
        await prepared.rollback();
        throw error;
      }
      prepared.admitted();
      const { turnId, mode, queue } = accepted;
      return {
        sessionId: input.sessionId,
        turnId,
        mode,
        queue,
        status: "accepted",
        note: "任务会话已接收补充要求。",
      };
    },
  });
}

// Two supplements may queue behind one approval and be assigned fresh turn
// IDs on admission. Their durable message origin identifies the exact caller.
// Initial dispatches record the same link in the opening event instead.
async function originatingTurn(repositories, sessionId, turnId) {
  const messages = await repositories.messages.listTurn(sessionId, turnId);
  const item = messages.find(
    (m) => m.role === "user" && m.source === "communication",
  );
  const origin = item?.sourceContext?.origin?.assignment;
  if (origin?.via === "send" && origin.dispatchTurnId)
    return origin.dispatchTurnId;
  const [opened] = await repositories.assignmentTasks.listEvents({
    sessionId,
    types: ["task.opened"],
    limit: 1,
  });
  return opened?.payload.dispatchTurnId;
}

// A space's linked directories enter the upstream project catalog. Only the
// desktop can authorize new paths. For dispatch, accept the user's originals
// and the copies the engine made when it admitted this turn.
async function checkPaths(cli, message, current, workspace) {
  for (const { function: definition } of message.tool_calls) {
    const { name } = definition;
    const space =
      name === "bunny_task_space_create" || name === "bunny_task_space_update";
    const dispatch = name === "assignment_create" || name === "assignment_send";
    if (!space && !dispatch) continue;
    const args = JSON.parse(definition.arguments);
    const projects = space
      ? args.projects
      : args.project != null
        ? [args.project]
        : undefined;
    if (projects != null) {
      if (!Array.isArray(projects)) throw new Error("项目列表格式无效。");
      const allowed = new Set(current?.allowedProjects ?? []);
      if (!current?.space) allowed.add(workspace);
      if (projects.some((project) => !allowed.has(project)))
        throw new Error("请先在桌面端关联项目目录。");
    }
    if (dispatch && args.attachments != null) {
      if (!Array.isArray(args.attachments))
        throw new Error("附件列表格式无效。");
      const allowed = new Set(current?.allowedFiles);
      if (current && args.attachments.some((path) => !allowed.has(path))) {
        const { files } = await currentTask(cli, current.id, current.turnId);
        for (const item of files)
          if (item.local?.filePath) allowed.add(item.local.filePath);
      }
      if (args.attachments.some((path) => !allowed.has(path)))
        throw new Error("请在本轮选择要移交的附件。");
    }
  }
}

// A pending approval can outlive an upstream turn. Always release that turn
// on stop, even if a host callback has not settled its approval promise yet.
async function untilCancelled(signal, run) {
  signal.throwIfAborted();
  let cancel;
  const stopped = new Promise((_, reject) => {
    cancel = () => reject(signal.reason);
    signal.addEventListener("abort", cancel, { once: true });
  });
  try {
    return await Promise.race([run(), stopped]);
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}

// Only bootstrap temporarily selects a default upstream profile. Serialize
// overlapping opens so neither host can observe the other's environment.
let boot = Promise.resolve();

// V2 normally steers reminders into the active root turn. Desktop chats can
// have different owners. Reject that merge before the engine writes a receipt,
// then retry the original idempotency key when a distinct turn can start.
function separateReminders(cli, signal) {
  const turns = cli.options.turnSystem.turns;
  const steer = turns.steer.bind(turns);
  const busy = new Error("A reminder requires a separate turn");
  let tail = Promise.resolve();
  turns.steer = (input) => {
    if (input.provenance?.source !== "cron") return steer(input);
    const guarded = {
      ...input,
      preDelivery: {
        ...input.preDelivery,
        async accept(target) {
          if (target.mode === "steered") throw busy;
          await input.preDelivery?.accept(target);
        },
      },
    };
    const submit = async () => {
      for (;;) {
        signal.throwIfAborted();
        try {
          return await steer(guarded);
        } catch (error) {
          if (error !== busy) throw error;
          do {
            await delay(60, undefined, { signal });
          } while (await cli.getActiveTurn(input.sessionId));
        }
      }
    };
    const receipt = tail.then(submit);
    tail = receipt.then(
      () => {},
      () => {},
    );
    return receipt;
  };
}

export async function openBunny({
  dataDir,
  workspace,
  coordinate,
  executeTask,
  notify = () => {},
}) {
  if (typeof coordinate !== "function" || typeof executeTask !== "function")
    throw new TypeError("Bunny 需要本地协调器和执行器。");
  if (!isAbsolute(dataDir) || !isAbsolute(workspace))
    throw new TypeError("请提供绝对目录。");
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  dataDir = realpathSync(dataDir);
  workspace = realpathSync(workspace);
  if (!statSync(workspace).isDirectory())
    throw new TypeError("项目目录不可用。");

  const lifecycle = new AbortController();
  const inFlight = new Map();
  const executions = new Map();
  let host, cli, root, closePromise, watch;
  const emit = (event) => {
    try {
      Promise.resolve(notify(event)).catch(() => {});
    } catch {}
  };
  const deliverError = (error, fields = {}) =>
    emit({ type: "error", ...fields, message: errorMessage(error) });
  const rememberExecution = (key, run) => {
    const found = executions.get(key);
    if (found) return found.promise;
    const row = { promise: Promise.resolve().then(run), settled: false };
    executions.set(key, row);
    const settled = () => {
      row.settled = true;
      for (const [id, item] of executions) {
        if (executions.size <= 64) break;
        if (item.settled) executions.delete(id);
      }
    };
    row.promise.then(settled, settled);
    return row.promise;
  };
  const worker = async (context) => {
    const { sessionId, turnId, signal, session } = context;
    const fields = { sessionId, turnId };
    try {
      const assigner = await cli.getDispatchedTaskAssigner(sessionId);
      if (!assigner || !turnId || !session.workspaceDir)
        throw new Error("执行请求缺少 Bunny 派发记录。");
      const { session: owner } = await cli.getSession({ id: assigner });
      if (owner?.agentName !== "bunny")
        throw new Error("执行请求的派发者无效。");
      const repositories = cli.options.sessionSystem.repositories;
      const record = await repositories.assignmentTasks.get(sessionId);
      if (!record || record.completion || record.assignerSessionId !== assigner)
        throw new Error("任务已关闭或派发记录已变更。");
      const direct = inFlight.get(turnId)?.id === sessionId;
      const dispatchTurnId = direct
        ? turnId
        : await originatingTurn(repositories, sessionId, turnId);
      const instruction = await currentTask(cli, sessionId, turnId);
      const location = realpathSync(session.workspaceDir);
      signal.throwIfAborted();
      emit({
        type: "task-started",
        ...fields,
        workspace: location,
        title: session.title,
      });
      const result = await untilCancelled(signal, () =>
        executeTask({
          ...context,
          ...instruction,
          workspace: location,
          title: session.title,
          assignerSessionId: assigner,
          direct,
          dispatchTurnId,
          assignment: record,
          spaceId: cli.options.worklines.sessionSpace(sessionId),
        }),
      );
      signal.throwIfAborted();
      const message = contentReply(result);
      emit({ type: "task-finished", ...fields });
      return message;
    } catch (error) {
      emit({
        type: "task-failed",
        ...fields,
        message: errorMessage(error),
        aborted: signal.aborted,
      });
      throw error;
    }
  };

  const fetchImpl = async (input, init) => {
    const request = new Request(input, init);
    if (
      request.url !== endpoint + "/chat/completions" ||
      request.method !== "POST"
    )
      throw new Error("Bunny Desk 禁止外部请求。");
    const sessionId = request.headers.get("x-mavis-session-id") ?? "";
    let turnId;
    try {
      const body = await request.json();
      if (
        !["worker", "coordinator"].includes(body.model) ||
        !Array.isArray(body.messages)
      )
        throw new Error("本地模型请求无效。");
      const { messages } = body;
      const active = sessionId && (await cli.getActiveTurn(sessionId));
      turnId = active?.turnId;
      const candidate = inFlight.get(turnId);
      const current = candidate?.id === sessionId ? candidate : undefined;
      const signal = AbortSignal.any([
        request.signal,
        lifecycle.signal,
        ...(current?.signal ? [current.signal] : []),
      ]);
      signal.throwIfAborted();
      const ctx = { sessionId, turnId, messages, signal };
      let message;
      if (!body.tools?.length) {
        const answer = await untilCancelled(signal, () =>
          coordinate({
            ...ctx,
            tools: [],
            opening: false,
            userTurn: false,
            source: "auxiliary",
            onPreview: () => {},
          }),
        );
        message = contentReply(answer?.content);
      } else {
        if (!sessionId || !turnId || !active?.locallyOwned)
          throw new Error("找不到本地运行中的会话。");
        const { session } = await cli.getSession({ id: sessionId });
        if (!session || session.archived) throw new Error("会话不可用。");
        if (session.agentName === "bunny") {
          const tools = body.tools.filter((tool) =>
            toolNames.has(tool.function?.name),
          );
          if (!tools.length) throw new Error("本轮没有可用的 Bunny 工具。");
          const onPreview = (text) => {
            if (current && !signal.aborted) current.onPreview?.(text);
          };
          const userTurn = !!current && sessionId === root?.mainSessionId;
          const opening = userTurn && current.calls++ === 0;
          let report, routine, answerTo;
          {
            const rows =
              await cli.options.sessionSystem.repositories.messages.listTurn(
                sessionId,
                turnId,
              );
            const reports = rows
              .filter(
                (row) => row.role === "user" && row.source === "communication",
              )
              .flatMap(
                (row) =>
                  row.sourceContext?.origin?.assignmentReport?.items ?? [],
              );
            const reminders = rows.filter((row) => row.source === "cron");
            const wake = reminders[0];
            if (
              wake &&
              (!wake.sourceContext?.cronId ||
                reminders.length > 1 ||
                rows.some(
                  (row) => row.role === "user" && row.source !== "cron",
                ))
            )
              throw Error("定时任务无法与其他对话合并处理。");
            const questionnaire = rows.find(
              (row) =>
                row.source === "questionnaire" &&
                row.sourceContext?.origin?.kind === "questionnaire-response",
            );
            if (questionnaire)
              answerTo = {
                id: questionnaire.sourceContext.origin.requestId,
                request: (await currentTask(cli, sessionId, turnId)).task,
              };
            if (wake)
              routine = {
                id: wake.sourceContext.cronId,
                request: (await currentTask(cli, sessionId, turnId)).task,
              };
            if (reports.length)
              report = {
                items: reports,
                request: (await currentTask(cli, sessionId, turnId)).task,
              };
          }
          const answer = await untilCancelled(signal, () =>
            coordinate({
              ...ctx,
              tools,
              onPreview,
              opening,
              report,
              routine,
              answerTo,
              userTurn,
              source: userTurn ? "user" : "background",
            }),
          );
          signal.throwIfAborted();
          message = toolReply(answer, tools);
          const scope = (Array.isArray(answer) ? answer[0] : answer)
            .desktopScope;
          const approval =
            (report || routine || answerTo) && scope
              ? { ...scope, id: sessionId, turnId }
              : current;
          await checkPaths(cli, message, approval, workspace);
        } else {
          message = await rememberExecution(sessionId + "/" + turnId, () =>
            worker({ ...ctx, session }),
          );
        }
      }
      signal.throwIfAborted();
      return completion(body, message);
    } catch (error) {
      const entry = inFlight.get(turnId);
      if (entry?.id === sessionId) entry.failure ??= error;
      if (!lifecycle.signal.aborted && !request.signal.aborted)
        deliverError(error, { sessionId, turnId });
      // The upstream custom-provider policy can resend 400s, including an
      // entire turn after compaction. Report local errors directly above and
      // give the transport a terminal rejection with no CLI text to reclassify.
      return Response.json(
        {
          error: {
            type: "invalid_request_error",
            code: "desk_local_error",
            message: "本地操作未获准。",
          },
        },
        { status: 403, headers: { "x-should-retry": "false" } },
      );
    }
  };

  // An answer accepted before ask_user finishes can arrive while the original
  // turn still owns the session. Drain that existing receipt after it yields.
  const answered = new Set();
  const drainAnswer = async (id) => {
    await delay(25, undefined, { signal: lifecycle.signal });
    if (!answered.has(id) || (await cli.getActiveTurn(id))) return;
    const queue = await cli.listQueueMessages({ id });
    if (!queue.paused && queue.pendingCount > 0) {
      const opened = await cli.resumeSession({ id, drainQueued: true });
      if (!opened.ok) throw new Error(opened.body.message);
      await opened.source[Symbol.asyncIterator]?.().return?.();
    }
    answered.delete(id);
  };

  // Configuration code in the upstream bundle also reads the default profile
  // when it constructs its compatibility shell, before calling configGetter.
  const queuedBoot = boot;
  let releaseBoot;
  boot = new Promise((resolve) => {
    releaseBoot = resolve;
  });
  await queuedBoot;
  const previous = {
    MINIMAX_DATA_DIR: process.env.MINIMAX_DATA_DIR,
    MAVIS_DATA_DIR: process.env.MAVIS_DATA_DIR,
    LOG_LEVEL: process.env.LOG_LEVEL,
  };
  Object.assign(process.env, {
    MINIMAX_DATA_DIR: dataDir,
    MAVIS_DATA_DIR: dataDir,
    LOG_LEVEL: "silent",
  });
  let access;
  try {
    const {
      createLocalRuntimeHostV2,
      resolveConfigFromRaw,
      TuiConversationAccess,
      configureLocalRuntimeLogging,
    } = await import("./upstream/bunny/engine.mjs");
    configureLocalRuntimeLogging({
      loggerOptions: { level: "silent", destination: process.stderr },
    });
    const config = localConfig(resolveConfigFromRaw, dataDir);
    host = await createLocalRuntimeHostV2({
      dataDir,
      defaultWorkspaceDir: workspace,
      appVersion: "0.8.5",
      runtimeOwnerKind: "electron",
      runtimeMode: "clean",
      legacyOpencodeEnabled: false,
      enableLiveMcp: false,
      capabilities: { electronHost: true },
      configGetter: () => config,
      configSource: "explicit",
      fetchImpl,
      authContextGetter: () => undefined,
      promptMode: "coding",
      promptSuggestionSurface: false,
      diagnosticUploadsEnabled: false,
      cronConsumerEnabled: true,
    });
    cli = host.cliService;
    separateReminders(cli, lifecycle.signal);
    if (!cli?.options?.assignments || !cli.options.bunny)
      throw new Error("无法初始化官方 Bunny。");
    watch = (async () => {
      for await (const event of cli.watchEvents(lifecycle.signal)) {
        if (lifecycle.signal.aborted) return;
        const { payload = {} } = event;
        const sessionId =
          payload.sessionId ?? payload.assignment?.session?.sessionId;
        const turnId = payload.turnId;
        emit({ type: "activity", event, sessionId, turnId });
        if (
          event.type === "questionnaire.dismiss" &&
          payload.status === "answered"
        )
          answered.add(sessionId);
        if (
          answered.has(sessionId) &&
          (event.type === "questionnaire.dismiss" ||
            event.type === "session.finish")
        )
          void drainAnswer(sessionId).catch((error) => {
            if (!lifecycle.signal.aborted)
              deliverError(error, { sessionId, turnId });
          });
      }
    })().catch((error) => {
      if (!lifecycle.signal.aborted) deliverError(error);
    });
    await host.ready;
    bindFollowUps(host.apiHost);
    await host.apiHost.ensureBuiltinAgents();
    root = await cli.getBunnyRoot();
    access = new TuiConversationAccess(cli);
  } catch (error) {
    lifecycle.abort();
    await host?.apiHost.close().catch(() => {});
    throw error;
  } finally {
    for (const [k, v] of Object.entries(previous))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    releaseBoot();
  }

  // The official admission errors below reject before a message is written.
  // Keep the original turn id and never replay a stream after the first frame.
  async function* admitted(request, signal) {
    let started = false;
    for (;;) {
      try {
        for await (const frame of access.sendMessage(request, signal)) {
          started = true;
          yield frame;
        }
        return;
      } catch (error) {
        if (
          started ||
          ![
            "local_session_busy",
            "local_session_has_queued_messages",
            "local_session_compacting",
          ].includes(error?.code)
        )
          throw error;
        const active = await cli.getActiveTurn(request.id);
        if (active?.ownedByOtherRuntime) throw error;
        if (!active) {
          const queue = await cli.listQueueMessages({ id: request.id });
          if (queue.paused) throw error;
          if (queue.pendingCount > 0) {
            const opened = await cli.resumeSession({
              id: request.id,
              drainQueued: true,
            });
            if (!opened.ok) throw error;
            await opened.source[Symbol.asyncIterator]?.().return?.();
          }
        }
        await delay(125, undefined, { signal });
      }
    }
  }
  async function sendTask(input) {
    lifecycle.signal.throwIfAborted();
    input.signal?.throwIfAborted();
    const id = input.sessionId;
    if (!id || id === root.mainSessionId) throw new Error("请选择派发任务。");
    const record =
      await cli.options.sessionSystem.repositories.assignmentTasks.get(id);
    if (
      !record ||
      record.assignerSessionId !== root.mainSessionId ||
      (record.completion && record.completion.state !== "completed")
    ) {
      throw new Error("任务不存在、已取消或已被接管。");
    }
    const { session } = await cli.getSession({ id });
    if (!session || session.archived || session.agentName === "bunny")
      throw new Error("任务会话不可用。");
    // A real user turn reopens completed tasks in AssignmentService.started.
    // This keeps the original task, history and report-back contract intact.
    return submit(id, input);
  }
  async function submit(
    id,
    {
      text,
      turnId = randomUUID(),
      signal,
      files = [],
      allowedFiles = [],
      allowedProjects = [],
      space,
      onFrame,
      onPreview,
    },
  ) {
    lifecycle.signal.throwIfAborted();
    signal?.throwIfAborted();
    if (inFlight.has(turnId)) throw new Error("本轮仍在运行。");
    const main = id === root.mainSessionId;
    const attachments = files.map(attachment);
    if (main) {
      const spaceId = typeof space === "string" ? space : space?.id;
      cli.reportBunnyViewState(
        spaceId ? { panelOpen: true, spaceId } : { panelOpen: false },
      );
    }
    const entry = {
      id,
      turnId,
      signal,
      onPreview,
      space,
      calls: 0,
      allowedFiles: [
        ...allowedFiles.filter((p) => typeof p === "string" && isAbsolute(p)),
        ...attachments.map((f) => f.local.filePath),
      ],
      allowedProjects: allowedProjects.filter(
        (p) => typeof p === "string" && isAbsolute(p),
      ),
    };
    inFlight.set(turnId, entry);
    const messages = [];
    const interrupt = () =>
      void cli
        .abortSession({ id, turnId, reason: "user" })
        .catch((error) => deliverError(error, { sessionId: id, turnId }));
    signal?.addEventListener("abort", interrupt, { once: true });
    const combined = signal
      ? AbortSignal.any([signal, lifecycle.signal])
      : lifecycle.signal;
    try {
      for await (const frame of admitted(
        {
          id,
          turnId,
          content: text,
          model: main ? coordinatorModel : workerModel,
          ...(attachments.length ? { attachments } : {}),
        },
        combined,
      )) {
        if (onFrame) onFrame(frame);
        if (main) emit({ type: "frame", sessionId: id, turnId, frame });
        if (frame.type === "message") messages.push(frame.message);
        if (
          frame.type === "error" ||
          (frame.type === "session-status" && frame.status === "error")
        )
          entry.failure ??= new Error(frame.message || "Bunny 未能完成本轮。");
      }
      combined.throwIfAborted();
      if (entry.failure) throw entry.failure;
      return { turnId, messages };
    } finally {
      signal?.removeEventListener("abort", interrupt);
      inFlight.delete(turnId);
    }
  }

  function close() {
    return (closePromise ??= (async () => {
      lifecycle.abort();
      await host.apiHost.close();
      await watch;
      executions.clear();
      inFlight.clear();
    })());
  }
  // CliService is constructed with the official RuntimeServices object.
  const {
    bunny,
    assignments,
    worklines,
    bunnyMemory: memory,
    sessionSystem,
    cron,
    workingState,
    bunnyConversationSearch: search,
  } = cli.options;
  return {
    cli,
    host,
    root,
    send: (input) => submit(root.mainSessionId, input),
    sendTask,
    close,
    bunny,
    assignments,
    worklines,
    memory,
    projects: sessionSystem.projects.service,
    cron,
    workingState,
    search,
    sessionSystem,
  };
}
