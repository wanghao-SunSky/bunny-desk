// packages/shared/src/agent-coordination.ts
function isCoordinatorAgent(coordination) {
  return coordination?.role === "coordinator";
}

// packages/local-runtime-v2/src/infra/async/settle.ts
function settleInBackground(promise) {
  (async () => {
    try {
      await promise;
    } catch {
    }
  })();
}

// packages/shared/src/bunny-task-report.ts
var TASK_REPORT_OPEN = "<task-report>";
var TASK_REPORT_CLOSE = "</task-report>";
var SYSTEM_REMINDER_OPEN = "<system-reminder>";
var SYSTEM_REMINDER_CLOSE = "</system-reminder>";
var TASK_REPORT_FIELDS = {
  task: "\u4EFB\u52A1\uFF1A",
  sessionId: "\u4F1A\u8BDD ID\uFF1A",
  link: "\u4EFB\u52A1\u94FE\u63A5\uFF1A",
  initiator: "\u53D1\u8D77\uFF1A",
  status: "\u72B6\u6001\uFF1A",
  userWords: "\u7528\u6237\u539F\u8BDD\uFF1A",
  /**
   * Reports written before the report was thinned carried the task description here; new
   * reports leave it in the task session. Kept so the search index can still read old ones.
   */
  goal: "\u4EFB\u52A1\u8BF4\u660E\uFF1A",
  criteria: "\u5B8C\u6210\u6807\u51C6\uFF1A",
  finalReply: "\u6700\u7EC8\u56DE\u590D\uFF1A",
  files: "\u4EA4\u4ED8\u7684\u6587\u4EF6\uFF1A",
  deliverables: "\u4EA4\u4ED8\u7269\uFF1A",
  evidence: "\u8BC1\u636E\uFF1A",
  unlabeled: "\u672A\u6807\u89D2\u8272\uFF1A"
};
var TASK_REPORT_PATTERN = new RegExp(`${TASK_REPORT_OPEN}([\\s\\S]*?)${TASK_REPORT_CLOSE}`, "gu");
var SESSION_ID_IN_TEXT = new RegExp(`${TASK_REPORT_FIELDS.sessionId}([^\uFF09)\\s]+)`, "u");
var SESSION_FIELD = `\uFF0C${TASK_REPORT_FIELDS.sessionId}`;
var LOCATION_OPEN = "\uFF08";
var LOCATION_CLOSE = "\uFF09";
var HEADER_ID = new RegExp(`${SESSION_FIELD}([^${LOCATION_CLOSE}\\s]+)${LOCATION_CLOSE}(?=\\r?\\n|$)`, "u");
function reportTitlePrefix(title) {
  return `${TASK_REPORT_FIELDS.task}${title}${LOCATION_OPEN}`;
}
function taskReportHeader(title, location, sessionId) {
  return `${reportTitlePrefix(title)}${location}${SESSION_FIELD}${sessionId}${LOCATION_CLOSE}`;
}
function escapeAssignmentData(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// packages/local-runtime-v2/src/service/coordinator-text/contracts.ts
var TASK_REPORT_DONE_STATUS = "\u5DF2\u7ED3\u675F";
var TASK_REPORT_STOPPED_STATUS = "\u5DF2\u4E2D\u65AD\uFF08\u8FD9\u4E00\u8F6E\u6CA1\u8DD1\u5B8C\u5C31\u88AB\u4E2D\u65AD\uFF0C\u6CA1\u6709\u8BB0\u5F55\u5230\u7528\u6237\u624B\u52A8\u505C\u6B62\uFF09";
var TASK_REPORT_USER_STOPPED_STATUS = "\u5DF2\u4E2D\u65AD\uFF08\u7528\u6237\u624B\u52A8\u505C\u6B62\u4E86\u8FD9\u4E00\u8F6E\uFF0C\u4E0D\u662F\u8D85\u65F6\u3001\u51FA\u9519\u6216\u5E94\u7528\u91CD\u542F\uFF09\u3002\u8FD9\u662F\u7528\u6237\u7684\u51B3\u5B9A\uFF1A\u4E0D\u8981\u81EA\u884C\u7EED\u6D3E\u6216\u91CD\u6D3E\u8FD9\u9879\u4EFB\u52A1\uFF0C\u7B49\u7528\u6237\u8BF4\u7EE7\u7EED\u518D\u6D3E";
var REPORT_TITLE = new RegExp(`^${TASK_REPORT_FIELDS.task}(.+?)\uFF08`, "mu");
var REPORT_STATUS = new RegExp(`^${TASK_REPORT_FIELDS.status}(.+)$`, "mu");
var LEGACY_TASK_REPORT_GOAL_FIELD = "\u76EE\u6807\uFF1A";
var GOAL_FIELDS = [TASK_REPORT_FIELDS.goal, LEGACY_TASK_REPORT_GOAL_FIELD];

// packages/local-runtime-v2/src/service/coordinator-text/initialize.ts
function wrapSystemReminder(body) {
  return [
    SYSTEM_REMINDER_OPEN,
    ...typeof body === "string" ? [body] : body,
    SYSTEM_REMINDER_CLOSE
  ].join("\n");
}
function taskReportBlock(lines) {
  return [TASK_REPORT_OPEN, ...lines, TASK_REPORT_CLOSE].join("\n");
}

// packages/local-runtime-v2/src/service/coordinator-text/state-block.ts
function stallRepeatedError(firstLine) {
  return `\u540C\u6837\u7684\u9519\u8BEF\u8FDE\u7EED\u51FA\u73B0 3 \u6B21\uFF1A${firstLine}`;
}
var STALL_NO_PROGRESS = "10 \u5206\u949F\u6CA1\u6709\u8FDB\u5C55";
function stallHungWork(minutes) {
  return `\u5DE5\u5177\u8C03\u7528\u6216\u540E\u53F0\u4EFB\u52A1\u8D85\u8FC7 ${minutes} \u5206\u949F\u6CA1\u6709\u8FD4\u56DE\uFF0C\u4EFB\u52A1\u5DF2\u6536\u53E3\u5E76\u4FDD\u7559\u5DF2\u4EA7\u51FA\u5185\u5BB9`;
}

// packages/shared/src/bunny-links.ts
var BUNNY_LINK_KINDS = ["task", "space", "cron"];
var BUNNY_LINK_ID_SOURCE = "[A-Za-z0-9_-]+";
var targetSource = `#bunny/(${BUNNY_LINK_KINDS.join("|")})/(${BUNNY_LINK_ID_SOURCE})`;
var targetPattern = new RegExp(`^${targetSource}$`, "u");
var BUNNY_MARKDOWN_LINK_SOURCE = String.raw`\[((?:\\.|[^\]\\\n])*)\]\((${targetSource})\)`;
var markdownPattern = new RegExp(BUNNY_MARKDOWN_LINK_SOURCE, "gu");
function formatBunnyLink(target) {
  return `#bunny/${target.kind}/${target.id}`;
}

// packages/local-runtime-v2/src/service/coordinator-text/events.ts
var FULL_REPLY_TOKENS = 4e3;
var PREVIEW_EDGE_TOKENS = 800;
var REPORT_REPLY_TOKENS = 300;
var REPORT_TEXT_ONLY_REPLY_TOKENS = 2e3;
var ROUND_INITIATOR = {
  assigner: "\u4F60\u6D3E\u7684\u4E00\u8F6E",
  user: "\u7528\u6237\u5728\u4EFB\u52A1\u4F1A\u8BDD\u91CC\u53D1\u8D77\u7684\u4E00\u8F6E\u3002\u4E0D\u7B97\u6279\u51C6\uFF0C\u4E0D\u7528\u6838\u5BF9\uFF1B\u6B63\u5E38\u7ED3\u675F\u7684\uFF0C\u4EFB\u52A1\u5DF2\u6309\u201C\u7528\u6237\u5B8C\u6210\u201D\u5173\u95ED"
};
function renderTaskReport(report) {
  const field2 = TASK_REPORT_FIELDS;
  const taskUrl = formatBunnyLink({ kind: "task", id: report.sessionId });
  const location = report.spaceName ? `${report.spaceName} \xB7 ${report.projectName}` : report.projectName;
  const body = taskReportBlock([
    taskReportHeader(report.title, location, report.sessionId),
    `${field2.link}${taskUrl}`,
    `${field2.initiator}${ROUND_INITIATOR[report.initiator]}`,
    ...report.markedCompleteByUser ? ["\u7528\u6237\u5DF2\u6807\u8BB0\u5B8C\u6210\u3002\u8FD9\u662F\u7ED3\u6848\u524D\u4EA7\u751F\u7684\u56DE\u62A5\uFF0C\u53EA\u540C\u6B65\u4EA4\u4ED8\u7ED3\u679C\uFF0C\u65E0\u9700\u590D\u6838\u6216\u91CD\u65B0\u6D3E\u5DE5\u3002"] : [],
    report.error === void 0 ? `${field2.status}${roundStatus(report.stopped)}` : `${field2.status}\u51FA\u9519\uFF1A${report.error}`,
    // Quoted line by line, like the task's first message, so no line of the user's words can
    // start a field of its own.
    ...report.userWords ? [field2.userWords, ...report.userWords.split("\n").map((line) => `> ${line}`.trimEnd())] : [],
    // The task description is not repeated: Bunny wrote it when it dispatched, and it opens the
    // task session for a later read.
    ...report.criteria.length ? [field2.criteria, ...report.criteria.map((criterion) => `- ${criterion}`)] : [],
    field2.finalReply,
    ...report.finalReply,
    ...reportFiles(report)
  ]);
  const reminder = wrapSystemReminder(
    "\u82E5\u8981\u5411\u7528\u6237\u6C47\u62A5\u8FD9\u9879\u4EFB\u52A1\uFF0C\u6309\u7CFB\u7EDF\u63D0\u793A\u8BCD\u91CC\u7684 <task_report> \u4E00\u8282\u5199\uFF0C\u5E76\u843D\u5B9E\u7528\u6237\u5BF9\u6C47\u62A5\u63D0\u8FC7\u7684\u8981\u6C42\u3002"
  );
  return { content: `${body}
${reminder}`, displayContent: body };
}
function reportFiles(report) {
  const field2 = TASK_REPORT_FIELDS;
  const list = (label, paths) => paths?.length ? [label, ...paths.map((path6) => `- ${path6}`)] : [];
  if (report.deliverables === void 0 && report.evidence === void 0) {
    return list(field2.files, report.files);
  }
  return [
    ...list(field2.deliverables, report.deliverables),
    ...list(field2.evidence, report.evidence),
    ...list(field2.unlabeled, report.files)
  ];
}
function roundStatus(stopped) {
  if (stopped === "user") return TASK_REPORT_USER_STOPPED_STATUS;
  return stopped ? TASK_REPORT_STOPPED_STATUS : TASK_REPORT_DONE_STATUS;
}
function replyOmissionLine(omittedTokens) {
  return `\u2026\u2026\uFF08\u4E2D\u95F4\u7701\u7565\u7EA6 ${String(omittedTokens)} token\uFF09\u2026\u2026`;
}
function replyPreviewNote(totalTokens, sessionId, shown = "edges") {
  const kept = shown === "edges" ? "\u8FD9\u91CC\u53EA\u6709\u9996\u5C3E\u9884\u89C8" : "\u8FD9\u91CC\u53EA\u6709\u5F00\u5934\u4E00\u6BB5\uFF0C\u5168\u6587\u5728\u4EFB\u52A1\u4F1A\u8BDD\u91CC";
  return `\uFF08\u6700\u7EC8\u56DE\u590D\u7EA6 ${String(totalTokens)} token\uFF0C${kept}\u3002\u8BFB\u5168\u6587\u7528 session_id\uFF1A${sessionId}\uFF1A\u6709 run_code \u7684\u56DE\u5408\u5728 run_code \u91CC await tools.session_messages(...)\uFF0C\u5176\u4ED6\u56DE\u5408\u7528 mcp_invoke \u8C03 session_messages\uFF08tool_name \u5199 session_messages\uFF09\uFF1B\u56DE\u590D\u592A\u957F\u65F6\u6309\u8FD4\u56DE\u7684 offset \u5206\u6BB5\u8BFB\u5230\u7ED3\u5C3E\u3002\u8BFB\u5B8C\u5168\u6587\u518D\u6838\u5BF9\u3002\uFF09`;
}
var ROUND_INTERRUPTED_BY_RESTART = "\u8FD9\u4E00\u8F6E\u88AB\u5E94\u7528\u91CD\u542F\u6253\u65AD";
var TASK_ERROR_REASON = {
  refusal: "\u6A21\u578B\u670D\u52A1\u62D2\u7EDD\u5904\u7406\u8FD9\u4E00\u8F6E\u7684\u8BF7\u6C42\uFF08\u5B89\u5168\u7B56\u7565\u62E6\u622A\uFF09\uFF0C\u539F\u6837\u91CD\u8BD5\u901A\u5E38\u8FD8\u4F1A\u88AB\u62D2",
  refusalCooldown: "\u6A21\u578B\u670D\u52A1\u5728\u4E0A\u4E00\u6B21\u62D2\u7EDD\u540E\u6682\u505C\u53D7\u7406\uFF0C\u8FC7\u4E00\u4F1A\u513F\u624D\u80FD\u91CD\u8BD5",
  busy: "\u6A21\u578B\u670D\u52A1\u7E41\u5FD9\u6216\u9650\u6D41\uFF0C\u5C5E\u4E8E\u4E34\u65F6\u6545\u969C",
  quota: "\u6A21\u578B\u7528\u91CF\u989D\u5EA6\u5DF2\u7528\u5B8C\uFF0C\u9700\u8981\u7528\u6237\u5904\u7406",
  auth: "\u6A21\u578B\u670D\u52A1\u8BA4\u8BC1\u5931\u8D25\uFF0C\u9700\u8981\u7528\u6237\u68C0\u67E5\u767B\u5F55\u6216\u6A21\u578B\u5BC6\u94A5",
  network: "\u8FDE\u63A5\u6A21\u578B\u670D\u52A1\u8D85\u65F6\u6216\u7F51\u7EDC\u4E2D\u65AD\uFF0C\u5C5E\u4E8E\u4E34\u65F6\u6545\u969C",
  server: "\u6A21\u578B\u670D\u52A1\u5185\u90E8\u51FA\u9519\uFF0C\u5C5E\u4E8E\u4E34\u65F6\u6545\u969C",
  tooLong: "\u5BF9\u8BDD\u5185\u5BB9\u592A\u591A\uFF0C\u6A21\u578B\u65E0\u6CD5\u7EE7\u7EED\u5904\u7406\u8FD9\u4E00\u8F6E",
  outputLimit: "\u6A21\u578B\u8F93\u51FA\u8FBE\u5230\u957F\u5EA6\u4E0A\u9650\uFF0C\u8FD9\u4E00\u8F6E\u6CA1\u5199\u5B8C",
  notFound: "\u627E\u4E0D\u5230\u6240\u9009\u7684\u6A21\u578B\u6216\u670D\u52A1",
  badRequest: "\u6A21\u578B\u670D\u52A1\u4E0D\u63A5\u53D7\u8FD9\u6B21\u8BF7\u6C42\u7684\u683C\u5F0F\u6216\u53C2\u6570",
  aborted: "\u8FD9\u4E00\u8F6E\u88AB\u4E2D\u6B62"
};
var REVIEW_STOPPED = "\u6838\u5BF9\u88AB\u505C\u6B62";
var REVIEW_FAILURE_CAUSE = {
  restart: "\u5E94\u7528\u91CD\u542F\u6253\u65AD\u4E86\u6838\u5BF9",
  timeout: "\u6838\u5BF9\u8D85\u65F6",
  failed: "\u6838\u5BF9\u65F6\u6A21\u578B\u6216\u670D\u52A1\u51FA\u9519"
};
var VERDICT_REVIEW_GAVE_UP = {
  missing: "\u6838\u5BF9\u4EFB\u52A1\u5DF2\u7ECF\u4E0D\u5728\u4E86",
  closed: "\u6838\u5BF9\u4EFB\u52A1\u5DF2\u88AB\u5173\u95ED",
  failed: "\u6838\u5BF9\u4EFB\u52A1\u51FA\u9519\uFF0C\u6CA1\u80FD\u7ED9\u51FA\u7ED3\u8BBA",
  stopped: "\u6838\u5BF9\u4EFB\u52A1\u88AB\u505C\u6B62\uFF0C\u6CA1\u80FD\u7ED9\u51FA\u7ED3\u8BBA",
  switchedOff: "\u7B49\u5F85\u6838\u5BF9\u5DF2\u88AB\u5173\u95ED\uFF0C\u8FD9\u4E2A\u4EFB\u52A1\u4E0D\u518D\u7B49\u6838\u5BF9\u7ED3\u8BBA"
};
function verdictReviewTimedOut(minutes) {
  return `\u6838\u5BF9\u4EFB\u52A1\u8D85\u8FC7 ${String(minutes)} \u5206\u949F\u6CA1\u6709\u7ED9\u51FA\u7ED3\u8BBA`;
}
function verdictUnreadTimedOut(minutes) {
  return `\u6838\u5BF9\u7ED3\u8BBA\u5DF2\u7ECF\u5B58\u4E0B\uFF0C\u4F46\u8D85\u8FC7 ${String(minutes)} \u5206\u949F\u6CA1\u6709\u4EBA\u8BFB\u53D6`;
}
var REVIEW_GAVE_UP_WAY_OUT = "Bunny \u53EF\u91CD\u65B0\u6838\u5BF9\u7ED3\u6848\uFF0C\u7528\u6237\u4E5F\u53EF\u6807\u8BB0\u5B8C\u6210\u6216\u8FD4\u5DE5\u3002";
var REVIEW_STOPPED_WAY_OUT = "\u9700\u7528\u6237\u8981\u6C42\u624D\u91CD\u65B0\u6838\u5BF9\uFF0C\u4E5F\u53EF\u6807\u8BB0\u5B8C\u6210\u6216\u8FD4\u5DE5\u3002";
function reviewGaveUp(cause, retries) {
  return `${cause}\uFF0C\u81EA\u52A8\u91CD\u8BD5 ${String(retries)} \u6B21\u4ECD\u6CA1\u5B8C\u6210`;
}
var TURN_ONLY_REMINDER = "This reminder applies only to the current Turn. Do not save or generalize it.";
var REVIEW_CONCLUDED_WITHOUT_DELIVERY_FOLLOW_UP = wrapSystemReminder([
  "\u8FD9\u4E00\u8F6E\u4F60\u5DF2\u7ECF\u6838\u5BF9\u7ED3\u6848\u4E86\u4EFB\u52A1\uFF08\u6216\u672C\u8F6E\u7ED3\u675F\u65F6\u672A\u53D1\u56DE\u7684\u4EFB\u52A1\u5C06\u81EA\u52A8\u6807\u4E3A\u5DF2\u5B8C\u6210\uFF09\uFF0C\u4F46\u8FD8\u6CA1\u6709\u8C03\u7528 send_to_user\uFF0C\u7528\u6237\u770B\u4E0D\u5230\u4EFB\u4F55\u7ED3\u8BBA\u3002\u8BF7\u7528 send_to_user \u628A\u7ED3\u8BBA\u53D1\u7ED9\u7528\u6237\uFF1A\u672C\u8F6E\u7ED3\u6848\u4EFB\u52A1\u7684\u4EA4\u4ED8\u7269\u4F1A\u968F\u8FD9\u6761\u56DE\u590D\u81EA\u52A8\u663E\u793A\uFF0C\u4E0D\u5FC5\u518D\u9644\uFF1B\u53EA\u6709\u4E0D\u5728\u5176\u4E2D\u3001\u53C8\u9700\u8981\u4EA4\u7ED9\u7528\u6237\u7684\u6587\u4EF6\u624D\u9644 <deliver-assets>\u3002\u6700\u540E\u4E00\u6761\u53EF\u5E26 end_turn=true\uFF08context.md \u5DF2\u5199\u8FC7\u5219\u4E0D\u5FC5\u91CD\u5199\uFF09\uFF1B\u5982\u679C\u4EFB\u52A1\u8FD8\u6CA1\u901A\u8FC7\u6838\u5BF9\uFF0C\u8BF7\u6539\u7528 assignment_send \u53D1\u56DE\u539F\u4EFB\u52A1\u3002\u53EA\u6709\u7EAF\u540E\u53F0\u4E8B\u4EF6\u4E14\u786E\u5B9E\u65E0\u9700\u901A\u77E5\u7528\u6237\u65F6\uFF0C\u624D\u8C03\u7528 send_to_user({ end_turn: true })\uFF08\u7701\u7565 content\uFF09\u9759\u9ED8\u7ED3\u675F\u3002\u7528\u6237\u53D1\u6765\u7684\u65B0\u6D88\u606F\u3001\u63D2\u8BDD\u548C\u95EE\u5377\u56DE\u7B54\u90FD\u9700\u8981\u53EF\u89C1\u56DE\u590D\u3002",
  TURN_ONLY_REMINDER
]);

// packages/local-runtime-v2/src/service/coordinator-text/tool-results.ts
var ASSIGNMENT_ERROR = {
  sendQueued: "\u8FD9\u4E2A\u4EFB\u52A1\u8FD8\u5728\u6392\u961F\uFF0C\u7B49\u5B83\u5F00\u59CB\u540E\u518D\u8865\u5145\uFF1B\u8981\u6539\u5185\u5BB9\u5C31\u5148 assignment_cancel \u518D\u91CD\u65B0\u6D3E",
  sendCancelled: "\u8FD9\u4E2A\u4EFB\u52A1\u5DF2\u53D6\u6D88\uFF0C\u4E0D\u80FD\u7EED\u6D3E\u3002\u8981\u63A5\u7740\u505A\uFF0C\u7528 assignment_create \u65B0\u6D3E\u4E00\u4E2A\u4EFB\u52A1\uFF0C\u628A\u539F\u4EFB\u52A1\u505A\u5230\u54EA\u3001\u7559\u4E0B\u7684\u6587\u4EF6\u548C\u7ED3\u8BBA\u5199\u8FDB\u4EFB\u52A1\u8BF4\u660E",
  cancelPending: "\u4EFB\u52A1\u8FD8\u5728\u505C\u6B62\u4E2D\uFF0C\u8BF7\u7A0D\u540E\u518D\u53D6\u6D88",
  takeoverNotOwned: "takes_over \u53EA\u80FD\u63A5\u624B Bunny \u81EA\u5DF1\u6D3E\u7684\u4EFB\u52A1",
  takeoverPending: "\u539F\u4EFB\u52A1\u8FD8\u5728\u505C\u6B62\u4E2D\uFF0C\u8BF7\u7A0D\u540E\u518D\u63A5\u624B",
  stopNotOwned: "\u53EA\u80FD\u505C\u6B62 Bunny \u81EA\u5DF1\u6D3E\u7684\u4EFB\u52A1",
  stopClosed: "\u8FD9\u4E2A\u4EFB\u52A1\u5DF2\u7ECF\u7ED3\u675F\uFF0C\u4E0D\u7528\u505C\u6B62",
  stopQueued: "\u8FD9\u4E2A\u4EFB\u52A1\u8FD8\u5728\u6392\u961F\uFF0C\u6CA1\u6709\u5728\u6267\u884C\uFF1B\u4E0D\u8981\u5B83\u4E86\u5C31\u7528 assignment_cancel",
  stopNotRunning: "\u8FD9\u4E2A\u4EFB\u52A1\u73B0\u5728\u6CA1\u6709\u5728\u6267\u884C\uFF0C\u4E0D\u7528\u505C\u6B62",
  projectPathNotFound: "\u8DEF\u5F84\u4E0D\u662F\u5DF2\u767B\u8BB0\u9879\u76EE\u6216\u5176\u4E0B\u7684\u73B0\u6709\u76EE\u5F55\uFF0C\u8BF7\u4ECE\u5019\u9009\u9879\u76EE\u4E2D\u9009\u62E9\uFF0C\u6216\u4F20\u5019\u9009\u9879\u76EE\u4E0B\u7684\u76EE\u5F55\u3002",
  projectNotMatched: "\u9879\u76EE\u672A\u552F\u4E00\u5339\u914D\uFF0C\u8BF7\u4ECE\u5019\u9009\u9879\u76EE\u4E2D\u9009\u62E9\u540D\u79F0\u6216\u8DEF\u5F84\u3002"
};
function assignmentTakenOver(successorSessionId) {
  return `\u8FD9\u4E2A\u4EFB\u52A1\u5DF2\u88AB\u65B0\u4EFB\u52A1\uFF08${successorSessionId ?? "\u672A\u77E5"}\uFF09\u63A5\u624B\uFF0C\u4E0D\u80FD\u7EED\u6D3E\uFF1B\u8981\u8865\u5145\u5C31\u53D1\u7ED9\u63A5\u624B\u7684\u4EFB\u52A1`;
}
function takeoverClosed(state) {
  return state === "completed" ? "\u539F\u4EFB\u52A1\u5DF2\u5B8C\u6210\uFF0C\u4E0D\u7528\u63A5\u624B\uFF1B\u8981\u63A5\u7740\u505A\uFF0C\u76F4\u63A5\u7528 assignment_send \u53D1\u7ED9\u5B83" : "\u539F\u4EFB\u52A1\u5DF2\u53D6\u6D88\u6216\u5DF2\u88AB\u63A5\u624B\uFF0C\u4E0D\u7528\u63A5\u624B\uFF1B\u76F4\u63A5\u65B0\u6D3E\u4EFB\u52A1\uFF0C\u628A\u5B83\u7684\u7ED3\u8BBA\u5199\u8FDB\u8BF4\u660E";
}
function assignmentModelUnavailable(modelKey, reason) {
  return `\u4EFB\u52A1\u6A21\u578B ${modelKey} \u4E0D\u53EF\u7528\uFF0C\u6CA1\u6709\u521B\u5EFA\u4EFB\u52A1\uFF1A${reason}`;
}
function spaceChoices(spaces) {
  return spaces.length ? `\u5DF2\u6709\u4E8B\u9879\uFF1A${spaces.map((item) => `${item.name}\uFF08${item.id}\uFF09`).join("\u3001")}\u3002` : "\u8FD8\u6CA1\u6709\u4E8B\u9879\u3002";
}
function assignmentSpaceNotFound(wanted, spaces) {
  return `\u627E\u4E0D\u5230\u4E8B\u9879\u300C${wanted}\u300D\uFF0C\u4EFB\u52A1\u6CA1\u6709\u6D3E\u51FA\u3002${spaceChoices(spaces)}\u90FD\u4E0D\u76F8\u7B26\u5C31\u5148\u7528 bunny_task_space_create \u65B0\u5EFA\u4E8B\u9879\uFF0C\u518D\u6D3E\u4EFB\u52A1\u3002`;
}
function assignmentSpaceRequired(spaces) {
  return `\u6CA1\u6709\u586B space\uFF0C\u4EFB\u52A1\u6CA1\u6709\u6D3E\u51FA\u3002${spaceChoices(spaces)}space \u586B\u8FD9\u4E2A\u4EFB\u52A1\u63A8\u8FDB\u7684\u4E8B\u9879 ID\uFF1B\u90FD\u4E0D\u76F8\u7B26\u5C31\u5148\u7528 bunny_task_space_create \u65B0\u5EFA\u4E8B\u9879\uFF0C\u518D\u6D3E\u4EFB\u52A1\u3002`;
}
function executionLocationText(location) {
  if (location.project === void 0) return "\u4E8B\u9879\u76EE\u5F55";
  return `${location.project}${location.worktree ? "\uFF08\u5DE5\u4F5C\u6811\uFF09" : ""}`;
}
function worktreeSubPathMissing(subPath) {
  return `${subPath} \u5728\u5DE5\u4F5C\u6811\u91CC\u4E0D\u5B58\u5728\uFF08\u53EF\u80FD\u8FD8\u6CA1\u63D0\u4EA4\uFF09\uFF0C\u4EFB\u52A1\u4ECE\u5DE5\u4F5C\u6811\u6839\u76EE\u5F55\u5F00\u59CB`;
}

// packages/local-runtime-v2/src/service/coordinator-text/task-session.ts
var MIN_QUOTED_USER_WORDS = 4;
function renderTaskFirstMessage(input) {
  const quoted = input.userWords.trim().split("\n").map((line) => `> ${line}`.trimEnd()).join("\n");
  const doneWhen = input.criteria.length ? `

\u5B8C\u6210\u6807\u51C6\uFF1A
${input.criteria.map((item) => `- ${item}`).join("\n")}` : "";
  const brief = `${input.content}${doneWhen}`;
  return alreadyQuotes(brief, input.userWords) ? brief : `${brief}

\u7528\u6237\u539F\u8BDD\uFF1A
${quoted}`;
}
function alreadyQuotes(text, userWords) {
  const needle = withoutWhitespace(userWords);
  return needle.length >= MIN_QUOTED_USER_WORDS && withoutWhitespace(text).includes(needle);
}
function withoutWhitespace(value) {
  return value.replace(/\s+/gu, "");
}
function missingTaskAttachments(paths) {
  if (!paths.length) return "";
  return `

\u6D3E\u51FA\u65F6\u9644\u5E26\u7684\u8FD9\u4E9B\u6587\u4EF6\uFF0C\u5728\u4EFB\u52A1\u5F00\u59CB\u65F6\u5DF2\u7ECF\u8BFB\u4E0D\u5230\uFF0C\u6CA1\u80FD\u9644\u4E0A\uFF1A
${paths.map((path6) => `- ${path6}`).join("\n")}
\u9700\u8981\u5B83\u4EEC\u624D\u80FD\u505A\u7684\u90E8\u5206\uFF0C\u5728\u56DE\u590D\u91CC\u5199\u660E\u7F3A\u4E86\u54EA\u4E2A\u6587\u4EF6\u3002`;
}
var NESTED_TASK_REFUSAL = "\u4EFB\u52A1\u4F1A\u8BDD\u4E0D\u80FD\u518D\u6D3E\u4EFB\u52A1\uFF1A\u9700\u8981\u62C6\u5206\u8BF7\u7528\u5B50 Agent\uFF08task \u5DE5\u5177\uFF09\u5728\u672C\u4F1A\u8BDD\u5185\u5B8C\u6210\uFF0C\u6216\u5728\u7ED3\u679C\u91CC\u8BF4\u660E\u4EA4\u7ED9 Bunny \u51B3\u5B9A";

// packages/local-runtime-v2/src/service/assignment/review-checks/done-checks.ts
import { readFile, stat } from "node:fs/promises";
import { basename, isAbsolute, resolve } from "node:path";
var MARK = /\s*⟦check:(\{.*\})⟧\s*$/u;
var MAX_CHECK_BYTES = 32 * 1024 * 1024;
function texts(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && item.trim().length > 0);
}
function isDoneCheck(value) {
  if (typeof value !== "object" || value === null) return false;
  const check = value;
  if (typeof check.file !== "string" || !check.file.trim()) return false;
  switch (check.kind) {
    case "file_exists":
      return true;
    case "contains":
    case "heading":
      return texts(check.all);
    case "not_contains":
      return texts(check.any);
    default:
      return false;
  }
}
function encodeCriterion(text, check) {
  const trimmed = text.trim();
  return check ? `${trimmed} \u27E6check:${JSON.stringify(check)}\u27E7` : trimmed;
}
function parseCriterion(raw) {
  const match = MARK.exec(raw);
  if (!match?.[1]) return { text: raw.trim() };
  try {
    const check = JSON.parse(match[1]);
    if (isDoneCheck(check)) return { text: raw.slice(0, match.index).trim(), check };
  } catch {
  }
  return { text: raw.trim() };
}
function criterionText(raw) {
  return parseCriterion(raw).text;
}
function matchDeliverable(file, delivered) {
  const name = file.trim().replace(/\\/g, "/");
  const exact = delivered.find((path6) => path6.replace(/\\/g, "/") === name);
  if (exact) return exact;
  const suffix = delivered.filter((path6) => path6.replace(/\\/g, "/").endsWith(`/${name}`));
  if (suffix.length === 1) return suffix[0];
  const named = delivered.filter((path6) => basename(path6) === basename(name));
  return named.length === 1 ? named[0] : void 0;
}
function errorCode(error) {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : void 0;
}
function deliverableReader(workspaceDir) {
  return async (path6) => {
    const file = isAbsolute(path6) ? path6 : resolve(workspaceDir, path6);
    try {
      const info = await stat(file);
      if (!info.isFile()) return { unreadable: "failed", error: "not a regular file" };
      if (info.size > MAX_CHECK_BYTES) return { unreadable: "too_large", bytes: info.size };
      return (await readFile(file)).toString("utf8");
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOENT" || code === "ENOTDIR") return void 0;
      return { unreadable: "failed", error: code ?? String(error) };
    }
  };
}
function deliverableSize(workspaceDir) {
  return async (path6) => {
    try {
      const info = await stat(isAbsolute(path6) ? path6 : resolve(workspaceDir, path6));
      return info.isFile() ? info.size : void 0;
    } catch {
      return void 0;
    }
  };
}
function megabytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function uncheckedDetail(file, path6, result) {
  if (path6 === void 0) return `\u4EA4\u4ED8\u6587\u4EF6\u91CC\u6CA1\u6709 ${file}\uFF0C\u65E0\u6CD5\u673A\u5668\u68C0\u67E5`;
  if (!result) return `\u4EA4\u4ED8\u6587\u4EF6 ${path6} \u5DF2\u4E0D\u5728\u78C1\u76D8\u4E0A\uFF0C\u65E0\u6CD5\u673A\u5668\u68C0\u67E5`;
  if (result.unreadable === "too_large")
    return `\u4EA4\u4ED8\u6587\u4EF6 ${path6} \u6709 ${megabytes(result.bytes ?? 0)}\uFF0C\u8D85\u8FC7\u673A\u5668\u68C0\u67E5\u4E0A\u9650 ${megabytes(MAX_CHECK_BYTES)}\uFF0C\u672A\u505A\u673A\u5668\u68C0\u67E5`;
  return `\u8BFB\u53D6\u4EA4\u4ED8\u6587\u4EF6 ${path6} \u5931\u8D25\uFF08${result.error ?? "\u672A\u77E5\u9519\u8BEF"}\uFF09\uFF0C\u65E0\u6CD5\u673A\u5668\u68C0\u67E5`;
}
function headings(text) {
  return text.split(/\r?\n/u).map((line) => /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/u.exec(line)?.[1]).filter((line) => line !== void 0);
}
function outcome(check, content) {
  switch (check.kind) {
    case "file_exists":
      return "";
    case "contains": {
      const missing = check.all.filter((needle) => !content.includes(needle));
      return missing.length ? `\u7F3A\u5C11\uFF1A${missing.join("\u3001")}` : "";
    }
    case "not_contains": {
      const found = check.any.filter((needle) => content.includes(needle));
      return found.length ? `\u4E0D\u5E94\u51FA\u73B0\uFF1A${found.join("\u3001")}` : "";
    }
    case "heading": {
      const titles = headings(content);
      const missing = check.all.filter((needle) => !titles.some((title) => title.includes(needle)));
      return missing.length ? `\u7F3A\u5C11\u6807\u9898\uFF1A${missing.join("\u3001")}` : "";
    }
  }
}
function failedCheck(result) {
  return !result.passed && !result.unchecked;
}
async function runDoneChecks(criteria, delivered, read2) {
  const results = [];
  for (const raw of criteria) {
    const { text, check } = parseCriterion(raw);
    if (!check) continue;
    const path6 = matchDeliverable(check.file, delivered);
    const content = path6 === void 0 ? void 0 : await read2(path6);
    if (check.kind === "file_exists" && content !== void 0) {
      results.push({ criterion: text, check, passed: true, detail: "" });
      continue;
    }
    if (typeof content !== "string") {
      const detail2 = uncheckedDetail(check.file, path6, content);
      results.push({ criterion: text, check, passed: false, unchecked: true, detail: detail2 });
      continue;
    }
    const detail = outcome(check, content);
    results.push({ criterion: text, check, passed: detail === "", detail });
  }
  return results;
}

// packages/local-runtime-v2/src/service/assignment/review-target.ts
var REVIEW_TARGET_OPEN = "<review-target>";
var REVIEW_TARGET_CLOSE = "</review-target>";
var safe = escapeAssignmentData;
var UNLOCATED_MATERIALS_LINE = "\u56DE\u4F20\u5185\u5BB9\uFF1A\u4E0D\u53EF\u7528\uFF08\u672A\u80FD\u5B9A\u4F4D\u8BE5 report_key \u5BF9\u5E94\u7684\u8F6E\u6B21\uFF1B\u672A\u6CE8\u5165\u4EFB\u4F55\u5176\u4ED6\u8F6E\u6B21\u7684\u56DE\u590D\u6216\u6587\u4EF6\uFF09";
var WITHHELD_MATERIALS_LINE = "\u56DE\u4F20\u5185\u5BB9\uFF1A\u90E8\u5206\u4E0D\u53EF\u7528\uFF08\u6700\u7EC8\u56DE\u590D\u6CA1\u6709\u901A\u8FC7\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\uFF0C\u672A\u8F6C\u4EA4\u7ED9\u4F60\uFF1B\u76EE\u6807\u3001\u5B8C\u6210\u6807\u51C6\u548C\u4EA4\u4ED8\u7684\u6587\u4EF6\u7167\u5E38\u7ED9\u51FA\uFF09";
var WITHHELD_REPLY_LINE = "\u6700\u7EC8\u56DE\u590D\uFF1A\u6CA1\u6709\u8F6C\u4EA4\u7ED9\u4F60\uFF0C\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\u3002\u539F\u6587\u53EA\u5728\u88AB\u6838\u5BF9\u4EFB\u52A1\u7684\u4F1A\u8BDD\u91CC\uFF0C\u4F60\u6253\u4E0D\u5F00\u3002\u8BF7\u53EA\u4F9D\u636E\u76EE\u6807\u3001\u5B8C\u6210\u6807\u51C6\u548C\u4EA4\u4ED8\u7684\u6587\u4EF6\u6838\u5BF9\uFF1B\u51ED\u8FD9\u4E9B\u5224\u65AD\u4E0D\u4E86\u7684\u90E8\u5206\uFF0C\u7ED3\u8BBA\u7ED9 partial \u5E76\u5199\u660E\u539F\u56E0\uFF0C\u4E0D\u8981\u731C\u6D4B\u56DE\u590D\u5185\u5BB9\u3002";
function renderReviewTarget(target) {
  const lines = [REVIEW_TARGET_OPEN, `\u4F1A\u8BDD ID\uFF1A${safe(target.sessionId)}`];
  appendScalar(lines, "\u56DE\u4F20 report_key", target.reportKey);
  appendScalar(lines, "\u6838\u5BF9\u8F6E\u6B21 turn_id", target.roundTurnId);
  if (target.materialsUnavailable)
    lines.push(target.replyWithheld ? WITHHELD_MATERIALS_LINE : UNLOCATED_MATERIALS_LINE);
  appendScalar(lines, "\u76EE\u6807", target.goal);
  appendBlock(lines, "\u5B8C\u6210\u6807\u51C6", criteriaLines(target.doneWhen));
  appendBlock(lines, "\u6700\u7EC8\u56DE\u590D", replyLines(target.finalReply));
  if (target.replyWithheld) lines.push(WITHHELD_REPLY_LINE);
  if (target.deliverables === void 0 && target.evidence === void 0) {
    appendBlock(lines, "\u4EA4\u4ED8\u7684\u6587\u4EF6", fileLines(target.files));
  } else {
    appendBlock(lines, "\u4EA4\u4ED8\u7269", fileLines(target.deliverables));
    appendBlock(lines, "\u8BC1\u636E", fileLines(target.evidence));
    appendBlock(lines, "\u672A\u6807\u89D2\u8272", fileLines(target.files));
  }
  appendBlock(
    lines,
    "\u7528\u6237\u5F15\u7528\u4E0E\u9009\u533A\uFF08user_selection_refs\uFF09",
    selectionRefLines(target.userSelectionRefs)
  );
  lines.push(REVIEW_TARGET_CLOSE);
  return lines.join("\n");
}
function appendScalar(lines, label, value) {
  if (value) lines.push(`${label}\uFF1A${safe(value)}`);
}
function appendBlock(lines, label, rendered) {
  if (!rendered.length) return;
  lines.push(`${label}\uFF1A`);
  for (const line of rendered) lines.push(line);
}
function criteriaLines(doneWhen) {
  return (doneWhen ?? []).map((item) => criterionText(item)).filter(Boolean).map((item) => `- ${safe(item)}`);
}
function replyLines(finalReply2) {
  return (finalReply2 ?? []).filter((part) => part.length > 0).map((part) => safe(part));
}
function fileLines(files) {
  return (files ?? []).filter((file) => file.trim().length > 0).map((file) => `- ${safe(file)}`);
}
function selectionRefLines(refs) {
  return (refs ?? []).filter((ref) => ref.messageId || ref.summary || ref.surface).map((ref) => `- ${renderSelectionRef(ref)}`);
}
function renderSelectionRef(ref) {
  const parts = [];
  if (ref.messageId) parts.push(`message_id=${safe(ref.messageId)}`);
  if (ref.surface) parts.push(`surface=${safe(ref.surface)}`);
  if (ref.summary) parts.push(`\u6458\u8981=${safe(ref.summary)}`);
  return parts.join(" ");
}
var REVIEW_VERDICT_CONTRACT = [
  "\u6838\u5BF9\u7ED3\u8BBA\u7684\u8F93\u51FA\u683C\u5F0F\uFF08\u8FD9\u4E00\u8F6E\u7684\u7ED3\u6848\u4F9D\u636E\uFF0C\u5FC5\u987B\u9075\u5B88\uFF09\uFF1A",
  "\u8FD9\u4E00\u8F6E\u56DE\u590D\u7684\u6700\u540E\uFF0C\u7528\u4E00\u6BB5 ```json \u4EE3\u7801\u5757\u7ED9\u51FA\u4F60\u7684\u6838\u5BF9\u7ED3\u8BBA\uFF0C\u5B57\u6BB5\u5982\u4E0B\u3002\u7CFB\u7EDF\u53EA\u4ECE\u8FD9\u6BB5 JSON \u8BFB\u7ED3\u8BBA\uFF1B",
  "\u8BFB\u4E0D\u5230\u5C31\u8BB0\u6210 partial \u5E76\u6807\u8BB0\u300C\u4E0D\u662F\u7ED3\u6784\u5316\u7ED3\u8BBA\u300D\uFF0C\u4F60\u5217\u7684\u8BC1\u636E\u4F1A\u5168\u90E8\u4E22\u5931\uFF0C\u7B49\u4E8E\u6CA1\u6838\u5BF9\u3002",
  "{",
  '  "outcome": "pass | fail | partial",',
  '  "summary": "\u4E00\u53E5\u8BDD\u7ED3\u8BBA",',
  '  "evidence": [',
  "    {",
  '      "kind": "file | command | output | url | other",',
  '      "ref": "\u8DEF\u5F84:\u884C\u53F7\u3001\u4F60\u8DD1\u8FC7\u7684\u547D\u4EE4\u3001URL \u6216\u8F93\u51FA\u4F4D\u7F6E",',
  '      "detail": "\u4F60\u5728\u90A3\u91CC\u770B\u5230\u4E86\u4EC0\u4E48"',
  "    }",
  "  ]",
  "}",
  "outcome \u7684\u542B\u4E49\uFF1Apass=\u8FBE\u5230\u5B8C\u6210\u6807\u51C6\uFF1Bfail=\u6CA1\u8FBE\u5230\uFF0C\u6307\u540D\u9053\u59D3\u8BF4\u51FA\u5DEE\u5728\u54EA\uFF1Bpartial=\u6750\u6599\u4E0D\u8DB3\u6216\u53EA\u6838\u5BF9\u4E86\u4E00\u90E8\u5206\uFF0C\u65E0\u6CD5\u5224\u65AD\u3002",
  "evidence \u81F3\u5C11\u7ED9\u4E00\u6761\u4F60\u771F\u7684\u6253\u5F00\u770B\u8FC7\u7684\u4E1C\u897F\uFF0C\u5E76\u5199\u51FA\u4F4D\u7F6E\uFF1B\u6CA1\u6709\u8BC1\u636E\u7684 pass \u4E0D\u7B97\u6838\u5BF9\u901A\u8FC7\u3002",
  "\u8FD9\u6BB5 JSON \u51B3\u5B9A\u8FD9\u4E2A\u4EFB\u52A1\u80FD\u4E0D\u80FD\u5173\u95ED\uFF0C\u6240\u4EE5\u53EA\u5199\u4F60\u786E\u5B9E\u6838\u5BF9\u8FC7\u7684\u5185\u5BB9\uFF0C\u4E0D\u8981\u628A\u6CA1\u770B\u8FC7\u7684\u5199\u6210\u770B\u8FC7\u3002"
].join("\n");
function reviewTargetSection(target, verdictGate) {
  if (!target) return "";
  const rendered = renderReviewTarget(target);
  return verdictGate ? `

${rendered}

${REVIEW_VERDICT_CONTRACT}` : `

${rendered}`;
}

// packages/local-runtime-v2/src/service/assignment/task-input.ts
function assignmentEntryName(sessionId, title) {
  const slug = title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "task";
  return `${sessionId.replace(/^mvs_/, "").slice(0, 8)}-${slug}`;
}
function validateCreateInput(input) {
  if (input.project !== void 0 && !input.project.trim())
    throw new Error("project must not be empty");
  if (input.takesOver !== void 0 && !input.takesOver.trim())
    throw new Error("takes_over must not be empty");
  for (const field2 of ["title", "content", "userWords"]) {
    if (!input[field2]?.trim()) throw new Error(`${field2} is required`);
  }
}
function taskInstruction(input, reviewTarget, verdictGate) {
  return renderTaskFirstMessage({
    content: input.content,
    // The executor reads each criterion as written; a machine check's stored mark is the runtime's.
    criteria: (input.doneWhen ?? []).map(criterionText).filter(Boolean),
    userWords: input.userWords
  }) + reviewTargetSection(reviewTarget, verdictGate);
}
function assignmentLink(input) {
  const link2 = {
    schemaVersion: 1,
    session_id: input.sessionId,
    title: input.title,
    path: input.path,
    run_location: input.runLocation,
    created_at_ms: input.createdAtMs
  };
  return `${JSON.stringify(link2, null, 2)}
`;
}
function closureReason(input) {
  if (input.state === "cancelled") return "cancelled";
  return input.by === "user" ? "user_marked" : "review_passed";
}

// packages/local-runtime-v2/src/service/assignment/orchestration/assignment.service.ts
import path4 from "node:path";
import { randomUUID as randomUUID2 } from "node:crypto";

// packages/shared/src/agent-avatar.ts
var BUNNY_AGENT_NAME = "bunny";
function isBunnyAgentName(name) {
  return name === BUNNY_AGENT_NAME;
}

// packages/shared/src/asset-markup/deliver-assets.ts
function isHttpUrl(path6) {
  return /^https?:\/\//u.test(path6.trim());
}

// packages/shared/src/asset-markup/message-assets.ts
function stripLineNumber(p) {
  return p.replace(/:\d+$/, "");
}
function trimTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}
function normalizeAssetPathKey(path6) {
  const trimmed = stripLineNumber(path6.trim()).replace(/\\/g, "/");
  const withoutTrailingSlash = trimmed.length > 1 ? trimTrailingSlashes(trimmed) : trimmed;
  return /^[A-Z]:\//u.test(withoutTrailingSlash) ? withoutTrailingSlash[0].toLowerCase() + withoutTrailingSlash.slice(1) : withoutTrailingSlash;
}

// packages/shared/src/asset-markup/artifact-role.ts
var PROCESS_EXTENSIONS = new Set(
  [
    "c cc cpp cxx cs go h hh hpp java js jsx kt kts mjs cjs php py ipynb rb rs scala groovy swift ts tsx vue svelte",
    "m mm pl lua r dart ex exs erl hs clj sh bash zsh fish ps1 bat cmd sql",
    "css scss sass less map gradle cmake proto thrift graphql gql",
    "log out err trace diff patch",
    "cfg conf env ini lock properties toml yaml yml"
  ].flatMap((group) => group.split(" "))
);
var PROCESS_FILE_NAME = /^(?:generation[-_](?:request|receipt)|tool[-_](?:trace|calls)|runtime[-_](?:events|trace))(?=[-_.]|$)/i;
function fallbackArtifactRole(path6) {
  if (isHttpUrl(path6)) return "evidence";
  const name = (path6.trim().split(/[?#]/)[0] ?? "").split(/[\\/]/).pop() ?? "";
  if (PROCESS_FILE_NAME.test(name)) return "process";
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return "evidence";
  return PROCESS_EXTENSIONS.has(name.slice(dot + 1).toLowerCase()) ? "process" : "evidence";
}
function trimTrailingSlashes2(value) {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}
function collapseSlashes(value) {
  let out = "";
  let previousSlash = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    const isSlash = char === "/" || char === "\\";
    if (isSlash) {
      if (!previousSlash) out += "/";
      previousSlash = true;
    } else {
      out += char;
      previousSlash = false;
    }
  }
  return out;
}
function trimLeadingDotSlashes(value) {
  let start = 0;
  while (value.startsWith("./", start)) start += 2;
  return value.slice(start);
}
function normalizedArtifactPath(path6) {
  const trimmed = path6.trim();
  if (isHttpUrl(trimmed)) return trimTrailingSlashes2(trimmed);
  const withoutScheme = trimmed.length >= 7 && trimmed.slice(0, 7).toLowerCase() === "file://" ? trimmed.slice(7) : trimmed;
  const localPath = trimTrailingSlashes2(trimLeadingDotSlashes(collapseSlashes(withoutScheme)));
  return /^[A-Za-z]:\//u.test(localPath) ? normalizeAssetPathKey(localPath) : localPath;
}
function sameArtifactPath(a, b) {
  const left = normalizedArtifactPath(a);
  const right = normalizedArtifactPath(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (isHttpUrl(left) || isHttpUrl(right)) return false;
  const [longer, shorter] = left.length >= right.length ? [left, right] : [right, left];
  return !shorter.startsWith("/") && longer.endsWith(`/${shorter}`);
}
function listed(list, path6) {
  return list?.some((entry) => sameArtifactPath(entry, path6)) === true;
}
function resolveArtifactRole(facts) {
  if (facts.user) return { role: facts.user, source: "user" };
  if (facts.inCoordinator) return { role: facts.declared ?? "deliverable", source: "bunny" };
  const completion = facts.completion;
  const recorded = completion?.deliverables !== void 0;
  if (recorded && completion?.namedByBunny) {
    if (listed(completion.deliverables, facts.path))
      return { role: "deliverable", source: "bunny" };
    if (facts.declared === "deliverable") return { role: "evidence", source: "bunny" };
  }
  if (!recorded && facts.attachedByBunny) return { role: "deliverable", source: "bunny" };
  if (facts.declared) return { role: facts.declared, source: "task" };
  if (recorded && listed(completion?.deliverables, facts.path))
    return { role: "deliverable", source: "task" };
  return { role: fallbackArtifactRole(facts.path), source: "system" };
}

// packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/contract.ts
var ASSIGNMENT_SEND_REASONS = [
  "rework",
  "supplement",
  "decision"
];

// packages/local-runtime-v2/src/infra/file/jsonl.ts
import { Buffer as Buffer2 } from "node:buffer";
import { randomUUID } from "node:crypto";
import { chmod, copyFile, link, mkdir, open, readFile as readFile2, rename, rm, stat as stat2 } from "node:fs/promises";
import { basename as basename2, dirname, join } from "node:path";

// packages/shared/src/logging/structured-logger.ts
import path from "node:path";
import { createWriteStream } from "node:fs";
import { Writable } from "node:stream";
import pino from "pino";
import pinoPretty from "pino-pretty";
function getCallerLocation() {
  const { stack } = new Error();
  if (!stack) return void 0;
  const stackLines = stack.split("\n").slice(1);
  let fallback;
  for (const line of stackLines) {
    if (line.includes("structured-logger.ts") || line.includes("logger.ts") || line.includes("node:internal")) {
      continue;
    }
    const match = line.match(/at\s+(?:.+\s+\()?(.+):(\d+):(\d+)\)?$/);
    if (!match) continue;
    const rawPath = match[1]?.replace(/^file:\/\//, "");
    const lineNumber = match[2];
    if (!rawPath || !lineNumber) continue;
    if (rawPath.includes("/node_modules/") || rawPath.includes("/pino/")) continue;
    const location = `${path.basename(rawPath)}:${lineNumber}`;
    if (rawPath.includes("/packages/") || rawPath.includes("/src/")) return location;
    fallback = fallback ?? location;
  }
  return fallback;
}
function createPrettyStream(options) {
  const standardKeys = /* @__PURE__ */ new Set(["level", "time", "pid", "hostname", "source", "msg", "traceId"]);
  return pinoPretty({
    colorize: options?.colorize ?? false,
    destination: options?.destination ?? process.stdout,
    translateTime: "SYS:HH:MM:ss.l",
    ignore: "pid,hostname",
    singleLine: true,
    hideObject: true,
    messageFormat: (log, messageKey) => {
      const source = log.source ?? "";
      const traceId = log.traceId;
      const msg = log[messageKey] ?? "";
      const extras = {};
      for (const key of Object.keys(log)) {
        if (!standardKeys.has(key)) extras[key] = log[key];
      }
      const jsonStr = Object.keys(extras).length > 0 ? ` ${JSON.stringify(extras)}` : "";
      const traceSuffix = traceId ? ` [${traceId}]` : "";
      return `[${String(source)}]${traceSuffix} ${String(msg)}${jsonStr}
`;
    }
  });
}
function createStructuredLogger(options = {}) {
  const env = options.env ?? process.env;
  const isDev = env.NODE_ENV !== "production";
  const level = options.level ?? env.LOG_LEVEL ?? "info";
  const baseOptions = {
    level,
    mixin() {
      const source = getCallerLocation();
      return source ? { source } : {};
    }
  };
  const primary = options.destination ?? process.stdout;
  const destination = isolateLoggerDestination(
    primary,
    options.disk
  );
  return pino(
    baseOptions,
    createPrettyStream({
      colorize: options.colorize ?? isDev,
      destination
    })
  );
}
var ANSI_CSI_PATTERN = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
function stripAnsi(text) {
  return text.includes("\x1B") ? text.replace(ANSI_CSI_PATTERN, "") : text;
}
function isolateLoggerDestination(primary, disk) {
  const primaryStream = typeof primary === "number" ? fdToWritable(primary) : primary;
  return new Writable({
    autoDestroy: false,
    decodeStrings: false,
    defaultEncoding: "utf8",
    write(chunk, _encoding, cb) {
      const text = typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
      try {
        primaryStream.write(text);
      } catch {
      }
      if (disk) {
        try {
          disk.write(stripAnsi(text));
        } catch {
        }
      }
      cb();
    }
  });
}
function fdToWritable(fd) {
  return createWriteStream("", { fd, autoClose: false });
}
var LOG_METHODS = /* @__PURE__ */ new Set(["trace", "debug", "info", "warn", "error", "fatal"]);
function isContextObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v) && typeof v.traceId === "string";
}
function wrapTraceContextLogger(logger2) {
  return new Proxy(logger2, {
    get(target, prop) {
      const val = Reflect.get(target, prop, target);
      if (typeof prop === "string" && LOG_METHODS.has(prop) && typeof val === "function") {
        return (firstArg, ...rest) => {
          if (isContextObject(firstArg) && !("ctx" in firstArg)) {
            return val.call(
              target,
              { traceId: firstArg.traceId },
              ...rest
            );
          }
          if (firstArg !== null && typeof firstArg === "object" && "ctx" in firstArg) {
            const { ctx, ...others } = firstArg;
            const flat = isContextObject(ctx) ? { traceId: ctx.traceId, ...others } : { ...others };
            return val.call(target, flat, ...rest);
          }
          return val.call(target, firstArg, ...rest);
        };
      }
      return typeof val === "function" ? val.bind(target) : val;
    }
  });
}

// packages/shared/src/local-runtime-logging/logger.ts
var baseLogger = wrapTraceContextLogger(createStructuredLogger());
var logger = {
  info(fields, message) {
    baseLogger.info(fields, message);
  },
  warn(fields, message) {
    baseLogger.warn(fields, message);
  },
  error(fields, message) {
    baseLogger.error(fields, message);
  },
  ctxInfo(ctx, fields, message) {
    baseLogger.info({ ctx, ...fields }, message);
  },
  ctxWarn(ctx, fields, message) {
    baseLogger.warn({ ctx, ...fields }, message);
  },
  ctxError(ctx, fields, message) {
    baseLogger.error({ ctx, ...fields }, message);
  }
};

// packages/local-runtime-v2/src/infra/file/jsonl.ts
var FILE_LOCK_RETRY_DELAYS_MS = [50, 100, 200, 400, 800];
var TRANSIENT_FILE_LOCK_CODES = /* @__PURE__ */ new Set(["EPERM", "EACCES", "EBUSY"]);
var STREAM_CHUNK_BYTES = 256 * 1024;
var JSONL_PREFIX_SAMPLE_BYTES = 4 * 1024;
async function replaceFileAtomically(filePath, contents, validateTemporary) {
  const payload = typeof contents === "string" ? Buffer2.from(contents, "utf8") : contents;
  const parentPath = dirname(filePath);
  const temporaryPath = join(
    parentPath,
    `.${basename2(filePath)}.${process.pid}.${randomUUID()}.tmp`
  );
  await mkdir(parentPath, { recursive: true });
  let handle;
  let temporaryCreated = false;
  let renamed = false;
  try {
    handle = await open(temporaryPath, "wx", 384);
    temporaryCreated = true;
    await handle.writeFile(payload);
    await handle.sync();
    await handle.close();
    handle = void 0;
    if (validateTemporary) {
      await validateTemporary(temporaryPath);
      await syncFile(temporaryPath);
    }
    await renameWithRetries(temporaryPath, filePath);
    renamed = true;
  } catch (error) {
    if (handle) await closeBestEffort(handle);
    if (temporaryCreated && !renamed) await removeBestEffort(temporaryPath);
    throw error;
  }
  await syncDirectoryBestEffort(parentPath);
}
async function syncFile(filePath) {
  const handle = await open(filePath, "r+");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}
async function renameWithRetries(temporaryPath, filePath) {
  await withFileLockRetries("rename", filePath, () => rename(temporaryPath, filePath));
}
async function withFileLockRetries(operation, filePath, run) {
  let waitedMs = 0;
  let lockCode;
  for (let attempt = 1; ; attempt += 1) {
    const retry = (outcome2, code) => ({
      operation,
      filePath,
      code,
      attempts: attempt,
      waitedMs,
      outcome: outcome2
    });
    try {
      const result = await run();
      logFileLockRetry(retry("recovered", lockCode));
      return result;
    } catch (error) {
      const code = transientFileLockCode(error);
      const delayMs = code === void 0 ? void 0 : FILE_LOCK_RETRY_DELAYS_MS[attempt - 1];
      if (delayMs === void 0) {
        logFileLockRetry(retry(code ? "exhausted" : "failed", code ?? lockCode));
        throw error;
      }
      lockCode = code;
      await sleep(delayMs);
      waitedMs += delayMs;
    }
  }
}
function transientFileLockCode(error) {
  if (typeof error !== "object" || error === null) return void 0;
  const code = error.code;
  return code !== void 0 && TRANSIENT_FILE_LOCK_CODES.has(code) ? code : void 0;
}
function logFileLockRetry(retry) {
  if (retry.code === void 0) return;
  logger.warn(
    {
      operation: retry.operation,
      code: retry.code,
      attempts: retry.attempts,
      waited_ms: retry.waitedMs,
      outcome: retry.outcome,
      file: basename2(retry.filePath)
    },
    "[jsonl] file held by another process"
  );
}
async function sleep(delayMs) {
  await new Promise((resolve3) => {
    setTimeout(resolve3, delayMs);
  });
}
async function closeBestEffort(handle) {
  try {
    await handle.close();
  } catch {
  }
}
async function removeBestEffort(filePath) {
  try {
    await rm(filePath, { force: true });
  } catch {
  }
}
async function syncDirectoryBestEffort(directoryPath) {
  let handle;
  try {
    handle = await open(directoryPath, "r");
    await handle.sync();
  } catch {
  } finally {
    if (handle) {
      try {
        await handle.close();
      } catch {
      }
    }
  }
}

// packages/local-runtime-v2/src/service/session-system/files/library/space-directory.ts
var SPACE_ARTIFACTS_DIR = "artifacts";

// packages/agent-core/src/protocol/agent-message.ts
var RespDataType = {
  /** Complete `AgentMessage` (closed turn). */
  AgentMessage: 2,
  /** Streaming `AgentMessageChunk` (delta). */
  AgentMessageChunk: 6,
  /** Liveness ping — no payload. */
  Heartbeat: 10
};
var ToolCallStatus = {
  Start: 1,
  Finished: 2,
  Failed: 3,
  Preparing: 4,
  Prepared: 5
};
var MsgType = {
  AgentContent: 1,
  AgentToolCall: 2,
  SystemEvent: 3
};

// packages/agent-modules/context-manager/src/token-estimator.ts
import { Buffer as Buffer3 } from "node:buffer";
import { createHash } from "node:crypto";
import { countTokens as countO200kBase } from "gpt-tokenizer/encoding/o200k_base";
var MESSAGE_STRUCTURAL_OVERHEAD = 4;
var VISUAL_TOKEN_STAND_IN = 4800;
var MAX_EXACT_TOKENIZER_CHARS = 4096;
var MAX_EXACT_SYMBOL_RUN_CHARS = 256;
var CHAR_CLASS_SPACE = 1;
var CHAR_CLASS_LETTER = 2;
var CHAR_CLASS_NUMBER = 3;
var CHAR_CLASS_MARK = 4;
var CHAR_CLASS_SYMBOL = 5;
var WHITESPACE = /\s/u;
var UNICODE_LETTER = /\p{L}/u;
var UNICODE_NUMBER = /\p{N}/u;
var UNICODE_MARK = /\p{M}/u;
var bmpCharClasses;
function classifyCharacter(character) {
  const codePoint = character.codePointAt(0) ?? 0;
  if (codePoint > 65535) return classifyUnicodeCharacter(character);
  bmpCharClasses ??= new Uint8Array(65536);
  const cached = bmpCharClasses[codePoint] ?? 0;
  if (cached !== 0) return cached;
  const charClass = classifyUnicodeCharacter(character);
  bmpCharClasses[codePoint] = charClass;
  return charClass;
}
function classifyUnicodeCharacter(character) {
  if (WHITESPACE.test(character)) return CHAR_CLASS_SPACE;
  if (UNICODE_LETTER.test(character)) return CHAR_CLASS_LETTER;
  if (UNICODE_NUMBER.test(character)) return CHAR_CLASS_NUMBER;
  if (UNICODE_MARK.test(character)) return CHAR_CLASS_MARK;
  return CHAR_CLASS_SYMBOL;
}
function pieceClassOf(charClass, previousPieceClass) {
  if (charClass !== CHAR_CLASS_MARK) return charClass;
  return previousPieceClass === CHAR_CLASS_SYMBOL ? CHAR_CLASS_SYMBOL : CHAR_CLASS_LETTER;
}
function maxRunLength(pieceClass) {
  if (pieceClass === CHAR_CLASS_NUMBER) return Number.POSITIVE_INFINITY;
  if (pieceClass === CHAR_CLASS_LETTER) return MAX_EXACT_TOKENIZER_CHARS;
  return MAX_EXACT_SYMBOL_RUN_CHARS;
}
function splitIntoBoundedRuns(text) {
  const segments = [];
  let segmentStart = 0;
  let offset = 0;
  let alphanumericRunLength = 0;
  let pieceClass = 0;
  let runLength = 0;
  for (const character of text) {
    const charClass = classifyCharacter(character);
    if (charClass === CHAR_CLASS_LETTER || charClass === CHAR_CLASS_NUMBER) {
      alphanumericRunLength += 1;
      if (alphanumericRunLength > MAX_EXACT_TOKENIZER_CHARS) return void 0;
    } else {
      alphanumericRunLength = 0;
    }
    const nextPieceClass = pieceClassOf(charClass, pieceClass);
    runLength = nextPieceClass === pieceClass ? runLength + 1 : 1;
    pieceClass = nextPieceClass;
    if (runLength > maxRunLength(pieceClass)) {
      segments.push(text.slice(segmentStart, offset));
      segmentStart = offset;
      runLength = 1;
    }
    offset += character.length;
  }
  segments.push(text.slice(segmentStart));
  return segments;
}
function estimateTextTokensUpperBound(text) {
  return Buffer3.byteLength(text, "utf8");
}
function safeJsonStringify(value) {
  try {
    return JSON.stringify(value) ?? "undefined";
  } catch {
    return "[unserializable]";
  }
}
function isVisualContentBlock(block) {
  return block.type === "image" || block.type === "video";
}
function calculateContextTokens(usage) {
  return usage.contextTokens || usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;
}
function getAssistantUsage(message) {
  if (message.role !== "assistant") return void 0;
  const m = message;
  if (m.stopReason === "aborted" || m.stopReason === "error") return void 0;
  return m.usage;
}
function getLastAssistantUsageInfo(messages) {
  let firstFreshIndex = 0;
  let compactedAt;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role !== "compactionSummary") continue;
    const summary = messages[i];
    const keptCount = summary.keptMessageCount;
    if (keptCount !== void 0) {
      if (!Number.isSafeInteger(keptCount) || keptCount < 0) return void 0;
      firstFreshIndex = i + 1 + keptCount;
    } else {
      if (!Number.isFinite(summary.timestamp)) return void 0;
      compactedAt = summary.timestamp;
      firstFreshIndex = i + 1;
    }
    break;
  }
  for (let i = messages.length - 1; i >= firstFreshIndex; i -= 1) {
    const message = messages[i];
    if (compactedAt !== void 0 && (!Number.isFinite(message.timestamp) || message.timestamp <= compactedAt)) {
      continue;
    }
    const usage = getAssistantUsage(message);
    if (usage) return { usage, index: i };
  }
  return void 0;
}
var MAX_INLINE_CACHE_KEY_UNITS = 256;
var MAX_CACHED_TEXT_ENTRIES = 32768;
var MAX_CACHED_TEXT_KEY_UNITS = 2097152;
var BpeTokenEstimator = class {
  countExactTokens;
  // Bounded content keys survive detached histories without retaining long
  // message bodies. Hash UTF-16 units so lone surrogates stay distinct.
  textTokens = /* @__PURE__ */ new Map();
  cachedTextKeyUnits = 0;
  // Whole-history passes over the same objects (checkpoint candidates, the
  // compaction trigger, usage) skip hashing and outlive LRU eviction while the
  // message is alive. The entry holds the block's own string and is compared on
  // read, so in-place edits are recounted.
  ownedTextTokens = /* @__PURE__ */ new WeakMap();
  /**
   * @param encoder Override the default o200k_base tokenizer. Tests inject
   * deterministic encoders (e.g. `text => text.split(' ')`); production passes
   * no argument so the default GPT-4o BPE token counter is used.
   *
   * The default wraps gpt-tokenizer with `allowedSpecial: 'all'`. Without it,
   * gpt-tokenizer defaults to `disallowedSpecial: 'all'` and THROWS on any
   * special-token literal (e.g. `<|endoftext|>`) appearing in transcript text.
   * Since this estimator runs inside the fail-closed `beforeLlmCall` checkpoint,
   * such a throw would abort the whole turn. We only count tokens, so treating
   * special-token literals as ordinary text is correct here.
   */
  constructor(encoder) {
    this.countExactTokens = encoder ? (text) => encoder(text).length : (text) => countO200kBase(text, { allowedSpecial: "all" });
  }
  estimateTextTokens(text) {
    return this.countText(text).tokens;
  }
  countText(text) {
    if (!text) return { tokens: 0, reusable: true };
    const key = text.length <= MAX_INLINE_CACHE_KEY_UNITS ? `text:${text}` : `sha256:${createHash("sha256").update(text, "utf16le").digest("hex")}`;
    const cached = this.textTokens.get(key);
    if (cached !== void 0) {
      this.textTokens.delete(key);
      this.textTokens.set(key, cached);
      return { tokens: cached, reusable: true };
    }
    let tokens;
    try {
      tokens = this.countBoundedExactTokens(text);
    } catch {
      return { tokens: estimateTextTokensUpperBound(text), reusable: false };
    }
    if (tokens === void 0) {
      tokens = estimateTextTokensUpperBound(text);
    } else if (!Number.isFinite(tokens) || tokens < 0) {
      return { tokens: estimateTextTokensUpperBound(text), reusable: false };
    }
    this.rememberText(key, tokens);
    return { tokens, reusable: true };
  }
  rememberText(key, tokens) {
    while (this.textTokens.size > 0 && (this.textTokens.size >= MAX_CACHED_TEXT_ENTRIES || this.cachedTextKeyUnits + key.length > MAX_CACHED_TEXT_KEY_UNITS)) {
      const oldest = this.textTokens.keys().next().value;
      if (oldest === void 0) break;
      this.textTokens.delete(oldest);
      this.cachedTextKeyUnits -= oldest.length;
    }
    this.textTokens.set(key, tokens);
    this.cachedTextKeyUnits += key.length;
  }
  /** Counts the one text field of `owner` (a content block, or a message with string content). */
  estimateOwnedText(owner, text) {
    const owned = this.ownedTextTokens.get(owner);
    if (owned !== void 0 && owned.text === text) return owned.tokens;
    const count = this.countText(text);
    if (count.reusable) this.ownedTextTokens.set(owner, { text, tokens: count.tokens });
    else this.ownedTextTokens.delete(owner);
    return count.tokens;
  }
  /** `undefined` selects the UTF-8 byte upper bound. */
  countBoundedExactTokens(text) {
    if (text.length <= MAX_EXACT_SYMBOL_RUN_CHARS) return this.countExactTokens(text);
    const segments = splitIntoBoundedRuns(text);
    if (!segments) return void 0;
    let tokens = 0;
    for (const segment of segments) {
      const segmentTokens = this.countExactTokens(segment);
      if (!Number.isFinite(segmentTokens) || segmentTokens < 0) return void 0;
      tokens += segmentTokens;
    }
    return tokens;
  }
  estimateVisualTokens() {
    return VISUAL_TOKEN_STAND_IN;
  }
  estimateMessage(message) {
    let tokens = MESSAGE_STRUCTURAL_OVERHEAD;
    switch (message.role) {
      case "user": {
        const content = message.content;
        if (typeof content === "string") {
          tokens += this.estimateOwnedText(message, content);
        } else if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === "text" && block.text) {
              tokens += this.estimateOwnedText(block, block.text);
            } else if (isVisualContentBlock(block)) {
              tokens += this.estimateVisualTokens();
            }
          }
        }
        return tokens;
      }
      case "assistant": {
        const assistant = message;
        for (const block of assistant.content) {
          if (block.type === "text") {
            tokens += this.estimateOwnedText(block, block.text);
          } else if (block.type === "thinking") {
            tokens += this.estimateOwnedText(block, block.thinking);
          } else if (block.type === "toolCall") {
            tokens += this.estimateTextTokens(block.name);
            tokens += this.estimateTextTokens(safeJsonStringify(block.arguments));
          }
        }
        return tokens;
      }
      case "toolResult":
      case "custom": {
        const content = message.content;
        if (typeof content === "string") {
          tokens += this.estimateOwnedText(message, content);
        } else if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === "text" && typeof block.text === "string") {
              tokens += this.estimateOwnedText(block, block.text);
            } else if (isVisualContentBlock(block)) {
              tokens += this.estimateVisualTokens();
            }
          }
        }
        return tokens;
      }
      case "bashExecution": {
        const m = message;
        tokens += this.estimateTextTokens(m.command ?? "");
        tokens += this.estimateTextTokens(m.output ?? "");
        return tokens;
      }
      case "branchSummary":
      case "compactionSummary": {
        const m = message;
        tokens += this.estimateOwnedText(message, m.summary ?? "");
        return tokens;
      }
    }
    return tokens;
  }
  estimateMessages(messages) {
    let total = 0;
    for (const message of messages) {
      total += this.estimateMessage(message);
    }
    return total;
  }
  estimateContextTokens(messages) {
    const info = getLastAssistantUsageInfo(messages);
    if (!info) {
      const trailing = this.estimateMessages(messages);
      return {
        tokens: trailing,
        usageTokens: 0,
        trailingTokens: trailing,
        lastUsageIndex: null
      };
    }
    const usageTokens = calculateContextTokens(info.usage);
    let trailingTokens = 0;
    for (let i = info.index + 1; i < messages.length; i += 1) {
      trailingTokens += this.estimateMessage(messages[i]);
    }
    return {
      tokens: usageTokens + trailingTokens,
      usageTokens,
      trailingTokens,
      lastUsageIndex: info.index
    };
  }
};
var defaultInstance;
function createDefaultTokenEstimator() {
  defaultInstance ??= new BpeTokenEstimator();
  return defaultInstance;
}

// packages/shared/src/byok-error-attribution.ts
var BYOK_UPSTREAM_ERROR_PREFIX = "BYOK upstream error";
var LEGACY_BYOK_MESSAGE_RE = /^BYOK provider (?<providerId>.+?) upstream error:\s*(?<detail>[\s\S]*)$/u;
var ERROR_LINE_PREFIX_RE = /^\[Error\]\s*/iu;
function byokProviderErrorDetail(text) {
  const raw = normalizedText(text);
  if (raw.startsWith(BYOK_UPSTREAM_ERROR_PREFIX)) {
    const payload = readEnvelope(raw);
    const inner = trimmedText(payload?.errorDetail) ?? trimmedText(payload?.message);
    if (!inner) return void 0;
    return legacyDetail(inner) ?? inner;
  }
  return legacyDetail(raw) ?? raw;
}
function normalizedText(text) {
  return text.trim().replace(ERROR_LINE_PREFIX_RE, "");
}
function legacyDetail(raw) {
  return LEGACY_BYOK_MESSAGE_RE.exec(raw)?.groups?.detail?.trim();
}
function readEnvelope(raw) {
  return parseJsonObject(raw) ?? readEnvelopeFields(raw);
}
function parseJsonObject(raw) {
  const start = raw.indexOf("{");
  if (start < 0) return void 0;
  try {
    const parsed = JSON.parse(raw.slice(start));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : void 0;
  } catch {
    return void 0;
  }
}
function readEnvelopeFields(raw) {
  const fields = {};
  for (const key of ["message", "errorDetail", "errorProviderId"]) {
    const encoded = new RegExp(`"${key}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")`, "u").exec(raw)?.[1];
    if (!encoded) continue;
    try {
      fields[key] = JSON.parse(encoded);
    } catch {
    }
  }
  const errorCode2 = /"errorCode"\s*:\s*(\d+)/u.exec(raw)?.[1];
  if (errorCode2) fields.errorCode = Number(errorCode2);
  return Object.keys(fields).length > 0 ? fields : void 0;
}
function trimmedText(value) {
  return typeof value === "string" ? value.trim() || void 0 : void 0;
}

// packages/shared/src/local-resource-errors.ts
var LOCAL_RESOURCE_ERROR_KIND_BY_CODE = /* @__PURE__ */ new Map([
  ["ENOSPC", "local_disk_full"],
  ["EDQUOT", "local_disk_full"],
  ["EMFILE", "local_fd_exhausted"],
  ["ENFILE", "local_fd_exhausted"],
  ["ENOMEM", "local_out_of_memory"]
]);
var MAX_ERROR_DEPTH = 4;
var MAX_ERRORS_VISITED = 32;
function classifyLocalResourceError(error) {
  const queue = [
    { value: error, depth: 0 }
  ];
  const seen = /* @__PURE__ */ new Set();
  while (seen.size < MAX_ERRORS_VISITED) {
    const item = queue.shift();
    if (!item) break;
    const { value, depth } = item;
    if (typeof value !== "object" || value === null || seen.has(value)) continue;
    seen.add(value);
    const code = ownDataProperty(value, "code");
    const kind = typeof code === "string" ? LOCAL_RESOURCE_ERROR_KIND_BY_CODE.get(code) : void 0;
    if (kind) return kind;
    if (depth >= MAX_ERROR_DEPTH) continue;
    for (const next of nestedErrors(value)) queue.push({ value: next, depth: depth + 1 });
  }
  return void 0;
}
function nestedErrors(value) {
  const errors = ownDataProperty(value, "errors");
  return [
    ownDataProperty(value, "cause"),
    ownDataProperty(value, "error"),
    ...Array.isArray(errors) ? errors.slice(0, MAX_ERRORS_VISITED) : []
  ];
}
function ownDataProperty(value, key) {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && "value" in descriptor ? descriptor.value : void 0;
  } catch {
    return void 0;
  }
}

// packages/shared/src/platform-error-codes.ts
var USER_SEND_RESTRICTED_ERROR_CODE = 40320;

// packages/shared/src/llm-error-classifier.ts
var PROVIDER_REFUSAL_MESSAGE_RES = [
  /\bstop_reason:\s*refusal\b/i,
  /\bflagged as potentially violating our usage policy\b/i,
  /["'](?:code|type)["']\s*:\s*["'](?:invalid_prompt|content_policy_violation)["']/i,
  /^(?:(?:\[Error\]|Error:)\s*)?(?:[45]\d\d[: ]\s*)?(?:invalid_prompt|content_policy_violation)(?:\s*:|\s*$)/i,
  /\bcontent_policy_rejected\b/i,
  /\brefused this request\b[\s\S]{0,200}?\b(?:safety|policy|moderation|content[_ ]?filter)\b/i,
  /\bblocked by\b[\s\S]{0,80}?\busage policy\b/i
];
function isLLMProviderRefusalMessage(message) {
  if (typeof message !== "string") return false;
  const detail = byokProviderErrorDetail(message);
  return detail !== void 0 && PROVIDER_REFUSAL_MESSAGE_RES.some((pattern) => pattern.test(detail));
}
var INCOMPLETE_STREAM_GUARD_MESSAGE_RE = /\bstream ended (?:without (?:stop_reason|message_start)|before message_stop)\b/;
function isLLMIncompleteStreamMessage(message) {
  return typeof message === "string" && INCOMPLETE_STREAM_GUARD_MESSAGE_RE.test(message);
}
var EMPTY_FACTS = () => ({
  explicitAbort: false,
  timeout: false,
  signals: /* @__PURE__ */ new Set()
});
var SAFE_NETWORK_CODES = /* @__PURE__ */ new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EPIPE",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "ENETDOWN",
  "EADDRNOTAVAIL",
  "UND_ERR_SOCKET",
  "ERR_STREAM_PREMATURE_CLOSE",
  "ENOTFOUND",
  "ETIMEDOUT",
  "ESOCKETTIMEDOUT",
  "ECONNABORTED",
  "ERR_CONNECTION_REFUSED",
  "ERR_CONNECTION_RESET",
  "ERR_CONNECTION_CLOSED",
  "ERR_NETWORK_IO_SUSPENDED",
  "ERR_NETWORK_CHANGED",
  "ERR_NAME_NOT_RESOLVED",
  "ERR_INTERNET_DISCONNECTED",
  "ERR_ADDRESS_UNREACHABLE",
  "ERR_PROXY_CONNECTION_FAILED",
  "ERR_HTTP2_PROTOCOL_ERROR",
  "ERR_HTTP2_STREAM_ERROR",
  "NGHTTP2_INTERNAL_ERROR",
  "NGHTTP2_REFUSED_STREAM",
  "NGHTTP2_CANCEL",
  // Retry this record-integrity failure, not arbitrary TLS/certificate errors.
  "ERR_SSL_BAD_RECORD_MAC_ALERT",
  "ERR_TIMED_OUT",
  "ERR_CONNECTION_TIMED_OUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT"
]);
var CONNECTION_ERROR_MESSAGE_RE = /Connection error\.?/i;
var ABORT_MESSAGE_RE = /\babort(?:ed|ing)?\b/i;
var TRANSIENT_TIMEOUT_MESSAGE_RE = /\b(?:timed?\s*out|timeout|ETIMEDOUT|ESOCKETTIMEDOUT|ECONNABORTED|UND_ERR_(?:CONNECT|HEADERS|BODY)_TIMEOUT)\b/i;
var TRANSIENT_NETWORK_MESSAGE_RE = /\b(?:ECONNREFUSED|ECONNRESET|EPIPE|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|ENETDOWN|EADDRNOTAVAIL|fetch failed|network(?:_error)?)\b/i;
var SAFE_TRANSPORT_NETWORK_MESSAGE_RE = /\b(?:ECONNREFUSED|ECONNRESET|EPIPE|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|ENETDOWN|EADDRNOTAVAIL|fetch failed)\b/i;
var CHROMIUM_NETWORK_MESSAGE_RE = /\bnet::ERR_(?:CONNECTION_(?:RESET|CLOSED|REFUSED)|NETWORK_IO_SUSPENDED|NETWORK_CHANGED|NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|ADDRESS_UNREACHABLE|PROXY_CONNECTION_FAILED|HTTP2_(?:PROTOCOL|STREAM)_ERROR|SSL_BAD_RECORD_MAC_ALERT)\b/i;
var CHROMIUM_TIMEOUT_MESSAGE_RE = /\bnet::ERR_(?:TIMED_OUT|CONNECTION_TIMED_OUT)\b/i;
var STREAM_DISCONNECT_MESSAGE_RE = /\b(?:UND_ERR_SOCKET|ERR_STREAM_PREMATURE_CLOSE|socket hang up|NGHTTP2_(?:INTERNAL_ERROR|REFUSED_STREAM|CANCEL)|HTTP2(?:StreamReset|RefusedStream))\b|\bstream ended without any message events\b|\bStream ended without (?:a finish reason|finish_reason)\b|\bstream closed before a (?:finish_reason|terminal response event)\b|\bCodex stream ended before terminal completion event\b|\bWebSocket stream closed before response\.completed\b|\bhttp2 request did not get a response\b|\bupstream connect error or disconnect\/reset before headers\b|\bother side closed\b|\bunexpected end of file\b|\bProvider finish_reason:\s*network_error\b/i;
var LLM_OVERLOADED_MESSAGE_RE = /\b529\b|cluster\s+overload|\boverloaded_error\b|\bserver_is_overloaded\b|\boverloaded\b/i;
var LLM_TRANSIENT_SERVER_ERROR_TYPE_RE = /["'](?:type|code)["']\s*:\s*["'](?:api_error|server_error|internal_error|internal_server_error|service_unavailable|slow_down)["']|\b(?:ServiceUnavailableException|InternalServerException|ModelStreamErrorException)\b/i;
var LLM_IMAGE_LIMIT_MESSAGE_RE = /\btoo many images\b|\b(?:max|maximum) (?:number of |of \d+ )?images\b|\bnumber of images\b[^.]{0,40}\bexceed|\bimages? (?:count |limit )?exceed(?:s|ed)?\b|\bat most \d+ images?\b|\bImageCountLimitExceeded/i;
var LLM_INVALID_REQUEST_MESSAGE_RE = /\binvalid_request_error\b/i;
var LLM_INVALID_ARGUMENT_MESSAGE_RE = /\binvalid_argument\b|\bthere is an issue with this request\b/i;
var LLM_REQUEST_TOO_LARGE_MESSAGE_RES = [
  // OpenRouter reports the same limits as `payload_too_large` / `image_too_large`.
  /\brequest_too_large\b|\bREQUEST_BODY_TOO_LARGE\b|\bpayload_too_large\b|\bimage_too_large\b/i,
  /\brequest entity too large\b|\bpayload too large\b/i,
  /\binput is too long\b/i,
  /\b(?:request|body)(?: body)? (?:is )?too large\b/i,
  /\bexceeds? (?:the )?max(?:imum)? (?:allowed )?(?:request |body |payload )?size\b/i,
  /\blength limit exceeded\b/i,
  // Gemini API / Vertex AI: `Request payload size exceeds the limit: 20971520 bytes.`
  /\brequest payload size exceeds the limit\b/i,
  // Tencent Cloud API (Hunyuan): `RequestSizeLimitExceeded`, `Your current request size exceed max 10485760B`.
  /\bRequestSizeLimitExceeded\b|\brequest size exceeds? max\b/i,
  // Kimi: `total message size 5943865 exceeds limit 2097152`.
  /\btotal message size \d+ exceeds limit\b/i,
  // OpenAI per-field limit on message content (not the `user` field):
  // `Invalid 'messages[1].content': string too long. Expected a string with maximum length ...`.
  /\binvalid '(?:messages|input)\b[^']*': string too long\b/i,
  /\b413\b/,
  /\bimages? (?:exceeds?|is too large|too large)\b/i,
  /\bimage dimensions? exceeds?\b/i,
  // DashScope (Qwen-VL): `Exceeded limit on max bytes per data-uri item : 10485760`, `Multimodal file size is too large`.
  /\bexceeded limit on max bytes per data-uri item\b|\bmultimodal file size is too large\b/i,
  // Azure OpenAI: `The image size must be greater than zero and cannot exceed 20971520 bytes.`;
  // OpenAI: `You uploaded an unsupported image. Please make sure your image is below 20 MB in size`.
  /\bimage size must be greater than zero and cannot exceed\b|\bimage is below \d+ ?MB\b/i,
  // Messages API: `A maximum of 100 PDF pages may be provided.`
  /\bmaximum of \d+ PDF pages\b/i
];
var LLM_CONTEXT_OVERFLOW_MESSAGE_RES = [
  // Messages API: `prompt is too long: N tokens > M maximum`, `input length and `max_tokens` exceed context limit: ...`.
  /\bprompt is too long\b|\bexceeds? (?:the )?context limit\b/i,
  // MiniMax: `invalid params, context window exceeds limit (2013)`.
  /\bcontext window exceeds limit\b/i,
  // OpenAI: `Your input exceeds the context window of this model`, `Input tokens exceed the configured limit of 272000 tokens`.
  /\bexceeds the context window\b|\binput tokens exceed the configured limit\b/i,
  // OpenAI / DeepSeek / OpenRouter: `This model's maximum context length is N tokens`.
  /\bmaximum context length\b|\bmodel'?s maximum context limit\b/i,
  // Bedrock: `Input is too long for requested model.`; Bedrock Mantle: `prompt tokens (N) exceed model maximum (M)`.
  /\binput is too long for requested model\b|\bprompt tokens \(\d+\) exceed model maximum\b/i,
  /\bcontext[_ ]length[_ ]exceeded\b|\bmodel_context_window_exceeded\b/i,
  // Gemini API: `The input token count (N) exceeds the maximum number of tokens allowed (M).`;
  // Vertex AI: `Unable to submit request because the input token count is N but model only supports up to M.`
  /\bexceeds the maximum number of tokens allowed\b|\binput token count is \d+ but model only supports up to\b/i,
  // Kimi: `Your request exceeded model token limit: N`, `k3-256k supports only 256K context.`, `model max length exceeded`.
  /\bexceeded model token limit\b|\bsupports only \d+k context\b|\bmodel max length exceeded\b/i,
  // Zhipu / Z.AI: `Prompt exceeds max length` and `Prompt 超长` (1261), Coding Plan
  // `tokens in request more than max tokens allowed` (1210).
  /\bprompt exceeds max(?:imum)? length\b|prompt\s*超长|\btokens in request more than max tokens allowed\b/i,
  // DashScope (Qwen): `Range of input length should be [1, N]`, `Total message token length exceed model limit`.
  /\brange of input length should be\b|\btotal message token length exceeds? model limit\b/i,
  // Together: `is longer than the model's context length`; llama.cpp: `exceeds the available context size`.
  /\bis longer than the model'?s context length\b|\bexceeds the available context size\b/i
];
var LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODES = [2056, 2067];
var LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODE_SET = new Set(
  LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODES
);
var LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODE_RE = /\b(?:2056|2067)\b/u;
var LLM_TIMEOUT_UPSTREAM_STATUS_CODE = 2066;
var LLM_TIMEOUT_UPSTREAM_STATUS_CODE_RE = /\b2066\b/u;
var LLM_STREAM_INTERVAL_TIMEOUT_MESSAGE_RE = /\bunknown error,\s*715\b|\boutput chunk interval timeout\b/i;
var LLM_STREAM_SOCKET_CLOSED_CODES = /* @__PURE__ */ new Set(["UND_ERR_SOCKET"]);
function isLLMUsageLimitUpstreamStatusCode(statusCode) {
  return statusCode !== void 0 && LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODE_SET.has(statusCode);
}
function normalizeLLMError(input) {
  try {
    const facts = EMPTY_FACTS();
    const signals = facts.signals;
    facts.explicitAbort = input.explicitAbort === true || input.finishReason === "aborted";
    if (input.finishReason === "length") signals.add("length");
    if (input.finishReason === "content-filter" || input.finishReason === "content_filter") {
      signals.add("content_filter");
    }
    const localResource = classifyLocalResourceError(
      input.raw !== void 0 ? input.raw : input.providerError
    );
    if (localResource) facts.localResource = localResource;
    const extracted = safeExtract(input.raw);
    facts.httpStatus ??= validHttpStatus(input.statusCode) ?? extracted.httpStatus;
    facts.upstreamStatusCode ??= extracted.upstreamStatusCode;
    facts.providerMessageCode ??= extracted.providerMessageCode;
    facts.existingProtocolCode ??= extracted.existingProtocolCode;
    facts.explicitAbort ||= extracted.explicitAbort === true;
    facts.timeout ||= extracted.timeout === true;
    if (extracted.network) signals.add("network");
    if (extracted.socketClosed) signals.add("stream_socket_closed");
    const visibleMessage = extracted.message ?? input.errorMessage;
    if (isLLMProviderRefusalMessage(visibleMessage)) {
      signals.add("refusal");
      signals.add("content_filter");
      return { facts, ...visibleMessage ? { sanitizedMessage: visibleMessage } : {} };
    }
    const legacy = extractLegacyMessageFacts(visibleMessage);
    const message = legacy.message ?? visibleMessage;
    if (isLLMIncompleteStreamMessage(visibleMessage)) {
      signals.add("incomplete_stream");
      return { facts, ...message ? { sanitizedMessage: message } : {} };
    }
    facts.httpStatus ??= legacy.httpStatus;
    facts.upstreamStatusCode ??= legacy.upstreamStatusCode;
    facts.existingProtocolCode ??= legacy.existingProtocolCode;
    applyMessageSignals(message, facts, signals);
    if (visibleMessage && visibleMessage !== message) {
      applyRawEnvelopeSignals(sanitizeMessage(visibleMessage), facts, signals);
    }
    applyNumericSignals(facts, signals);
    return { facts, ...message ? { sanitizedMessage: message } : {} };
  } catch {
    return {
      facts: EMPTY_FACTS(),
      ...typeof input.errorMessage === "string" ? { sanitizedMessage: input.errorMessage } : {}
    };
  }
}
function isLLMRequestTooLargeMessage(message) {
  if (isLLMIncompleteStreamMessage(message)) return false;
  return typeof message === "string" && LLM_REQUEST_TOO_LARGE_MESSAGE_RES.some((pattern) => pattern.test(message));
}
function isLLMContextOverflowMessage(message) {
  return typeof message === "string" && LLM_CONTEXT_OVERFLOW_MESSAGE_RES.some((pattern) => pattern.test(message));
}
function toLLMMetricErrorKind(facts) {
  try {
    if (facts.explicitAbort) return "abort";
    if (facts.signals.has("refusal")) return "content_filter";
    if (facts.signals.has("credits_exhausted")) return "credits_exhausted";
    if (facts.signals.has("usage_limit")) return "usage_limit";
    if (facts.signals.has("tpm_rate_limit")) return "tpm_rate_limited";
    if (facts.timeout && effectiveHttpStatus(facts) === 529) return "overloaded";
    if (facts.timeout) return "timeout";
    if (facts.signals.has("content_filter")) return "content_filter";
    if (facts.signals.has("empty_response")) return "empty_response";
    if (facts.signals.has("length")) return "length";
    switch (facts.existingProtocolCode) {
      case LLM_ERROR_CODES.USAGE_LIMIT_EXCEEDED:
        return "usage_limit";
      case LLM_ERROR_CODES.LLM_CREDITS_EXHAUSTED:
        return "credits_exhausted";
      case LLM_ERROR_CODES.LLM_TPM_RATE_LIMITED:
        return "tpm_rate_limited";
      case LLM_ERROR_CODES.LLM_RATE_LIMITED:
        return "rate_limited";
      case LLM_ERROR_CODES.LLM_AUTH_ERROR:
        return "auth";
      case LLM_ERROR_CODES.LLM_CLUSTER_OVERLOADED:
        return "overloaded";
    }
    const status = effectiveHttpStatus(facts);
    if (status === 408) return "timeout";
    if (status === 429) return "rate_limited";
    if (status === 401 || status === 403) return "auth";
    if (status === 404) return "not_found";
    if (status !== void 0 && status >= 400 && status < 500) return "bad_request";
    if (status === 529 || facts.signals.has("overloaded")) return "overloaded";
    if (facts.signals.has("network")) return "network";
    if (status !== void 0 && status >= 500 || facts.signals.has("server_error")) {
      return "server_error";
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}
function safeExtract(raw) {
  const out = {};
  const seen = /* @__PURE__ */ new WeakSet();
  const queue = [{ value: raw, depth: 0 }];
  let visited = 0;
  while (queue.length > 0 && visited++ < 32) {
    const item = queue.shift();
    if (item.depth > 4 || typeof item.value !== "object" || item.value === null) continue;
    if (seen.has(item.value)) continue;
    seen.add(item.value);
    if (item.value instanceof Error || typeof DOMException !== "undefined" && item.value instanceof DOMException) {
      const builtinError = item.value;
      if (builtinError.name === "AbortError") out.explicitAbort = true;
      if (/TimeoutError/u.test(builtinError.name)) out.timeout = true;
      if (!out.message && builtinError.message) out.message = sanitizeMessage(builtinError.message);
    }
    let descriptors;
    try {
      descriptors = Object.getOwnPropertyDescriptors(item.value);
    } catch {
      continue;
    }
    const value = (key) => {
      const descriptor = descriptors[key];
      return descriptor && "value" in descriptor ? descriptor.value : void 0;
    };
    const name = value("name");
    const code = value("code");
    if (name === "AbortError") out.explicitAbort = true;
    if (typeof name === "string" && /TimeoutError/u.test(name)) out.timeout = true;
    if (typeof code === "string" && SAFE_NETWORK_CODES.has(code)) {
      out.network = true;
      if (isLLMTransportTimeoutCode(code)) out.timeout = true;
    }
    if (typeof code === "string" && LLM_STREAM_SOCKET_CLOSED_CODES.has(code)) {
      out.socketClosed = true;
    }
    const statusCode = validHttpStatus(value("statusCode")) ?? validHttpStatus(value("status"));
    out.httpStatus ??= statusCode;
    if (name === "APICallError" && statusCode === void 0 && item.value instanceof Error) {
      out.network = true;
    }
    const upstream = validInteger(value("status_code"));
    out.upstreamStatusCode ??= upstream;
    const existing = validInteger(value("errorCode"));
    out.existingProtocolCode ??= existing;
    const providerCode = validInteger(value("code"));
    if (providerCode !== void 0 && providerCode < 1e4)
      out.providerMessageCode ??= providerCode;
    const statusMessage = value("status_message") ?? value("status_msg");
    const message = value("message");
    if (typeof statusMessage === "string") out.message = sanitizeMessage(statusMessage);
    else if (!out.message && typeof message === "string") out.message = sanitizeMessage(message);
    const responseBody = value("responseBody");
    if (typeof responseBody === "string" && responseBody.length <= 64e3) {
      try {
        queue.push({ value: JSON.parse(responseBody), depth: item.depth + 1 });
      } catch {
      }
    }
    for (const key of ["cause", "error", "data"]) {
      queue.push({ value: value(key), depth: item.depth + 1 });
    }
  }
  return out;
}
function validInteger(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 2e9 ? value : void 0;
}
function validHttpStatus(value) {
  const n = validInteger(value);
  return n !== void 0 && n >= 100 && n <= 599 ? n : void 0;
}
function sanitizeMessage(message) {
  return message.slice(0, 4096);
}
function extractLegacyMessageFacts(message) {
  if (!message) return {};
  const boundedMessage = sanitizeMessage(message);
  const extracted = tryExtractFromPayload({ message: boundedMessage });
  const classified = classifyLLMErrorToCode(boundedMessage);
  const statusCode = validInteger(extracted.statusCode);
  const httpStatus = validHttpStatus(statusCode);
  return {
    ...httpStatus !== void 0 ? { httpStatus } : {},
    ...statusCode !== void 0 && httpStatus === void 0 ? { upstreamStatusCode: statusCode } : {},
    ...classified ? { existingProtocolCode: classified.status_code } : {},
    ...extracted.message ? { message: sanitizeMessage(extracted.message) } : {}
  };
}
function applyNumericSignals(facts, signals) {
  const httpStatus = effectiveHttpStatus(facts);
  if (facts.upstreamStatusCode === 1400010161 || facts.providerMessageCode === 1008 || httpStatus === 402)
    signals.add("credits_exhausted");
  if (isLLMUsageLimitUpstreamStatusCode(facts.upstreamStatusCode)) signals.add("usage_limit");
  if (facts.upstreamStatusCode === LLM_TIMEOUT_UPSTREAM_STATUS_CODE || facts.providerMessageCode === LLM_TIMEOUT_UPSTREAM_STATUS_CODE)
    facts.timeout = true;
  if (httpStatus === 429 && [2045, 2046, 2047, 1039, 1041].includes(facts.providerMessageCode ?? -1))
    signals.add("tpm_rate_limit");
}
function effectiveHttpStatus(facts) {
  return validHttpStatus(facts.upstreamStatusCode) ?? facts.httpStatus;
}
function applyMessageSignals(message, facts, signals) {
  if (!message) return;
  if (/\brequest was aborted\b/i.test(message)) facts.explicitAbort = true;
  if (/\b429\b/u.test(message) || /rate[_\s-]?limit(?:ed)?/i.test(message))
    facts.httpStatus ??= 429;
  if (LLM_OVERLOADED_MESSAGE_RE.test(message)) {
    facts.httpStatus ??= 529;
    signals.add("overloaded");
  }
  if (LLM_TRANSIENT_SERVER_ERROR_TYPE_RE.test(message)) {
    signals.add("server_error");
  }
  if (/\b(?:2045|2046|2047|1039|1041)\b/u.test(message)) signals.add("tpm_rate_limit");
  if (LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODE_RE.test(message) || /usage[_\s-](?:limit[_\s-])?(?:reached|exceeded|not[_\s-]included)/i.test(message))
    signals.add("usage_limit");
  if (/\b(?:1400010161|1008)\b/u.test(message) || /credits?\s+exhausted|insufficient\s+balance/i.test(message))
    signals.add("credits_exhausted");
  if (ABORT_MESSAGE_RE.test(message) || TRANSIENT_TIMEOUT_MESSAGE_RE.test(message) || CHROMIUM_TIMEOUT_MESSAGE_RE.test(message) || LLM_TIMEOUT_UPSTREAM_STATUS_CODE_RE.test(message))
    facts.timeout = true;
  if (CONNECTION_ERROR_MESSAGE_RE.test(message) || TRANSIENT_NETWORK_MESSAGE_RE.test(message) || STREAM_DISCONNECT_MESSAGE_RE.test(message) || CHROMIUM_NETWORK_MESSAGE_RE.test(message))
    signals.add("network");
  if (LLM_STREAM_INTERVAL_TIMEOUT_MESSAGE_RE.test(message)) {
    signals.add("stream_interval_timeout");
  }
  if (/\bempty.?response/i.test(message)) signals.add("empty_response");
  if (LLM_IMAGE_LIMIT_MESSAGE_RE.test(message)) signals.add("image_limit");
  if (LLM_INVALID_REQUEST_MESSAGE_RE.test(message)) signals.add("invalid_request");
  if (LLM_INVALID_ARGUMENT_MESSAGE_RE.test(message)) signals.add("invalid_argument");
  if (isLLMRequestTooLargeMessage(message)) signals.add("request_too_large");
  if (isLLMContextOverflowMessage(message)) signals.add("context_overflow");
  const hasStructuredError = facts.existingProtocolCode !== void 0 || effectiveHttpStatus(facts) !== void 0;
  if (!hasStructuredError && /\b(content.?filter|content.?policy|safety|blocked)\b/i.test(message))
    signals.add("content_filter");
}
function applyRawEnvelopeSignals(boundedVisible, facts, signals) {
  if (LLM_IMAGE_LIMIT_MESSAGE_RE.test(boundedVisible)) signals.add("image_limit");
  if (LLM_INVALID_REQUEST_MESSAGE_RE.test(boundedVisible)) signals.add("invalid_request");
  if (LLM_INVALID_ARGUMENT_MESSAGE_RE.test(boundedVisible)) signals.add("invalid_argument");
  if (isLLMRequestTooLargeMessage(boundedVisible)) signals.add("request_too_large");
  if (isLLMContextOverflowMessage(boundedVisible)) signals.add("context_overflow");
  if (LLM_OVERLOADED_MESSAGE_RE.test(boundedVisible)) {
    facts.httpStatus ??= 529;
    signals.add("overloaded");
  }
  if (LLM_TRANSIENT_SERVER_ERROR_TYPE_RE.test(boundedVisible)) {
    signals.add("server_error");
  }
}
function classifyFinishStepError(input) {
  const { finishReason, statusCode, errorMessage } = input;
  if (finishReason === "length") return "length";
  if (isLLMProviderRefusalMessage(errorMessage)) return "content_filter";
  if (finishReason === "content-filter" || finishReason === "content_filter") {
    return "content_filter";
  }
  if (typeof statusCode === "number") {
    if (statusCode === 429) return "rate_limited";
    if (statusCode === 401 || statusCode === 403) return "auth";
    if (statusCode === 404) return "not_found";
    if (statusCode >= 400 && statusCode < 500) return "bad_request";
  }
  if (errorMessage) {
    if (ABORT_MESSAGE_RE.test(errorMessage) || TRANSIENT_TIMEOUT_MESSAGE_RE.test(errorMessage) || CHROMIUM_TIMEOUT_MESSAGE_RE.test(errorMessage) || LLM_TIMEOUT_UPSTREAM_STATUS_CODE_RE.test(errorMessage)) {
      return "timeout";
    }
    if (CONNECTION_ERROR_MESSAGE_RE.test(errorMessage) || TRANSIENT_NETWORK_MESSAGE_RE.test(errorMessage) || STREAM_DISCONNECT_MESSAGE_RE.test(errorMessage) || CHROMIUM_NETWORK_MESSAGE_RE.test(errorMessage)) {
      return "network";
    }
    if (/\bempty.?response/i.test(errorMessage)) return "empty_response";
    if (/\b(content.?filter|content.?policy|safety|blocked)/i.test(errorMessage)) {
      return "content_filter";
    }
  }
  if (typeof statusCode === "number" && statusCode >= 500) return "server_error";
  if (finishReason === "error") return "unknown";
  return void 0;
}
function extractErrorCode(err) {
  if (typeof err !== "object" || err === null) return void 0;
  const candidate = err;
  return typeof candidate.code === "string" ? candidate.code : void 0;
}
function extractErrorMessage(err) {
  if (err instanceof Error) return err.message;
  if (typeof err !== "object" || err === null) return void 0;
  const candidate = err;
  return typeof candidate.message === "string" ? candidate.message : void 0;
}
var LLM_ERROR_STATUS_CODES = {
  /** USAGE_LIMIT_EXCEEDED — quota 满 / 用量到顶 */
  USAGE_LIMIT_EXCEEDED: 42212,
  /** LLM_CREDITS_EXHAUSTED — provider 报余额耗尽 / HTTP 402 */
  LLM_CREDITS_EXHAUSTED: 50110,
  /** daemon LLM_RATE_LIMITED — HTTP 429 */
  LLM_RATE_LIMITED: 50111,
  /** daemon LLM_AUTH_ERROR — HTTP 401/403 */
  LLM_AUTH_ERROR: 50112,
  /** daemon LLM_UPSTREAM_ERROR — generic 4xx/5xx fallback */
  LLM_UPSTREAM_ERROR: 50113,
  /** daemon LLM_MIGRATION_ERROR — OP migration path failed */
  LLM_MIGRATION_ERROR: 50114,
  /** daemon LLM_TPM_RATE_LIMITED — provider TPM/RPM short-term throttling */
  LLM_TPM_RATE_LIMITED: 50150,
  /** LLM_CLUSTER_OVERLOADED — HTTP 529 */
  LLM_CLUSTER_OVERLOADED: 50151
};
var LLM_ERROR_CODES = LLM_ERROR_STATUS_CODES;
function isClassifiedErrorStatusCode(code) {
  return code === USER_SEND_RESTRICTED_ERROR_CODE || Object.values(LLM_ERROR_CODES).includes(code);
}
var LLM_TPM_RATE_LIMIT_MESSAGE_CODE_RE = /\b(?:2045|2046|2047|1039|1041)\b/u;
function isLLMTpmRateLimitMessage(message) {
  return message !== void 0 && LLM_TPM_RATE_LIMIT_MESSAGE_CODE_RE.test(message);
}
var UPSTREAM_STATUS_CODE_MAP = {
  // MiniMax internal status: 余额不足 → 50110
  1400010161: LLM_ERROR_CODES.LLM_CREDITS_EXHAUSTED,
  // MiniMax internal status: 用量超限 → 42212
  2056: LLM_ERROR_CODES.USAGE_LIMIT_EXCEEDED,
  // Token Plan 已达限且积分自动消耗关闭 → 42212
  2067: LLM_ERROR_CODES.USAGE_LIMIT_EXCEEDED
};
function tryExtractFromPayload(raw) {
  if (typeof raw !== "object" || raw === null) return {};
  const obj = raw;
  const out = {};
  let nested = {};
  if (typeof obj.responseBody === "string") {
    try {
      const inner = JSON.parse(obj.responseBody);
      const innerExtract = tryExtractFromPayload(inner);
      nested = { ...innerExtract };
    } catch {
    }
  }
  if (typeof obj.error === "object" && obj.error !== null) {
    const innerExtract = tryExtractFromPayload(obj.error);
    nested.statusCode ??= innerExtract.statusCode;
    nested.errorCode ??= innerExtract.errorCode;
    nested.message ??= innerExtract.message;
  }
  if (typeof obj.data === "object" && obj.data !== null) {
    const innerExtract = tryExtractFromPayload(obj.data);
    nested.statusCode ??= innerExtract.statusCode;
    nested.errorCode ??= innerExtract.errorCode;
    nested.message ??= innerExtract.message;
  }
  if (typeof obj.cause === "object" && obj.cause !== null) {
    const innerExtract = tryExtractFromPayload(obj.cause);
    nested.statusCode ??= innerExtract.statusCode;
    nested.errorCode ??= innerExtract.errorCode;
    nested.message ??= innerExtract.message;
  }
  out.statusCode = nested.statusCode;
  out.errorCode = nested.errorCode;
  out.message = nested.message;
  if (out.statusCode === void 0 && typeof obj.status_code === "number") {
    out.statusCode = obj.status_code;
  }
  if (out.statusCode === void 0 && typeof obj.statusCode === "number") {
    out.statusCode = obj.statusCode;
  }
  if (out.statusCode === void 0 && typeof obj.status === "number") {
    out.statusCode = obj.status;
  }
  if (out.errorCode === void 0 && typeof obj.errorCode === "number") {
    out.errorCode = obj.errorCode;
  }
  if (out.errorCode === void 0 && typeof obj.code === "number") {
    out.errorCode = obj.code;
  }
  if (!out.message && typeof obj.message === "string") out.message = obj.message;
  if (!out.message && typeof obj.status_message === "string") out.message = obj.status_message;
  if (!out.message && typeof obj.status_msg === "string") out.message = obj.status_msg;
  if (!out.message && typeof obj.error === "string") out.message = obj.error;
  if (typeof obj.message === "string") {
    const fromMsg = extractFromMessageString(obj.message);
    out.statusCode ??= fromMsg.statusCode;
    out.errorCode ??= fromMsg.errorCode;
    if (fromMsg.message) out.message = fromMsg.message;
  }
  return out;
}
function extractFromMessageString(s) {
  const out = {};
  if (!s) return out;
  const firstBrace = s.indexOf("{");
  const lastBrace = s.lastIndexOf("}");
  const prefix2 = firstBrace > 0 ? s.slice(0, firstBrace) : s;
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const jsonSlice = s.slice(firstBrace, lastBrace + 1);
    try {
      const parsed = JSON.parse(jsonSlice);
      const innerExtract = tryExtractFromPayload(parsed);
      if (innerExtract.statusCode !== void 0) out.statusCode = innerExtract.statusCode;
      if (innerExtract.errorCode !== void 0) out.errorCode = innerExtract.errorCode;
      if (innerExtract.message) out.message = innerExtract.message;
    } catch {
    }
  }
  if (out.statusCode === void 0) {
    const m = prefix2.match(/\b([45]\d{2})\b/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n >= 400 && n <= 599) {
        out.statusCode = n;
      }
    }
  }
  return out;
}
function mapUpstreamHttpError(httpStatus) {
  if (httpStatus === 402) return LLM_ERROR_CODES.LLM_CREDITS_EXHAUSTED;
  if (httpStatus === 429) return LLM_ERROR_CODES.LLM_RATE_LIMITED;
  if (httpStatus === 529) return LLM_ERROR_CODES.LLM_CLUSTER_OVERLOADED;
  if (httpStatus === 401 || httpStatus === 403) return LLM_ERROR_CODES.LLM_AUTH_ERROR;
  if (httpStatus >= 400) return LLM_ERROR_CODES.LLM_UPSTREAM_ERROR;
  return void 0;
}
function classifyLLMErrorToCode(err) {
  const normalized = typeof err === "string" ? { message: err } : err;
  if (isLLMProviderRefusalMessage(typeof err === "string" ? err : extractErrorMessage(err))) {
    return null;
  }
  const extracted = tryExtractFromPayload(normalized);
  if (extracted.errorCode !== void 0) {
    if (isClassifiedErrorStatusCode(extracted.errorCode)) {
      return {
        status_code: extracted.errorCode,
        message: extracted.message ?? fallbackMessage(err)
      };
    }
  }
  if (isLLMIncompleteStreamMessage(extracted.message ?? fallbackMessage(err))) {
    return {
      status_code: LLM_ERROR_CODES.LLM_UPSTREAM_ERROR,
      message: extracted.message ?? fallbackMessage(err)
    };
  }
  if (extracted.statusCode !== void 0 && UPSTREAM_STATUS_CODE_MAP[extracted.statusCode]) {
    return {
      status_code: UPSTREAM_STATUS_CODE_MAP[extracted.statusCode],
      message: extracted.message ?? fallbackMessage(err)
    };
  }
  const messageOnly = classifyQuotaSignalFromMessage(extracted.message ?? fallbackMessage(err));
  if (messageOnly) return messageOnly;
  const codeMessage = extracted.message ?? fallbackMessage(err);
  const transportCode = extractErrorCode(err);
  const httpStatus = extracted.statusCode ?? (typeof err?.statusCode === "number" ? err.statusCode : void 0);
  if (httpStatus === 429 && isLLMTpmRateLimitMessage(codeMessage)) {
    return {
      status_code: LLM_ERROR_CODES.LLM_TPM_RATE_LIMITED,
      message: codeMessage
    };
  }
  if (httpStatus !== void 0 && (httpStatus < 500 || httpStatus === 529)) {
    const mapped = mapUpstreamHttpError(httpStatus);
    if (mapped !== void 0) {
      return { status_code: mapped, message: extracted.message ?? fallbackMessage(err) };
    }
  }
  const timeoutMessage = codeMessage;
  if (isLLMHttpTimeoutSignal(err, timeoutMessage)) {
    return {
      status_code: LLM_ERROR_CODES.LLM_UPSTREAM_ERROR,
      message: timeoutMessage
    };
  }
  if (httpStatus !== void 0) {
    const mapped = mapUpstreamHttpError(httpStatus);
    if (mapped !== void 0) {
      return { status_code: mapped, message: extracted.message ?? fallbackMessage(err) };
    }
  }
  const networkMessage = codeMessage;
  if (isLLMTransportNetworkSignal(networkMessage) || isLLMTransportNetworkCode(transportCode)) {
    return {
      status_code: LLM_ERROR_CODES.LLM_UPSTREAM_ERROR,
      message: networkMessage
    };
  }
  return null;
}
function isLLMHttpTimeoutSignal(err, message) {
  if (/\b(timed?\s*out|timeout|ETIMEDOUT|ESOCKETTIMEDOUT|ECONNABORTED|UND_ERR_(?:CONNECT|HEADERS|BODY)_TIMEOUT)\b/i.test(
    message
  )) {
    return true;
  }
  if (typeof err !== "object" || err === null) return false;
  const candidate = err;
  return typeof candidate.name === "string" && /\b(?:TimeoutError|ConnectTimeoutError|HeadersTimeoutError|BodyTimeoutError)\b/i.test(
    candidate.name
  ) || typeof candidate.code === "string" && isLLMTransportTimeoutCode(candidate.code);
}
function isLLMTransportTimeoutCode(code) {
  return /\b(?:ETIMEDOUT|ESOCKETTIMEDOUT|ECONNABORTED|ERR_(?:CONNECTION_)?TIMED_OUT|UND_ERR_(?:CONNECT|HEADERS|BODY)_TIMEOUT)\b/u.test(
    code
  );
}
function isLLMTransportNetworkSignal(message) {
  return CONNECTION_ERROR_MESSAGE_RE.test(message) || STREAM_DISCONNECT_MESSAGE_RE.test(message) || CHROMIUM_NETWORK_MESSAGE_RE.test(message) || SAFE_TRANSPORT_NETWORK_MESSAGE_RE.test(message);
}
function isLLMTransportNetworkCode(code) {
  return code !== void 0 && SAFE_NETWORK_CODES.has(code) && !isLLMTransportTimeoutCode(code);
}
function classifyQuotaSignalFromMessage(message) {
  if (/\b(?:1400010161|1008)\b/u.test(message) || /credits?\s+exhausted/i.test(message) || /insufficient\s+balance/i.test(message)) {
    return { status_code: LLM_ERROR_CODES.LLM_CREDITS_EXHAUSTED, message };
  }
  if (LLM_USAGE_LIMIT_UPSTREAM_STATUS_CODE_RE.test(message) || /usage\s+limit\s+exceeded/i.test(message) || /package\s+quota\s+has\s+reached(?:\s+its)?\s+limit/i.test(message)) {
    return { status_code: LLM_ERROR_CODES.USAGE_LIMIT_EXCEEDED, message };
  }
  if (/\bhibernation\b/i.test(message)) {
    return { status_code: LLM_ERROR_CODES.LLM_CREDITS_EXHAUSTED, message };
  }
  if (/requests?\s+(?:are\s+)?too\s+frequent/i.test(message)) {
    return { status_code: LLM_ERROR_CODES.LLM_RATE_LIMITED, message };
  }
  return null;
}
function fallbackMessage(err) {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "LLM call failed";
}

// packages/agent-core/src/pi-turn-runner/llm-retry-support.ts
var REFUSAL_COOLDOWN_RE = /cooling\s+down\s+after\s+refusal\b[\s\S]{0,80}?retry\s+after\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:ond)?s?)?\b/iu;
function refusalCooldownMs(...texts2) {
  for (const text of texts2) {
    const seconds = text ? Number(REFUSAL_COOLDOWN_RE.exec(text)?.[1]) : Number.NaN;
    if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1e3);
  }
  return void 0;
}

// packages/agent-tools/src/desktop/local-mavis-session-messages.ts
var SESSION_MESSAGES_DEFAULT_OUTPUT_CHARS = 2e3;
var SESSION_MESSAGES_MAX_OUTPUT_CHARS = 2e4;
var ARGS_PREVIEW_CHARS = 200;
function sessionMessagesView(args) {
  return {
    includeToolOutputs: args.include_tool_outputs === true,
    includeThinking: args.include_thinking === true,
    maxOutputChars: Math.min(
      args.max_output_chars ?? SESSION_MESSAGES_DEFAULT_OUTPUT_CHARS,
      SESSION_MESSAGES_MAX_OUTPUT_CHARS
    )
  };
}
var MESSAGE_FIELDS = [
  "msg_id",
  "msgId",
  "parent_msg_id",
  "parentMsgId",
  "turn_id",
  "turnId",
  "role",
  "msg_type",
  "msgType",
  "kind",
  "timestamp",
  "msg_content",
  "msgContent",
  "msg_content_source",
  "finish_reason",
  "source",
  "source_message_id",
  "origin",
  // Failure reasons: a preparation_error row has empty msg_content, and a
  // compaction_failed row says why only in error.
  "preparation_error",
  "error"
];
var UNDELIVERED_FIELDS = ["reason", "failure", "failed_at_ms"];
var FLAT_ATTACHMENT_FIELDS = [
  "type",
  "file_name",
  "file_path",
  "mime_type",
  "desktop_path",
  "asset_id",
  "fileName",
  "filePath",
  "mimeType",
  "desktopPath",
  "assetId"
];
var STRUCTURED_ATTACHMENT_FIELDS = {
  meta: ["attachmentType", "fileName", "mimeType", "sizeBytes"],
  local: ["assetId", "filePath", "desktopPath", "driveNodeId", "drivePath"],
  cloud: ["uploadId", "driveNodeId", "url", "objectKey"]
};
var TOOL_CALL_FIELDS = ["tool_name", "tool_call_id", "parent_tool_call_id"];
var TOOL_CALL_STATUS = {
  1: "running",
  2: "completed",
  3: "failed",
  4: "preparing",
  5: "prepared"
};
function projectSessionMessagesPage(page, view) {
  const { messages, ...rest } = page;
  if (!Array.isArray(messages)) return rest;
  return {
    messages: messages.filter(isRecord).map((message) => projectMessage(message, view)),
    ...rest
  };
}
function projectMessage(message, view) {
  const projected = pick(message, MESSAGE_FIELDS);
  if (view.includeThinking) {
    const thinking = storedText(message.thinking_content);
    if (thinking)
      Object.assign(projected, cut(thinking, view.maxOutputChars, "thinking_content", "thinking"));
  }
  const attachments = records(message.attachments).map(projectAttachment);
  if (attachments.length > 0) projected.attachments = attachments;
  const toolCalls2 = records(message.tool_calls).map((call) => projectToolCall(call, view));
  if (toolCalls2.length > 0) projected.tool_calls = toolCalls2;
  const undelivered = isRecord(message.undelivered) ? pick(message.undelivered, UNDELIVERED_FIELDS) : {};
  if (Object.keys(undelivered).length > 0) projected.undelivered = undelivered;
  return projected;
}
function projectAttachment(attachment) {
  const projected = pickMetadata(attachment, FLAT_ATTACHMENT_FIELDS);
  for (const [part, keys] of Object.entries(STRUCTURED_ATTACHMENT_FIELDS)) {
    const value = attachment[part];
    if (!isRecord(value)) continue;
    const metadata = pickMetadata(value, keys);
    if (Object.keys(metadata).length > 0) projected[part] = metadata;
  }
  return projected;
}
function projectToolCall(call, view) {
  const projected = pick(call, TOOL_CALL_FIELDS);
  const status = toolCallStatus(call.tool_call_status);
  if (status !== void 0) projected.status = status;
  const args = storedText(call.tool_call_args);
  if (args !== void 0) {
    Object.assign(
      projected,
      view.includeToolOutputs ? cut(args, view.maxOutputChars, "args", "args") : { args_preview: prefix(args, ARGS_PREVIEW_CHARS), args_chars: args.length }
    );
  }
  const result = storedText(call.tool_call_result_data);
  if (result !== void 0) {
    Object.assign(
      projected,
      view.includeToolOutputs ? cut(result, view.maxOutputChars, "result", "result") : { result_chars: result.length }
    );
  }
  return projected;
}
function cut(text, max, field2, name) {
  if (text.length <= max) return { [field2]: text, [`${name}_chars`]: text.length };
  return {
    [field2]: prefix(text, max),
    [`${name}_chars`]: text.length,
    [`${name}_truncated`]: true
  };
}
function prefix(text, max) {
  if (text.length <= max) return text;
  const code = text.charCodeAt(max - 1);
  return text.slice(0, code >= 55296 && code <= 56319 ? max - 1 : max);
}
function storedText(value) {
  if (typeof value === "string") return value;
  if (value === void 0 || value === null) return void 0;
  return JSON.stringify(value);
}
function toolCallStatus(value) {
  if (typeof value === "number") return TOOL_CALL_STATUS[value] ?? String(value);
  return typeof value === "string" ? value : void 0;
}
function pick(source, keys) {
  const picked = {};
  for (const key of keys) {
    if (source[key] !== void 0) picked[key] = source[key];
  }
  return picked;
}
function pickMetadata(source, keys) {
  const picked = {};
  for (const key of keys) {
    const value = source[key];
    if (isMetadataValue(value)) picked[key] = value;
  }
  return picked;
}
function isMetadataValue(value) {
  if (typeof value === "string") return !/^data:/iu.test(value.trimStart());
  return typeof value === "number" || typeof value === "boolean";
}
function records(value) {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// packages/agent-tools/src/shared/physical-fs.ts
import fs from "node:fs";
import * as fsPromises from "node:fs/promises";
import { createRequire } from "node:module";
var physicalFs = process.versions.electron ? createRequire(process.execPath)("original-fs") : fs;
var physicalPromises = process.versions.electron ? physicalFs.promises : fsPromises;
var { existsSync, statSync } = physicalFs;
var { access, mkdir: mkdir2, open: open2, readFile: readFile3, realpath, stat: stat3, writeFile } = physicalPromises;

// packages/shared/src/sensitive-paths.ts
import { Minimatch } from "minimatch";
var VCS_GLOB_EXCLUDES = [
  // Directory deny-list. Use `**/<dir>/**` (not `<dir>/*`): a glob containing a
  // slash is anchored to the search root by gitignore/ripgrep rules, so
  // `.ssh/*` would only exclude a ROOT-level `.ssh/` and leak nested copies
  // (e.g. `pkg/.ssh/config`). The `**/` prefix matches zero-or-more leading
  // segments, so root and any-depth are both covered.
  "!**/.git/**",
  // Non-git VCS metadata (noise, mirrors reference CLI's VCS exclude list)
  "!**/.svn/**",
  "!**/.hg/**",
  "!**/.bzr/**",
  "!**/.jj/**",
  "!**/.sl/**"
];
var SECRET_GLOB_EXCLUDES = [
  // Filename patterns below carry no slash, so gitignore already matches them
  // at any depth — no `**/` prefix needed.
  "!.env",
  "!.env.*",
  "!*.key",
  "!*.pem",
  "!*.p12",
  "!*.pfx",
  "!**/.ssh/**",
  "!**/.aws/**",
  "!**/.kube/**",
  "!.npmrc",
  "!id_rsa",
  "!id_dsa",
  "!id_ecdsa",
  "!id_ed25519"
];
var LOCAL_SENSITIVE_GLOB_EXCLUDES = [
  ...VCS_GLOB_EXCLUDES,
  ...SECRET_GLOB_EXCLUDES
];
var SENSITIVE_GLOB_EXCLUDES = [
  ...VCS_GLOB_EXCLUDES,
  "!**/node_modules/**",
  ...SECRET_GLOB_EXCLUDES
];
var SENSITIVE_PATH_MATCHERS = LOCAL_SENSITIVE_GLOB_EXCLUDES.map((exclude) => {
  const pattern = exclude.slice(1);
  return {
    perSegment: !pattern.includes("/"),
    matcher: new Minimatch(pattern, { dot: true, nocase: true })
  };
});
function isSensitivePath(path6) {
  const normalized = path6.replaceAll("\\", "/").replace(/\/$/, "");
  const segments = normalized.split("/").filter(Boolean);
  return SENSITIVE_PATH_MATCHERS.some(
    ({ perSegment, matcher }) => perSegment ? segments.some((segment) => matcher.match(segment)) : matcher.match(normalized) || matcher.match(`${normalized}/__mavis_sensitive_root_probe__`)
  );
}

// packages/agent-tools/src/desktop/local-sensitive.ts
function isSensitiveSearchPath(path6) {
  return isSensitivePath(path6);
}
async function isSensitiveSearchRoot(path6, realpathFn = realpath) {
  if (isSensitiveSearchPath(path6)) return true;
  try {
    return isSensitiveSearchPath(await realpathFn(path6));
  } catch {
    return false;
  }
}

// packages/agent-tools/src/desktop/background-task-runtime.ts
function backgroundTaskNotificationReceiptId(taskId) {
  return `background-task-notification:${taskId}`;
}

// packages/local-runtime-v2/src/service/session-system/sessions/recovery/capabilities.ts
var SESSION_SHUTDOWN_SOURCE = "runtime-shutdown";
var SESSION_USER_STOP_SOURCE = "user-stop";
function stoppedByUser(session) {
  return session.status === "aborted" && session.errorSource === SESSION_USER_STOP_SOURCE;
}

// packages/agent-modules/conversation-contract/src/index.ts
var ConversationTurnRejectedError = class extends Error {
  constructor(sessionId, reason) {
    super(`Conversation Turn was rejected for ${sessionId}: ${reason}`);
    this.sessionId = sessionId;
    this.reason = reason;
    this.name = "ConversationTurnRejectedError";
  }
  sessionId;
  reason;
  code = "CONVERSATION_TURN_REJECTED";
};

// packages/local-runtime-v2/src/service/session-system/sessions/recovery/recovery-service.ts
var SESSION_CRASH_RECOVERY_SOURCE = "crash-recovery";
function stoppedByRestart(session) {
  return session.status === "aborted" && session.errorSource === SESSION_SHUTDOWN_SOURCE || session.status === "interrupted" && session.errorSource === SESSION_CRASH_RECOVERY_SOURCE;
}

// packages/local-runtime-v2/src/service/workspace/operations/git-process.ts
import { execFile as execFileCallback, spawn } from "node:child_process";
import { resolve as resolve2 } from "node:path";
import { promisify } from "node:util";
var execFile = promisify(execFileCallback);
var GIT_MAX_BUFFER = 16 * 1024 * 1024;
async function git(args, workspace, options = {}) {
  if (options.signal?.aborted) throw abortError();
  try {
    const result = await execFile(
      "git",
      ["-c", "core.quotePath=false", "--no-optional-locks", ...args],
      {
        cwd: resolve2(workspace),
        encoding: "utf-8",
        env: gitEnv(),
        maxBuffer: GIT_MAX_BUFFER,
        ...options.signal ? { signal: options.signal } : {}
      }
    );
    return { code: 0, stdout: String(result.stdout ?? ""), stderr: String(result.stderr ?? "") };
  } catch (error) {
    if (isAbortFailure(error, options.signal)) {
      throw abortError();
    }
    const err = error;
    return {
      code: typeof err.code === "number" ? err.code : 1,
      stdout: bufferToString(err.stdout),
      stderr: bufferToString(err.stderr) || err.message
    };
  }
}
function gitEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_")) delete env[key];
  }
  return env;
}
function abortError() {
  const error = new Error("Git operation aborted");
  error.name = "AbortError";
  return error;
}
function isAbortFailure(error, signal) {
  return signal?.aborted === true || error instanceof Error && error.name === "AbortError";
}
function bufferToString(value) {
  return Buffer.isBuffer(value) ? value.toString("utf-8") : String(value ?? "");
}

// packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/assigned-by-bunny.ts
function isAssignedByBunny(assignment) {
  return assignment?.assignerAgentName === BUNNY_AGENT_NAME;
}

// packages/local-runtime-v2/src/service/session-system/files/artifact-roles.ts
async function artifactRoleContextFor(closure, taskAssets, coordinatorAssets) {
  const named = closure?.deliverablesNamed === true;
  const declaredAny = taskAssets.some((asset) => asset.role !== void 0);
  if (closure?.deliverables && (named || declaredAny || closure.deliverables.length > 0))
    return {
      completion: {
        deliverables: closure.deliverables,
        ...named ? { namedByBunny: true } : {}
      },
      attachedByBunny: []
    };
  if (declaredAny || taskAssets.length === 0) return { attachedByBunny: [] };
  const attached = await coordinatorAssets();
  return {
    attachedByBunny: attached.filter((asset) => asset.role !== "evidence").map((asset) => asset.path)
  };
}
function artifactRoleOf(context, asset) {
  return resolveArtifactRole({
    path: asset.path,
    ...asset.role ? { declared: asset.role } : {},
    ...context.coordinator ? { inCoordinator: true } : {},
    ...context.completion ? { completion: context.completion } : {},
    attachedByBunny: context.attachedByBunny.some((path6) => sameArtifactPath(path6, asset.path))
  });
}

// packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/verdict.ts
var OUTCOMES = ["pass", "fail", "partial"];
var SOURCES = ["runtime", "bunny", "verifier"];
var RISK_TIERS = ["low", "medium", "high"];
var EVIDENCE_KINDS = [
  "file",
  "command",
  "output",
  "url",
  "other"
];
var GOAL_STATUS_BY_OUTCOME = {
  pass: "met",
  fail: "not_met",
  partial: "inconclusive"
};
var MAX_EVIDENCE_ITEMS = 32;
var MAX_REF_LENGTH = 500;
var MAX_DETAIL_LENGTH = 2e3;
var MAX_SUMMARY_LENGTH = 2e3;
var MAX_RAW_LENGTH = 4e3;
var MAX_PARSE_FAILED_SUMMARY_LENGTH = 200;
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isSafePositiveInteger(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
function isSafeNonNegativeInteger(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function isMember(values, candidate) {
  return values.includes(candidate);
}
function truncate(value, maxLength) {
  return value.length <= maxLength ? value : value.slice(0, maxLength);
}
function asUnknownArray(value) {
  return Array.isArray(value) ? value : null;
}
function assembleVerdict(core, optionals) {
  return {
    outcome: core.outcome,
    evidence: core.evidence,
    source: core.source,
    revision: core.revision,
    reviewTaskId: core.reviewTaskId,
    at: core.at,
    ...optionals.summary === void 0 ? {} : { summary: optionals.summary },
    ...optionals.parseFailed === void 0 ? {} : { parseFailed: optionals.parseFailed },
    ...optionals.riskTier === void 0 ? {} : { riskTier: optionals.riskTier },
    ...optionals.raw === void 0 ? {} : { raw: optionals.raw }
  };
}
function extractFirstBalancedObject(text) {
  const start = text.indexOf("{");
  if (start < 0) return null;
  const state = { depth: 0, insideString: false, escaped: false };
  for (let index = start; index < text.length; index += 1) {
    const character = text.charAt(index);
    if (state.insideString) {
      readStringCharacter(state, character);
      continue;
    }
    if (readStructuralCharacter(state, character)) return text.slice(start, index + 1);
  }
  return null;
}
function readStringCharacter(state, character) {
  if (state.escaped) state.escaped = false;
  else if (character === "\\") state.escaped = true;
  else if (character === '"') state.insideString = false;
}
function readStructuralCharacter(state, character) {
  if (character === '"') state.insideString = true;
  else if (character === "{") state.depth += 1;
  else if (character === "}") {
    state.depth -= 1;
    return state.depth === 0;
  }
  return false;
}
function parseObjectCandidate(candidate) {
  const objectSource = extractFirstBalancedObject(candidate);
  if (objectSource === null) return null;
  let parsed;
  try {
    parsed = JSON.parse(objectSource);
  } catch {
    return null;
  }
  return isPlainObject(parsed) ? parsed : null;
}
function extractVerdictObject(text) {
  const segments = text.split("```");
  let index = segments.length - 1;
  if (index % 2 === 0) index -= 1;
  let lastParsed = null;
  for (; index >= 1; index -= 2) {
    const segment = segments[index];
    if (segment === void 0) continue;
    const parsed = parseObjectCandidate(segment);
    if (parsed === null) continue;
    if (!namesOutcome(parsed)) {
      lastParsed ??= parsed;
      continue;
    }
    return readOutcome(parsed) === null ? null : parsed;
  }
  return lastParsed ?? parseObjectCandidate(text);
}
function namesOutcome(candidate) {
  return candidate.outcome !== void 0 || candidate.verdict !== void 0;
}
function readOutcome(candidate) {
  const value = candidate.outcome !== void 0 ? candidate.outcome : candidate.verdict;
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return isMember(OUTCOMES, normalized) ? normalized : null;
}
function normalizeRiskTier(value) {
  if (typeof value !== "string") return void 0;
  const normalized = value.trim().toLowerCase();
  return isMember(RISK_TIERS, normalized) ? normalized : void 0;
}
function readRiskTier(candidate) {
  const value = candidate.riskTier !== void 0 ? candidate.riskTier : candidate.risk_tier;
  return normalizeRiskTier(value);
}
function readSummary(candidate) {
  const value = candidate.summary;
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  return trimmed.length === 0 ? void 0 : truncate(trimmed, MAX_SUMMARY_LENGTH);
}
function readEvidenceList(candidate) {
  return asUnknownArray(candidate.evidence) ?? asUnknownArray(candidate.citations) ?? [];
}
function normalizeEvidenceItem(value) {
  if (typeof value === "string") {
    if (value.trim().length === 0) return null;
    return { kind: "other", ref: truncate(value, MAX_REF_LENGTH) };
  }
  if (!isPlainObject(value)) return null;
  const ref = value.ref;
  if (typeof ref !== "string" || ref.trim().length === 0) return null;
  const kindValue = value.kind;
  const normalizedKind = typeof kindValue === "string" ? kindValue.trim().toLowerCase() : "";
  const kind = isMember(EVIDENCE_KINDS, normalizedKind) ? normalizedKind : "other";
  const detail = value.detail;
  if (typeof detail === "string") {
    return { kind, ref: truncate(ref, MAX_REF_LENGTH), detail: truncate(detail, MAX_DETAIL_LENGTH) };
  }
  return { kind, ref: truncate(ref, MAX_REF_LENGTH) };
}
function normalizeEvidence(values) {
  const items = [];
  for (const value of values) {
    if (items.length >= MAX_EVIDENCE_ITEMS) break;
    const item = normalizeEvidenceItem(value);
    if (item !== null) items.push(item);
  }
  return items;
}
function firstNonEmptyLine(text) {
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length > 0) return truncate(trimmed, MAX_PARSE_FAILED_SUMMARY_LENGTH);
  }
  return void 0;
}
function assertParseInput(input) {
  if (!isNonEmptyString(input.reviewTaskId)) {
    throw new Error('parseVerdict requires "reviewTaskId" to be a non-empty string');
  }
  if (!isSafePositiveInteger(input.revision)) {
    throw new Error('parseVerdict requires "revision" to be a safe positive integer');
  }
  if (typeof input.source !== "string" || !isMember(SOURCES, input.source)) {
    throw new Error('parseVerdict requires "source" to be a known verdict source');
  }
  if (!isSafeNonNegativeInteger(input.at)) {
    throw new Error('parseVerdict requires "at" to be a non-negative safe integer');
  }
}
function goalStatusOf(verdict) {
  return GOAL_STATUS_BY_OUTCOME[verdict.outcome];
}
function verdictIdempotencyKey(input) {
  if (!isNonEmptyString(input.reviewTaskId)) {
    throw new Error('verdictIdempotencyKey requires "reviewTaskId" to be a non-empty string');
  }
  if (!isSafePositiveInteger(input.revision)) {
    throw new Error('verdictIdempotencyKey requires "revision" to be a safe positive integer');
  }
  return `verdict:${input.reviewTaskId}:${input.revision}`;
}
function parseVerdict(input) {
  assertParseInput(input);
  const inputRiskTier = normalizeRiskTier(input.riskTier);
  const candidate = extractVerdictObject(input.text);
  const outcome2 = candidate === null ? null : readOutcome(candidate);
  if (candidate === null || outcome2 === null) {
    return assembleVerdict(
      {
        outcome: "partial",
        evidence: [],
        source: input.source,
        revision: input.revision,
        reviewTaskId: input.reviewTaskId,
        at: input.at
      },
      {
        summary: firstNonEmptyLine(input.text),
        parseFailed: true,
        riskTier: inputRiskTier,
        raw: truncate(input.text, MAX_RAW_LENGTH)
      }
    );
  }
  return assembleVerdict(
    {
      outcome: outcome2,
      evidence: normalizeEvidence(readEvidenceList(candidate)),
      source: input.source,
      revision: input.revision,
      reviewTaskId: input.reviewTaskId,
      at: input.at
    },
    {
      summary: readSummary(candidate),
      riskTier: readRiskTier(candidate) ?? inputRiskTier
    }
  );
}

// packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/codec.ts
function originChannelColumn(origin) {
  return {
    platform: origin.platform,
    clientName: origin.clientName,
    chatId: origin.chatId,
    chatType: origin.chatType,
    ...presentText("senderId", origin.senderId),
    ...presentText("threadId", origin.threadId),
    ...presentText("sourceMessageId", origin.sourceMessageId)
  };
}
function presentText(key, value) {
  if (typeof value !== "string" || !value.trim()) return {};
  const field2 = {};
  field2[key] = value;
  return field2;
}

// packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/transitions.ts
var SKIP = /* @__PURE__ */ Symbol("skip");
var assignmentTransitions = {
  open: (sessionId, assignment) => (current) => {
    if (current) throw new Error(`Session already has an assignment task: ${sessionId}`);
    return assignment;
  },
  reassign: (assignment) => () => assignment,
  restore: (applied, previous) => (current) => {
    if (!current || !sameIdentity(current, applied)) return SKIP;
    return previous ? {
      ...withoutKeys(previous, ["completion"]),
      ...current.completion ? { completion: current.completion } : {},
      ...current.pendingStart ? { pendingStart: current.pendingStart } : {}
    } : void 0;
  },
  close: (completion) => (current) => {
    if (!current) throw new Error("Session has no assignment");
    return { ...withoutKeys(current, ["pendingStart", "reviewError"]), completion };
  },
  /**
   * A cancelled or taken-over task is over for good: no later turn reopens it.
   *
   * A reopened task is a new round whose work nobody has checked, so everything the last round's
   * review left goes with it. `reviewError` is the fact that decides whether a conclusion may
   * close a task as Bunny's own re-check (see closeReviewed); dropping it puts the reopened round
   * back on the normal path, where it is reviewed like any other. `verdictGateReleased` is
   * dropped with it only to keep the record tidy: nothing reads it to decide a conclusion, and a
   * release outliving the round it belonged to would only mislead the next reader.
   */
  reopen: (startedAt) => (current) => {
    const completion = current?.completion;
    if (!current || !completion && !current.review && !current.reviewError || completion !== void 0 && (completion.at > startedAt || completion.state !== "completed"))
      return SKIP;
    return withoutKeys(current, ["completion", "review", "reviewError", "verdictGateReleased"]);
  },
  clearPendingStart: () => (current) => current ? withoutKeys(current, ["pendingStart"]) : SKIP,
  recordReport: (expected, input) => (current) => {
    if (!current || !sameIdentity(current, expected)) return SKIP;
    return {
      ...withoutKeys(current, ["reviewError"]),
      lastReportedKey: input.reportKey,
      ...input.review && !current.completion ? { review: input.review } : {}
    };
  },
  resumeReview: (turnId) => (current) => current?.review ? { ...current, review: { ...current.review, turnId } } : SKIP,
  /**
   * A review task starts checking this one. A fresh review has concluded nothing, so any
   * verdict and claim an earlier review left are dropped: the close gate is shut again
   * until the new review reports. Re-linking the very same review changes nothing.
   *
   * Why the earlier review gave up (`reviewError`, including the user's `stopped` mark) goes
   * too, as it does in beginReview and reopen: it described a review that is over. Keeping it
   * refused the new review's own passing verdict as "the user stopped that review", and left the
   * card saying so while the new review ran.
   */
  startVerdictReview: (reviewTask) => (current) => {
    if (!current || current.completion) return SKIP;
    if (current.reviewTask?.sessionId === reviewTask.sessionId && current.reviewTask?.reportKey === reviewTask.reportKey)
      return SKIP;
    return {
      ...withoutKeys(current, ["verdict", "verdictClaim", "verdictGateReleased", "reviewError"]),
      reviewTask: { ...reviewTask }
    };
  },
  /**
   * A review reported a verdict. Redelivering the same verdict (same review task and
   * revision) and a revision older than the one stored are both no-ops, so a caller that
   * retries never double-applies. A newer verdict supersedes the old one and drops its
   * claim: the coordinator has to take the new verdict before the task can close.
   */
  recordVerdict: (verdict) => (current) => {
    if (!current || current.completion) return SKIP;
    const stored = current.verdict;
    if (stored && stored.reviewTaskId === verdict.reviewTaskId) {
      if (stored.revision >= verdict.revision) return SKIP;
      return {
        ...withoutKeys(current, ["verdictClaim"]),
        verdict
      };
    }
    return { ...withoutKeys(current, ["verdictClaim"]), verdict };
  },
  /**
   * A coordinator turn took the stored verdict. Claiming the same revision again as the
   * same coordinator changes nothing; a different coordinator takes it over.
   */
  claimVerdict: (claim) => (current) => {
    const verdict = current?.verdict;
    if (!current || !verdict) return SKIP;
    const stored = current.verdictClaim;
    if (stored?.revision === verdict.revision && stored.by === claim.by) return SKIP;
    return {
      ...current,
      verdictClaim: { by: claim.by, at: claim.at, revision: verdict.revision }
    };
  },
  /**
   * A dispatched review will not report: its task failed, stopped, closed or ran past the
   * deadline. The gate is released so the task can be concluded or sent back, and the reason
   * is kept where the panel shows a task waiting for the user (reviewError).
   *
   * A verdict the review did manage to store is kept: it is the evidence of what the review
   * found, and dropping it would throw away the only trace of work the user paid for. Only
   * the link goes, so verdictGateBlock stops holding the task shut.
   *
   * A claim is kept with it. Releasing a gate is not a fact about who read what: the claim
   * records that a coordinator turn read a revision at a time, and that stays true once the
   * gate is gone. Dropping it destroyed the one fact that tells a released gate apart from a
   * verdict nobody ever read, which is what made a real "Bunny read this 65 seconds in" case
   * unprovable from the task itself. Keeping it cannot make a later round read as already
   * read: every reader of a claim is revision-bound, a new review drops it outright
   * ({@link assignmentTransitions.startVerdictReview}) and so does a newer verdict
   * ({@link assignmentTransitions.recordVerdict}).
   *
   * Which review's gate this was stays behind (verdictGateReleased). A gated task never
   * carries `assignment.review`, so once the link is gone nothing else would say a
   * conclusion for it belongs to the verdict path rather than to a report nobody is
   * reviewing — and a conclusion that writes nothing has to be able to say so.
   */
  abandonVerdictReview: (input) => (current) => {
    if (!current || current.completion || !current.reviewTask) return SKIP;
    return {
      ...withoutKeys(current, ["reviewTask"]),
      verdictGateReleased: { reviewTaskId: current.reviewTask.sessionId, at: input.at },
      reviewError: {
        reportKey: input.reportKey,
        reason: input.reason,
        at: input.at,
        ...input.stopped ? { stopped: true } : {}
      }
    };
  },
  finishReview: (input) => (current) => {
    if (!current) return SKIP;
    const next = withoutKeys(current, [
      "review",
      "reviewRetries",
      "reviewError",
      ...input.clearReportedKey ? ["lastReportedKey"] : []
    ]);
    return {
      ...next,
      ...input.reviewRetries ? { reviewRetries: input.reviewRetries } : {},
      ...input.completion ? { completion: input.completion } : {},
      ...input.reviewError ? { reviewError: input.reviewError } : {}
    };
  }
};
function sameIdentity(current, expected) {
  return current.assignedAt === expected.assignedAt && current.assignerSessionId === expected.assignerSessionId;
}
function withoutKeys(value, keys) {
  const copy = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
}

// packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/ownership.ts
function createCoordinatorRoster(agents) {
  const byName = /* @__PURE__ */ new Map();
  for (const agent of agents) if (agent.coordination) byName.set(agent.name, agent.coordination);
  return { coordinationOf: (agentName) => agentName ? byName.get(agentName) : void 0 };
}
var EMPTY_COORDINATOR_ROSTER = createCoordinatorRoster([]);
var MAX_SESSION_ANCESTRY_DEPTH = 32;
async function findSessionAncestor(get, sessionId, matches2) {
  const visited = /* @__PURE__ */ new Set();
  let id = sessionId;
  for (let depth = 0; id && depth <= MAX_SESSION_ANCESTRY_DEPTH; depth++) {
    if (visited.has(id)) return void 0;
    visited.add(id);
    const session = await get(id);
    if (!session) return void 0;
    if (await matches2(session)) return session;
    id = session.parentSessionId;
  }
  return void 0;
}

// packages/local-runtime-v2/src/service/write-review/contracts.ts
var WriteReviewBlockedError = class extends Error {
  constructor(label, hit) {
    super(blockedMessage(label, hit));
    this.label = label;
    Object.defineProperty(this, "hit", { value: hit, enumerable: false, writable: false });
    this.name = "WriteReviewBlockedError";
  }
  label;
  code = "WRITE_REVIEW_BLOCKED";
};
function blockedMessage(label, hit) {
  const where = !hit.located ? `\u4F4D\u7F6E\uFF1A\u672A\u80FD\u7CBE\u786E\u5B9A\u4F4D\uFF0C\u95EE\u9898\u5728\u7B2C ${hit.index + 1} \u4E2A\u5B57\u7B26\u8D77\u7684 ${hit.length} \u4E2A\u5B57\u7B26\u5185` : `\u4F4D\u7F6E\uFF1A\u7B2C ${hit.index + 1} \u4E2A\u5B57\u7B26\u8D77\uFF0C\u957F\u5EA6 ${hit.length}`;
  return [
    `${label} \u672A\u5199\u5165\uFF1A\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\u3002`,
    where,
    "\u8FD9\u6761\u8BB0\u5F55\u6CA1\u6709\u5199\u5165\uFF0C\u4E5F\u6CA1\u6709\u90E8\u5206\u5199\u5165\u3002\u8BF7\u6539\u5199\u8FD9\u4E00\u5904\u7684\u8868\u8FF0\uFF08\u6362\u7528\u4E2D\u6027\u3001\u6982\u62EC\u7684\u8BF4\u6CD5\uFF09\u540E\u91CD\u8BD5\uFF0C",
    "\u4E0D\u8981\u539F\u6837\u91CD\u590D\u88AB\u62D2\u7684\u5185\u5BB9\u3002"
  ].join("\n");
}

// packages/local-runtime-v2/src/service/assignment/contracts.ts
var EXECUTING_ASSIGNMENT_STATES = /* @__PURE__ */ new Set([
  "queued",
  "running"
]);
var WAITING_ASSIGNMENT_STATES = /* @__PURE__ */ new Set([
  "waiting_approval",
  "waiting_answer"
]);
var MAX_ACTIVE_ASSIGNMENTS = 20;
var COMPUTER_USE_GRANT_CONFIRMATION = Object.freeze({ desktop: false, channel: false });
function acceptedWith(accepted, locationHint, attachments) {
  return {
    ...accepted,
    ...locationHint ? { locationHint } : {},
    ...attachments.length ? { attachments } : {}
  };
}
async function deliveredArtifacts(assets, sessionId, named) {
  const delivered = await assets(sessionId);
  const paths = [...new Set(delivered.map((asset) => asset.path))];
  const declared = new Map(delivered.map((asset) => [asset.path, asset.role]));
  const deliverables = named ? [
    ...new Set(
      named.map((entry) => paths.find((path6) => sameArtifactPath(path6, entry)) ?? entry)
    )
  ] : paths.filter((path6) => declared.get(path6) === "deliverable");
  const evidence = paths.filter(
    (path6) => !deliverables.includes(path6) && resolveArtifactRole({
      path: path6,
      ...named ? { completion: { deliverables, namedByBunny: true } } : {},
      ...declared.get(path6) ? { declared: declared.get(path6) } : {}
    }).role !== "process"
  );
  const artifacts = [.../* @__PURE__ */ new Set([...paths, ...deliverables])];
  return {
    ...artifacts.length ? { artifacts } : {},
    deliverables,
    evidence,
    ...named ? { deliverablesNamed: true } : {}
  };
}
async function deliverableCount(assets, sessionId, assignment) {
  const delivered = await assets(sessionId);
  if (!isAssignedByBunny(assignment)) return delivered.length;
  const context = await artifactRoleContextFor(
    assignment.completion,
    delivered,
    () => assets(assignment.assignerSessionId)
  );
  const declared = new Map(delivered.map((asset) => [asset.path, asset.role]));
  const candidates = [
    .../* @__PURE__ */ new Set([...declared.keys(), ...context.completion?.deliverables ?? []])
  ];
  return candidates.filter(
    (path6, index) => !candidates.slice(0, index).some((earlier) => sameArtifactPath(earlier, path6)) && artifactRoleOf(context, { path: path6, ...declared.get(path6) ? { role: declared.get(path6) } : {} }).role === "deliverable"
  ).length;
}
function spaceLinkOf(input, spaceId, isProject, queuePosition) {
  return {
    spaceId,
    ...queuePosition === void 0 ? {} : { queuePosition },
    ...input.callerTurnId ? { dispatchTurnId: input.callerTurnId } : {},
    execLocation: isProject ? "project" : "space",
    ...input.trigger ? { trigger: input.trigger } : {}
  };
}
var AssignmentCursorError = class extends Error {
};

// packages/local-runtime-v2/src/service/assignment/permission/task-preparation.ts
async function checkedAssignmentModel(options, input, caller) {
  const model = options.taskModel ? await options.taskModel(caller.agentName, input.model) : input.model;
  if (!model || !options.checkModel) return model;
  try {
    await options.checkModel(model);
  } catch (error) {
    const key = `${model.providerId ?? "?"}/${model.modelId ?? "?"}`;
    const reason = error instanceof Error ? error.message : String(error);
    throw Object.assign(new Error(assignmentModelUnavailable(key, reason)), {
      code: "ASSIGNMENT_MODEL_INVALID"
    });
  }
  return model;
}
var COMPUTER_USE_UNAVAILABLE = "Computer Use is unavailable on this host";
async function checkComputerUseGrant(ports, grant, title, taskAgentName) {
  if (!ports) throw new Error(COMPUTER_USE_UNAVAILABLE);
  if (isBunnyAgentName(taskAgentName))
    throw new Error("Computer Use cannot be granted to a task that runs as Bunny itself");
  if (grant.source === "channel") {
    let verified = false;
    try {
      verified = await ports.verifyChannelSender?.(grant.channel) === true;
    } catch {
    }
    if (!verified)
      throw new Error(
        "Computer Use was not granted: an IM grant must come from a direct message by the verified creator of this Bunny Bot. Dispatch without computer_use, or ask the user to authorize it from the desktop."
      );
  }
  const confirmationRequired = ports.confirmationRequired?.(grant) ?? COMPUTER_USE_GRANT_CONFIRMATION[grant.source];
  if (confirmationRequired && await ports.confirm?.({ grant, title }) !== true)
    throw new Error("Computer Use was not granted: the user did not confirm it for this task.");
}
async function saveComputerUseGrant(ports, sessionId) {
  if (!ports || !await ports.save(sessionId))
    throw new Error(
      "Computer Use could not be enabled for this task: it is turned off or unavailable on this computer. Dispatch without computer_use, or ask the user to turn Computer Use on first."
    );
}

// packages/shared/src/bunny-assignment-purpose.ts
var BUNNY_ASSIGNMENT_PURPOSE_PREFIX = "bunny-assignment:";
function createBunnyAssignmentPurpose(assignerSessionId) {
  return `${BUNNY_ASSIGNMENT_PURPOSE_PREFIX}${assignerSessionId}`;
}

// packages/local-runtime-v2/src/infra/conversation/dispatch-attachments.ts
import { stat as stat4 } from "node:fs/promises";
import { basename as basename3, extname } from "node:path";

// packages/local-runtime-v2/src/infra/file/assets-store.ts
import path2 from "node:path";

// packages/shared/src/pptx-rendering.ts
var PPTX_PREVIEW_LIMITS_V1 = Object.freeze({
  maxInputBytes: 134217728,
  maxEntries: 4e3,
  maxEntryUncompressedBytes: 33554432,
  maxStoredMediaEntryBytes: 67108864,
  maxTotalUncompressedBytes: 268435456,
  maxMediaBytes: 201326592,
  maxConcurrentEntryReads: 8,
  maxSlideNodes: 1e5,
  maxPartXmlElements: 5e5,
  maxImportXmlElements: 2e6,
  maxImportBatchRows: 21e5,
  maxDeckDiagnostics: 4096,
  maxSlideDiagnostics: 256,
  maxDiagnosticAnchorsPerGroup: 16,
  maxDiagnosticDetailStringChars: 256,
  maxStageTraceEvents: 64,
  workerStartupTimeoutMs: 12e4,
  preflightTimeoutMs: 3e4,
  documentBuildTimeoutMs: 18e4,
  renderRequestTimeoutMs: 3e4,
  domOpenTimeoutMs: 3e4,
  nativeConversionTimeoutMs: 6e4,
  maxArtifactBytes: 536870912
});

// packages/local-runtime-v2/src/infra/file/assets-store.ts
var DEFAULT_MAX_LOCAL_ASSET_BYTES = 100 * 1024 * 1024;
var LOCAL_ASSET_STREAM_BUFFER_BYTES = 64 * 1024;
function maxLocalAssetBytes(fileName) {
  return isPptxFileName(fileName) ? PPTX_PREVIEW_LIMITS_V1.maxInputBytes : DEFAULT_MAX_LOCAL_ASSET_BYTES;
}
function isPptxFileName(fileName) {
  return path2.extname(fileName).toLowerCase() === ".pptx";
}

// packages/local-runtime-v2/src/infra/conversation/dispatch-attachments.ts
var DISPATCH_ATTACHMENT_LIMITS = {
  /** How many paths one dispatch may name. */
  count: 64,
  /**
   * How large all of one dispatch's files may add up to. The per-file limit is not here: it is
   * whatever the receiving asset registration accepts (`maxLocalAssetBytes`), because that is
   * what actually decides, and a second copy of it here would drift.
   */
  totalBytes: 256 * 1024 * 1024
};
var MODEL_NAMED_ATTACHMENT_POLICY = {
  secrets: true,
  limits: true
};
var INHERITED_ATTACHMENT_POLICY = {
  secrets: false,
  limits: false
};
var DISPATCH_MIME_TYPES = {
  ".bmp": "image/bmp",
  ".csv": "text/csv",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".gif": "image/gif",
  ".heic": "image/heic",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".json": "application/json",
  ".log": "text/plain",
  ".md": "text/markdown",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".webp": "image/webp",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip"
};
function dispatchAttachments(paths) {
  const seen = /* @__PURE__ */ new Set();
  const attachments = [];
  for (const raw of paths ?? []) {
    const filePath = typeof raw === "string" ? raw.trim() : "";
    if (!filePath || seen.has(filePath)) continue;
    seen.add(filePath);
    const mimeType = DISPATCH_MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
    attachments.push({
      type: mimeType.startsWith("image/") ? "image" : "file",
      filePath,
      fileName: basename3(filePath),
      mimeType
    });
  }
  return attachments;
}
async function refuseOnePath(filePath, policy) {
  if (policy.secrets && await isSensitiveSearchRoot(filePath))
    return { refusal: { kind: "sensitive", filePath }, bytes: 0 };
  let info;
  try {
    info = await stat4(filePath);
  } catch {
    return { refusal: { kind: "unreadable", filePath }, bytes: 0 };
  }
  if (!info.isFile()) return { refusal: { kind: "unreadable", filePath }, bytes: 0 };
  if (!policy.limits) return { bytes: 0 };
  const fileBytes = maxLocalAssetBytes(basename3(filePath));
  return {
    ...info.size > fileBytes ? { refusal: { kind: "too-large", filePath, bytes: info.size, limit: fileBytes } } : {},
    bytes: info.size
  };
}
async function turnUserAttachmentPaths(turnId, turnMessages) {
  if (!turnId) return /* @__PURE__ */ new Set();
  try {
    return new Set(userTurnAttachmentPaths(await turnMessages(turnId)));
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
async function refusedDispatchAttachments(paths, options = {}) {
  const policy = options.policy ?? MODEL_NAMED_ATTACHMENT_POLICY;
  const userAttached = options.userAttached;
  const named = dispatchAttachments(paths);
  const refusals = [];
  const exempt = (filePath) => userAttached?.has(filePath) === true;
  const counted = named.filter((attachment) => !exempt(attachment.filePath));
  if (policy.limits && counted.length > DISPATCH_ATTACHMENT_LIMITS.count)
    refusals.push({ kind: "too-many", limit: DISPATCH_ATTACHMENT_LIMITS.count });
  let total = 0;
  for (const { filePath } of named) {
    const { refusal, bytes } = await refuseOnePath(
      filePath,
      exempt(filePath) ? INHERITED_ATTACHMENT_POLICY : policy
    );
    if (refusal) refusals.push(refusal);
    else if (!exempt(filePath)) total += bytes;
  }
  if (policy.limits && total > DISPATCH_ATTACHMENT_LIMITS.totalBytes)
    refusals.push({
      kind: "total-too-large",
      bytes: total,
      limit: DISPATCH_ATTACHMENT_LIMITS.totalBytes
    });
  return refusals;
}
function refusalsAreOnlyUnreadable(refusals) {
  return refusals.every((refusal) => refusal.kind === "unreadable");
}
var mib = (bytes) => `${Math.round(bytes / (1024 * 1024))} MiB`;
function describeRefusal(refusal) {
  switch (refusal.kind) {
    case "unreadable":
      return `not a readable file: ${refusal.filePath}`;
    case "sensitive":
      return `refused as secret-bearing (the same list desktop grep and glob exclude): ${refusal.filePath}`;
    case "too-many":
      return `too many attachments: at most ${refusal.limit} per dispatch`;
    case "too-large":
      return `file is larger than ${mib(refusal.limit)}: ${refusal.filePath}`;
    case "total-too-large":
      return `attachments add up to more than ${mib(refusal.limit)}`;
  }
}
function describeDispatchAttachmentRefusals(refusals) {
  return refusals.map(describeRefusal).join("; ");
}
async function unreadableDispatchAttachments(paths) {
  const refusals = await refusedDispatchAttachments(paths, {
    policy: INHERITED_ATTACHMENT_POLICY
  });
  return refusals.flatMap(
    (refusal) => refusal.kind === "unreadable" ? [refusal.filePath] : []
  );
}
function userTurnAttachmentPaths(messages) {
  const paths = [];
  for (const message of messages) {
    if (field(message, "role") !== "user") continue;
    const attachments = field(message, "attachments");
    if (!Array.isArray(attachments)) continue;
    for (const attachment of attachments) {
      const local = field(attachment, "local");
      const filePath = field(local, "filePath") ?? field(local, "file_path") ?? field(attachment, "filePath") ?? field(attachment, "file_path");
      if (typeof filePath === "string" && filePath.trim()) paths.push(filePath.trim());
    }
  }
  return paths;
}
async function taskAttachmentPaths(named, turnId, turnMessages) {
  if (named) return dispatchAttachments(named).map((attachment) => attachment.filePath);
  if (!turnId) return [];
  const fromTurn = [...await turnUserAttachmentPaths(turnId, turnMessages)];
  const unreadable = new Set(await unreadableDispatchAttachments(fromTurn));
  return fromTurn.filter((filePath) => !unreadable.has(filePath));
}
function field(value, key) {
  return typeof value === "object" && value !== null ? Reflect.get(value, key) : void 0;
}

// packages/local-runtime-v2/src/service/assignment/orchestration/assignment-queue.ts
var AssignmentQueue = class {
  constructor(options, deps) {
    this.options = options;
    this.deps = deps;
  }
  options;
  deps;
  /** Submitted starts whose turn may not be visible in the status facts yet. */
  admitted = /* @__PURE__ */ new Set();
  /** Tasks whose turn ended, even if the status facts still report it active. */
  terminal = /* @__PURE__ */ new Set();
  /** Whether a new task, in any space, has to wait for a free slot. */
  async isFull() {
    return await this.occupied() >= MAX_ACTIVE_ASSIGNMENTS;
  }
  /** Place a task queued now takes among all waiting tasks, across spaces (1-based). */
  async position() {
    const waiting = await this.options.tasks.list({ archived: false, pendingStart: true });
    return waiting.filter(({ assignment }) => !assignment.completion).length + 1;
  }
  /** The task was closed: it no longer holds a slot. */
  closed(sessionId) {
    this.admitted.delete(sessionId);
  }
  /** The task's turn ended: it no longer holds a slot until it starts again. */
  ended(sessionId) {
    this.admitted.delete(sessionId);
    this.terminal.add(sessionId);
  }
  /** A real turn started in the task. */
  turnStarted(sessionId) {
    this.terminal.delete(sessionId);
  }
  /**
   * Starts the task's round carrying the files at `attachmentPaths` into its own Session.
   *
   * This takes paths rather than built attachments on purpose. `dispatchAttachments` is the
   * only thing that turns a path into an attachment, and it never emits an `assetId`:
   * registration reuses an asset whose id and path already resolve, and asset reads are
   * filtered by Session, so an inherited id would leave the task pointing at an asset it
   * cannot read. Taking paths makes that mistake impossible here rather than merely
   * discouraged.
   */
  async submit(session, content, caller, attachmentPaths = []) {
    this.admitted.add(session.sessionId);
    this.terminal.delete(session.sessionId);
    try {
      await this.options.conversation.ingress.submit({
        sessionId: session.sessionId,
        source: "communication",
        allowQueue: true,
        message: {
          content,
          attachments: dispatchAttachments(attachmentPaths),
          origin: await this.deps.origin(caller)
        }
      });
    } catch (error) {
      this.admitted.delete(session.sessionId);
      throw error;
    }
  }
  async startPending() {
    const queued = (await this.options.tasks.list({ archived: false, pendingStart: true })).filter(({ assignment }) => assignment.pendingStart && !assignment.completion).sort((a, b) => a.assignment.pendingStart.queuedAt - b.assignment.pendingStart.queuedAt);
    for (const session of queued) {
      try {
        await this.startQueued(session.sessionId);
      } catch (error) {
        try {
          await this.failPending(session.sessionId, error);
        } catch (failure) {
          this.options.logger.warn(
            { error: failure, sessionId: session.sessionId },
            "Assignment pending start failure could not be recorded"
          );
        }
      }
    }
  }
  /**
   * A slot is held only by work that executes: a running turn or a submitted
   * message about to start. Waiting for the user, a failed or stopped turn and
   * a finished turn under review hold none. An admitted task counts until its
   * turn starts, since its state can still read the previous turn's result.
   * Every open task counts, whatever its space, including one whose space link
   * is gone.
   */
  async occupied() {
    let count = 0;
    for (const { sessionId, assignment } of await this.options.tasks.list({ archived: false })) {
      if (assignment.completion || assignment.pendingStart) continue;
      if (await this.holdsSlot(sessionId)) count++;
    }
    return count;
  }
  async holdsSlot(sessionId) {
    const admitted = this.admitted.has(sessionId);
    if (!admitted && this.terminal.has(sessionId)) return false;
    const session = await this.options.sessions.get(sessionId);
    if (!session || session.archived) return false;
    const { state } = await this.options.facts.status(session);
    return admitted ? !WAITING_ASSIGNMENT_STATES.has(state) : EXECUTING_ASSIGNMENT_STATES.has(state);
  }
  async startQueued(id) {
    const current = await this.options.sessions.get(id);
    const assignment = current && await this.options.tasks.get(id);
    if (!current || current.archived || !assignment?.pendingStart || assignment.completion) return;
    if (await this.isFull()) return;
    const spaceId = this.options.worklines.sessionSpace(id);
    const caller = await this.deps.require(
      assignment.assignerWasRoot ? await this.options.agents.currentRoot(assignment.assignerAgentName) : assignment.assignerSessionId
    );
    const { content, attachments = [] } = assignment.pendingStart;
    const missing = await unreadableDispatchAttachments(attachments);
    await this.submit(
      current,
      content + missingTaskAttachments(missing),
      caller,
      attachments.filter((path6) => !missing.includes(path6))
    );
    await this.options.tasks.clearPendingStart(id, spaceId ? { spaceId } : {});
    this.deps.mark(id);
  }
  async failPending(id, error) {
    const assignment = await this.options.sessions.get(id) && await this.options.tasks.get(id);
    if (!assignment?.pendingStart) return;
    const detail = error instanceof Error ? error.message : String(error);
    await this.options.tasks.clearPendingStart(id, { startFailed: true });
    await this.options.sessions.update(id, { status: "error", errorMessage: detail });
    this.ended(id);
    this.deps.mark(id);
    this.deps.reportFailed?.({
      sessionId: id,
      turnId: "",
      key: `${id}:pending-start:${assignment.assignedAt}:failed`,
      detail
    });
  }
};

// packages/local-runtime-v2/src/service/assignment/orchestration/session-ancestry.ts
async function findOwningTaskSessionId(readers, sessionId) {
  const owner = await findSessionAncestor(
    (id) => readers.sessions.get(id),
    sessionId,
    (session) => readers.tasks.assignerOf(session.sessionId) !== void 0
  );
  return owner?.sessionId;
}

// packages/local-runtime-v2/src/service/assignment/orchestration/status.service.ts
async function heldByBackground(facts, session) {
  if (session.status === "started") return false;
  return (await facts.status(session)).state === "running";
}
async function stopHeldRound(options, sessionId, reports) {
  const last = await options.facts.lastTurn(sessionId);
  await options.sessions.update(sessionId, { status: "aborted" });
  if (!last) return;
  const key = `${sessionId}:${last.turnId}:stopped`;
  reports?.ended({ sessionId, turnId: last.turnId, key, detail: "" }, "stopped");
}

// packages/local-runtime-v2/src/service/assignment/state/assignment-refusals.ts
function coded(message, code) {
  return Object.assign(new Error(message), { code });
}
function assertBunnyAssigner(caller, isTaskSession, bunnyAgentName) {
  if (caller.agentName !== bunnyAgentName)
    throw Object.assign(new Error("Only Bunny can assign tasks"), {
      code: "ASSIGNMENT_NOT_BUNNY"
    });
  if (isTaskSession)
    throw Object.assign(new Error(NESTED_TASK_REFUSAL), { code: "ASSIGNMENT_NESTED_TASK" });
}
function refuseSend(current) {
  if (current?.pendingStart) throw new Error(ASSIGNMENT_ERROR.sendQueued);
  const completion = current?.completion;
  if (completion?.state === "cancelled")
    throw coded(ASSIGNMENT_ERROR.sendCancelled, "ASSIGNMENT_CANCELLED");
  if (completion?.state === "taken_over")
    throw coded(assignmentTakenOver(completion.successorSessionId), "ASSIGNMENT_TAKEN_OVER");
}
function assertAcceptableConclusion(item, ids) {
  if (!item.sessionId.trim() || !item.summary.trim() || ids.has(item.sessionId))
    throw new Error("Task IDs must be unique and conclusions must not be empty");
}
async function requireReadableAttachments(attachments, turnId, turnMessages) {
  const userAttached = turnMessages && attachments?.length ? await turnUserAttachmentPaths(turnId, turnMessages) : void 0;
  const refusals = await refusedDispatchAttachments(attachments, { userAttached });
  if (!refusals.length) return;
  throw coded(
    `attachments cannot be handed to the task: ${describeDispatchAttachmentRefusals(refusals)}`,
    refusalsAreOnlyUnreadable(refusals) ? "ASSIGNMENT_ATTACHMENT_UNREADABLE" : "ASSIGNMENT_ATTACHMENT_REFUSED"
  );
}

// packages/local-runtime-v2/src/service/assignment/orchestration/execution-location.ts
import os from "node:os";
import path3 from "node:path";
import { randomBytes } from "node:crypto";
import { mkdir as mkdir3, readdir, realpath as realpath2, rmdir, stat as stat5, unlink } from "node:fs/promises";
function projectDirectoryOf(session) {
  return session.projectWorkspaceDir ?? session.runLocation?.parentRepoDir ?? session.workspaceDir;
}
function executionLocationLabel(session) {
  if (session.isDefaultWorkspace) return executionLocationText({ worktree: false });
  return executionLocationText({
    project: path3.basename(projectDirectoryOf(session)),
    worktree: session.runLocation?.mode.includes("worktree") === true
  });
}
function newAssignmentWorktreeBranch(nowMs) {
  const date = new Date(nowMs);
  const pad = (value) => String(value).padStart(2, "0");
  const stamp = `${String(date.getFullYear())}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  return `feat/auto-${stamp}-${randomBytes(4).toString("hex")}`;
}
async function claimDirectory(dir) {
  const first = await mkdir3(dir, { recursive: true });
  if (first === void 0) return [];
  const created = [];
  for (let current = path3.resolve(dir); ; current = path3.dirname(current)) {
    created.unshift(current);
    if (current === path3.resolve(first) || current === path3.dirname(current)) break;
  }
  return created;
}
async function claimFile(file, contents) {
  const createdDirs = await claimDirectory(path3.dirname(file));
  if (await exists(file)) return { createdDirs };
  try {
    await replaceFileAtomically(file, contents);
  } catch (error) {
    await removeCreatedDirectories(createdDirs, { warn: () => void 0 });
    throw error;
  }
  return { createdDirs, createdFiles: [file] };
}
function mergeClaims(left, right) {
  return {
    ...left,
    createdDirs: [...left.createdDirs, ...right.createdDirs],
    createdFiles: [...left.createdFiles ?? [], ...right.createdFiles ?? []]
  };
}
async function claimWorktree(repoDir, branch) {
  const repo = await realpath2(repoDir);
  const parent = path3.join(repo, ".worktrees");
  const dir = path3.join(parent, branch.replaceAll("/", "-"));
  if (await exists(dir)) return { createdDirs: [] };
  const branchExists = (await git(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], repo)).code === 0;
  return {
    createdDirs: await exists(parent) ? [] : [parent],
    worktree: { repoDir: repo, dir, branch, ownsBranch: !branchExists }
  };
}
async function releaseExecutionLocation(claim, logger2) {
  const keptWorktree = claim.worktree ? await releaseWorktree(claim.worktree, logger2) : false;
  const keptDir = keptWorktree ? claim.worktree?.dir : void 0;
  for (const file of claim.createdFiles ?? []) await removeCreatedFile(file, logger2);
  await removeCreatedDirectories(
    claim.createdDirs.filter((dir) => !keptDir?.startsWith(`${dir}${path3.sep}`)),
    logger2
  );
}
async function removeCreatedDirectories(createdDirs, logger2) {
  for (const dir of [...createdDirs].reverse()) await removeEmptyDirectory(dir, logger2);
}
async function releaseWorktree(worktree, logger2) {
  let kept = false;
  if (await exists(worktree.dir)) {
    const removed = await git(["worktree", "remove", worktree.dir], worktree.repoDir);
    if (removed.code !== 0) {
      kept = !await removeEmptyDirectory(worktree.dir, logger2, removed.stderr.trim());
    }
  }
  if (kept || !worktree.ownsBranch) return kept;
  const deleted = await git(["branch", "-D", worktree.branch], worktree.repoDir);
  const missing = /not found/i.test(deleted.stderr);
  if (deleted.code !== 0 && !missing)
    logger2.warn(
      { event: "assignment_rollback_branch_kept", branch: worktree.branch, error: deleted.stderr },
      "Could not delete the branch created for a failed assignment"
    );
  return kept;
}
async function removeEmptyDirectory(dir, logger2, reason) {
  try {
    if ((await readdir(dir)).length > 0) {
      logger2.warn(
        { event: "assignment_rollback_dir_kept", dir, ...reason ? { reason } : {} },
        "Kept a directory created for a failed assignment because it is not empty"
      );
      return false;
    }
    await rmdir(dir);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return true;
    logger2.warn(
      { event: "assignment_rollback_dir_kept", dir, error: String(error) },
      "Could not remove a directory created for a failed assignment"
    );
    return false;
  }
}
async function removeCreatedFile(file, logger2) {
  try {
    await unlink(file);
  } catch (error) {
    if (error.code === "ENOENT") return;
    logger2.warn(
      { event: "assignment_rollback_file_kept", file, error: String(error) },
      "Could not remove a file created for a failed assignment"
    );
  }
}
async function exists(target) {
  try {
    await stat5(target);
    return true;
  } catch {
    return false;
  }
}
function broadRoots() {
  return [path3.parse(process.cwd()).root, os.homedir()];
}
async function containingProject(candidates, target, exactOnly = broadRoots()) {
  const real = await existingDirectory(path3.resolve(target));
  if (!real) return void 0;
  const key = normalizeCase(real);
  const broad = new Set(await Promise.all(exactOnly.map(canonicalDirectory)));
  const resolved = await Promise.all(candidates.map(canonicalDirectory));
  let best;
  resolved.forEach((root, index) => {
    const match = containment(root, key);
    if (!match || !match.exact && broad.has(root)) return;
    if (!best || match.depth > best.depth) best = { index, ...match };
  });
  const projectDir = best ? candidates[best.index] : void 0;
  if (!best || !projectDir) return void 0;
  return {
    projectDir,
    projectName: path3.basename(projectDir),
    directory: best.exact ? projectDir : real
  };
}
async function defaultProjectOf(directory, internal) {
  if (!directory?.trim()) return void 0;
  const real = await existingDirectory(directory);
  if (!real) return void 0;
  const key = normalizeCase(real);
  const broad = await Promise.all(broadRoots().map(canonicalDirectory));
  if (broad.includes(key)) return void 0;
  const owned = await Promise.all((internal ?? []).map(canonicalDirectory));
  if (owned.some((root) => containment(root, key) !== void 0)) return void 0;
  return { projectDir: real, projectName: path3.basename(real), directory: real };
}
async function repositoryOf(directory) {
  const result = await git(["rev-parse", "--show-toplevel", "--show-prefix"], directory);
  if (result.code !== 0) return void 0;
  const [root = "", prefix2 = ""] = result.stdout.split(/\r?\n/);
  if (!root.trim()) return void 0;
  return { root: root.trim(), subPath: prefix2.trim().replace(/[\\/]+$/, "") };
}
async function projectStart(directory, worktree, nowMs) {
  const repository = worktree ? await repositoryOf(directory) : void 0;
  if (!repository) {
    if (worktree) throw new Error("A worktree requires a Git project");
    return { workspaceDir: directory, claim: { createdDirs: [] } };
  }
  const workspaceDir = repository.subPath ? repository.root : directory;
  const newWorktreeBranch = newAssignmentWorktreeBranch(nowMs);
  return {
    workspaceDir,
    runLocation: { mode: "new-worktree", newWorktreeBranch },
    ...repository.subPath ? { subPath: repository.subPath } : {},
    claim: await claimWorktree(workspaceDir, newWorktreeBranch)
  };
}
async function isDirectory(directory) {
  return await existingDirectory(directory) !== void 0;
}
async function existingDirectory(directory) {
  try {
    const real = await realpath2(directory);
    return (await stat5(real)).isDirectory() ? real : void 0;
  } catch {
    return void 0;
  }
}
async function canonicalDirectory(directory) {
  try {
    return normalizeCase(await realpath2(directory));
  } catch {
    return normalizeCase(path3.resolve(directory));
  }
}
function containment(root, target) {
  const relative = path3.relative(root, target);
  const outside = relative === ".." || relative.startsWith(`..${path3.sep}`) || path3.isAbsolute(relative);
  if (outside) return void 0;
  return { depth: root.split(path3.sep).filter(Boolean).length, exact: relative === "" };
}
function normalizeProjectDir(directory) {
  return normalizeCase(path3.resolve(directory));
}
function projectByName(dirs, name) {
  const matches2 = dirs.filter((dir) => path3.basename(dir) === name);
  const projectDir = matches2.length === 1 ? matches2[0] : void 0;
  return projectDir ? { projectDir, projectName: path3.basename(projectDir), directory: projectDir } : void 0;
}
function normalizeCase(directory) {
  return process.platform === "win32" ? directory.toLowerCase() : directory;
}

// packages/local-runtime-v2/src/service/assignment/dispatched-tasks.ts
async function assignerSessionOf(tasks, sessionId) {
  return (await tasks.get(sessionId))?.assignerSessionId;
}
async function listDispatchedTasks(stores, assignerSessionIds, limit = 200) {
  assertTaskLimit(limit);
  const ids = [...new Set(assignerSessionIds)];
  if (ids.length === 0 || limit === 0) return [];
  const assigned = sortTasksByDispatchOrder(
    await stores.tasks.list({ assignerSessionId: ids })
  ).slice(0, limit);
  const sessions = await Promise.all(
    assigned.map(({ sessionId }) => stores.sessions.get(sessionId))
  );
  return assigned.flatMap(({ sessionId, assignment }, index) => {
    const session = sessions[index];
    const completionState = toCompletionState(assignment.completion);
    return session ? [
      {
        sessionId,
        assignerSessionId: assignment.assignerSessionId,
        session,
        ...completionState ? { completionState } : {}
      }
    ] : [];
  });
}
function taskOrder(task) {
  return {
    closed: Boolean(task.assignment.completion),
    at: task.assignment.assignedAt,
    id: task.sessionId
  };
}
function compareTaskOrder(a, b) {
  const closed = Number(a.closed) - Number(b.closed);
  if (closed) return closed;
  const at = b.at - a.at;
  if (at) return at;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}
function sortTasksByDispatchOrder(tasks) {
  return [...tasks].sort((a, b) => compareTaskOrder(taskOrder(a), taskOrder(b)));
}
function assertTaskLimit(limit) {
  if (!Number.isSafeInteger(limit) || limit < 0)
    throw new AssignmentCursorError("Invalid assignment limit");
}
function toCompletionState(completion) {
  if (!completion) return void 0;
  if (completion.reason === "stalled") return "failed";
  if (completion.state === "cancelled" || completion.state === "taken_over") return "stopped";
  return "completed";
}
function decodeCursor(value, agent, item) {
  try {
    const cursor = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (!cursor || cursor.agent !== agent || cursor.item !== item || typeof cursor.closed !== "boolean" || !Number.isFinite(cursor.at) || typeof cursor.id !== "string")
      throw new Error();
    return cursor;
  } catch {
    throw new AssignmentCursorError("Invalid assignment cursor");
  }
}
function countWorklineTasks(tasks, links) {
  const counts = /* @__PURE__ */ Object.create(null);
  for (const task of tasks) {
    const id = links.get(task.sessionId);
    if (id) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}
function assignmentPage(tasks, links, agent, input) {
  const limit = input.limit ?? 50;
  assertTaskLimit(limit);
  const cursor = input.cursor ? decodeCursor(input.cursor, agent, input.worklineId) : void 0;
  const worklineCounts = countWorklineTasks(tasks, links);
  const scoped = sortTasksByDispatchOrder(
    tasks.filter(
      (task) => input.worklineId === void 0 || links.get(task.sessionId) === input.worklineId
    )
  );
  const remaining = cursor ? scoped.filter((task) => compareTaskOrder(taskOrder(task), cursor) > 0) : scoped;
  const selected = remaining.slice(0, limit);
  const hasMore = limit > 0 && remaining.length > selected.length;
  const last = selected.at(-1);
  return {
    selected,
    worklineCounts,
    totalCount: scoped.length,
    hasMore,
    ...hasMore && last ? {
      nextCursor: Buffer.from(
        JSON.stringify({ agent, item: input.worklineId, ...taskOrder(last) })
      ).toString("base64url")
    } : {}
  };
}
async function listAssignmentPage(options, agent, input, status) {
  const { selected, ...page } = assignmentPage(
    await options.tasks.list({ archived: false, assignerAgentName: agent }),
    options.worklines.sessionSpaces(),
    agent,
    input
  );
  const statuses = await Promise.all(
    selected.map(async ({ sessionId, assignment }) => {
      const session = await options.sessions.get(sessionId);
      return session && !session.archived ? status(session, assignment) : void 0;
    })
  );
  return {
    ...page,
    assignments: statuses.filter((item) => item !== void 0)
  };
}

// packages/local-runtime-v2/src/service/assignment/state/task-error-reason.ts
var OTHER_ERROR_CHARS = 200;
var REASON_BY_KIND = {
  abort: TASK_ERROR_REASON.aborted,
  timeout: TASK_ERROR_REASON.network,
  network: TASK_ERROR_REASON.network,
  rate_limited: TASK_ERROR_REASON.busy,
  tpm_rate_limited: TASK_ERROR_REASON.busy,
  overloaded: TASK_ERROR_REASON.busy,
  usage_limit: TASK_ERROR_REASON.quota,
  credits_exhausted: TASK_ERROR_REASON.quota,
  auth: TASK_ERROR_REASON.auth,
  content_filter: TASK_ERROR_REASON.refusal,
  server_error: TASK_ERROR_REASON.server,
  empty_response: TASK_ERROR_REASON.server,
  length: TASK_ERROR_REASON.outputLimit,
  not_found: TASK_ERROR_REASON.notFound,
  bad_request: TASK_ERROR_REASON.badRequest
};
function taskErrorReason(error) {
  if (refusalCooldownMs(error) !== void 0) return TASK_ERROR_REASON.refusalCooldown;
  const { facts } = normalizeLLMError({ errorMessage: error });
  if (facts.signals.has("context_overflow") || facts.signals.has("request_too_large")) {
    return TASK_ERROR_REASON.tooLong;
  }
  const reason = REASON_BY_KIND[toLLMMetricErrorKind(facts)];
  if (reason) return reason;
  const firstLine = error.trim().split(/\r?\n/u)[0] ?? "";
  return firstLine.length <= OTHER_ERROR_CHARS ? firstLine : `${firstLine.slice(0, OTHER_ERROR_CHARS - 1)}\u2026`;
}

// packages/local-runtime-v2/src/service/assignment/text-review/task-text.ts
var FIELD_SEPARATOR = "\n\n";
async function refusalsOneByOne(gate, texts2, locate) {
  const whole = await gate.check(texts2.join(FIELD_SEPARATOR), { locate: false });
  if (whole.kind !== "block") return /* @__PURE__ */ new Map();
  if (texts2.length === 1) return /* @__PURE__ */ new Map([[0, whole]]);
  const alone = await gate.checkAll(texts2, locate ? void 0 : { locate: false });
  return new Map(
    alone.flatMap(
      (outcome2, index) => outcome2.kind === "block" ? [[index, outcome2]] : []
    )
  );
}
async function assertFieldsWritable(gate, fields) {
  const parts = fields.filter((field3) => field3.text.trim());
  const [only] = parts;
  if (!gate || !only) return;
  if (parts.length === 1) return gate.assertWritable(only.text, only.label);
  const refusals = await refusalsOneByOne(
    gate,
    parts.map((field3) => field3.text),
    true
  );
  const [first] = [...refusals].sort(([a], [b]) => a - b);
  const field2 = first && parts[first[0]];
  if (first && field2) throw new WriteReviewBlockedError(field2.label, first[1].hit);
}
async function assertDispatchWritable(gates, input) {
  if (!gates) return;
  const fields = [
    [gates.taskTitle, { label: "\u6D3E\u4EFB\u52A1\u7684 title\uFF08\u4EFB\u52A1\u6807\u9898\uFF09", text: input.title }],
    [gates.taskGoal, { label: "\u6D3E\u4EFB\u52A1\u7684 content\uFF08\u4EFB\u52A1\u76EE\u6807\uFF09", text: input.content }],
    ...(input.doneWhen ?? []).map(
      (text, index) => [
        gates.doneWhen,
        { label: `\u6D3E\u4EFB\u52A1\u7684 done_when \u7B2C ${index + 1} \u6761\uFF08\u5B8C\u6210\u6807\u51C6\uFF09`, text }
      ]
    ),
    [gates.userWords, { label: "\u6D3E\u4EFB\u52A1\u7684 user_words\uFF08\u7528\u6237\u539F\u8BDD\uFF09", text: input.userWords }]
  ];
  const byGate = /* @__PURE__ */ new Map();
  for (const [gate, field2] of fields) byGate.set(gate, [...byGate.get(gate) ?? [], field2]);
  const settled = await Promise.allSettled(
    [...byGate].map(([gate, group]) => assertFieldsWritable(gate, group))
  );
  for (const outcome2 of settled) if (outcome2.status === "rejected") throw outcome2.reason;
}
async function assertCreateInputWritable(gates, input) {
  validateCreateInput(input);
  await assertDispatchWritable(gates, input);
}
var WITHHELD_CONCLUSION = "\u7ED3\u6848\u6458\u8981\u6CA1\u6709\u8BB0\u5F55\uFF1A\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\u3002\u4EFB\u52A1\u5DF2\u7167\u5E38\u7ED3\u6848\uFF1B\u9700\u8981\u544A\u8BC9\u7528\u6237\u7684\u7ED3\u8BBA\uFF0C\u8BF7\u6362\u4E2A\u8BF4\u6CD5\u5728\u5BF9\u8BDD\u91CC\u8BF4\u3002";
var WITHHELD_CANCEL_REASON = "\u53D6\u6D88\u539F\u56E0\u6CA1\u6709\u8BB0\u5F55\uFF1A\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\u3002\u4EFB\u52A1\u5DF2\u7167\u5E38\u53D6\u6D88\u3002";
async function withholdRefusedConclusions(gate, entries) {
  const refused = await refusedFields(
    gate,
    entries.map((entry) => entry.result.summary)
  );
  refused.forEach((index) => {
    const entry = entries[index];
    if (!entry) return;
    entries[index] = {
      ...entry,
      result: { ...entry.result, summary: WITHHELD_CONCLUSION },
      summaryItem: { ...entry.summaryItem, summary: WITHHELD_CONCLUSION }
    };
  });
}
async function withWritableReason(gates, request) {
  const { summary } = request;
  if (summary === void 0) return request;
  const cancelled = request.state === "cancelled";
  const refused = await refusedFields(cancelled ? gates?.cancelReason : gates?.summary, [summary]);
  if (!refused.size) return request;
  return { ...request, summary: cancelled ? WITHHELD_CANCEL_REASON : WITHHELD_CONCLUSION };
}
async function refusedFields(gate, texts2) {
  const sent = texts2.flatMap((text, index) => text.trim() ? [index] : []);
  if (!gate || !sent.length) return /* @__PURE__ */ new Set();
  const refusals = await refusalsOneByOne(
    gate,
    sent.map((index) => texts2[index] ?? ""),
    false
  );
  return new Set([...refusals.keys()].flatMap((at) => sent.slice(at, at + 1)));
}
async function reviewedReply(gate, text, sessionId) {
  return await replyRefused(gate, text) ? withheldReply(sessionId) : text;
}
function replyBody(message) {
  return message?.msg_content ?? message?.msgContent ?? message?.content;
}
function lastReplyIndex(messages) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    const body = replyBody(message);
    if (message?.role === "assistant" && typeof body === "string" && body.trim()) return index;
  }
  return -1;
}
function lastReply(messages) {
  const body = replyBody(messages[lastReplyIndex(messages)]);
  return typeof body === "string" ? body : "";
}
async function replyRefused(gate, text) {
  if (!gate || !text.trim()) return false;
  return (await gate.check(text, { locate: false })).kind === "block";
}
var WITHHELD_SUMMARY = "\u8FD9\u4E00\u8F6E\u56DE\u590D\u7684\u9996\u53E5\u6CA1\u6709\u8BB0\u5F55\uFF1A\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\u3002";
async function writableSummary(gate, summary) {
  if (!gate || !summary.trim()) return summary;
  return (await gate.check(summary, { locate: false })).kind === "block" ? WITHHELD_SUMMARY : summary;
}
function withheldReply(sessionId) {
  return `\u8FD9\u4E00\u8F6E\u7684\u6700\u7EC8\u56DE\u590D\u6CA1\u6709\u8F6C\u4EA4\uFF1A\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\u3002\u539F\u6587\u4ECD\u5728\u4EFB\u52A1\u4F1A\u8BDD\u91CC\uFF0C\u9700\u8981\u65F6\u6253\u5F00\u4EFB\u52A1\u67E5\u770B\uFF1A${formatBunnyLink({ kind: "task", id: sessionId })}\uFF08\u4F1A\u8BDD ${sessionId}\uFF09\u3002\u8BF7\u636E\u6B64\u5224\u65AD\u662F\u5426\u9700\u8981\u7528\u6237\u672C\u4EBA\u67E5\u770B\uFF0C\u4E0D\u8981\u731C\u6D4B\u539F\u6587\u5185\u5BB9\u3002`;
}

// packages/local-runtime-v2/src/service/assignment/text-review/report-reply.ts
async function reviewedReport(gates, reply, sessionId, completed) {
  const text = await reviewedReply(gates?.report, reply, sessionId);
  if (!completed) return { text, summary: "" };
  const sentence = firstSentence(text);
  const kept = await Promise.all([
    writableSummary(gates?.report, sentence),
    writableSummary(gates?.summary, sentence)
  ]);
  return {
    text,
    summary: kept.every((summary) => summary === sentence) ? sentence : WITHHELD_SUMMARY
  };
}
var OffChainReviews = class {
  constructor(logger2) {
    this.logger = logger2;
  }
  logger;
  running = /* @__PURE__ */ new Map();
  /** Each task's latest handover, which the task's next one waits for. */
  latest = /* @__PURE__ */ new Map();
  next = 0;
  /** Runs a job that hands nothing over, so it waits for no other. */
  run(job) {
    this.inOrder(`job:${String(this.next)}`, job, () => void 0);
  }
  /** Runs `review` now, then hands its result to `apply` after the task's earlier results. */
  inOrder(task, review, apply) {
    const id = this.next++;
    const handover = this.handOver(this.latest.get(task), this.guarded(review), apply);
    this.latest.set(task, handover);
    this.running.set(id, this.unlist(task, id, handover));
  }
  async guarded(review) {
    await Promise.resolve();
    try {
      return await review();
    } catch (error) {
      this.warn(error);
      return void 0;
    }
  }
  async handOver(earlier, reviewing, apply) {
    const reviewed = await reviewing;
    await earlier;
    try {
      if (reviewed !== void 0) apply(reviewed);
    } catch (error) {
      this.warn(error);
    }
  }
  async unlist(task, id, handover) {
    await handover;
    this.running.delete(id);
    if (this.latest.get(task) === handover) this.latest.delete(task);
  }
  warn(error) {
    this.logger.warn(
      { error: error instanceof Error ? error.message : String(error) },
      "Assignment reply review failed"
    );
  }
  /** Resolves once every job started so far has ended, whatever its outcome. */
  async settled() {
    await Promise.allSettled([...this.running.values()]);
  }
};
function renderTaskReport2(parts) {
  const report = renderTaskReportBody(parts);
  return parts.reviewChecks ? { ...report, content: `${report.content}
${parts.reviewChecks}` } : report;
}
function renderTaskReportBody({ item, assignment, text, spaceName, assets }) {
  const safe2 = escapeAssignmentData;
  const userWords = assignment.userWords?.trim();
  return renderTaskReport({
    title: safe2(item.title),
    ...spaceName ? { spaceName: safe2(spaceName) } : {},
    projectName: safe2(item.projectName),
    sessionId: safe2(item.sessionId),
    initiator: item.initiator,
    markedCompleteByUser: assignment.completion?.reason === "user_marked",
    ...item.state === "failed" ? { error: safe2(taskErrorReason(item.detail ?? "")) } : {},
    ...item.state === "stopped" ? { stopped: item.stoppedByUser ? "user" : "other" } : {},
    ...userWords ? { userWords: safe2(userWords) } : {},
    criteria: (assignment.doneWhen ?? []).map((criterion) => safe2(criterionText(criterion))),
    finalReply: reportReply(
      text,
      item.sessionId,
      assets.length === 0 ? REPORT_TEXT_ONLY_REPLY_TOKENS : REPORT_REPLY_TOKENS
    ).map(safe2),
    ...reportFiles2(assets)
  });
}
function reportFiles2(assets) {
  const paths = (role) => assets.filter((asset) => asset.role === role).map((asset) => escapeAssignmentData(asset.path));
  if (!assets.some((asset) => asset.role)) return { files: paths() };
  return { deliverables: paths("deliverable"), evidence: paths("evidence"), files: paths() };
}
function firstSentence(text) {
  return text.trim().match(/^[^。！？.!?\n]+[。！？.!?]?/u)?.[0] ?? "";
}
function reportReply(text, sessionId, maxTokens = REPORT_REPLY_TOKENS) {
  const estimator = createDefaultTokenEstimator();
  const tokens = estimator.estimateTextTokens(text);
  if (tokens <= maxTokens) return [text];
  const opening = text.trim().split(/\n[ \t]*\n/u, 1)[0] ?? "";
  return [
    fitTokens(opening, REPORT_REPLY_TOKENS, "head"),
    replyPreviewNote(tokens, sessionId, "opening")
  ];
}
function finalReply(text, sessionId) {
  const estimator = createDefaultTokenEstimator();
  const tokens = estimator.estimateTextTokens(text);
  if (tokens <= FULL_REPLY_TOKENS) return [text];
  const head = fitTokens(text, PREVIEW_EDGE_TOKENS, "head");
  const tail = fitTokens(text.slice(head.length), PREVIEW_EDGE_TOKENS, "tail");
  return [
    head,
    replyOmissionLine(tokens - estimator.estimateTextTokens(head + tail)),
    tail,
    replyPreviewNote(tokens, sessionId)
  ];
}
function fitTokens(text, limit, end) {
  const estimator = createDefaultTokenEstimator();
  const piece = (length) => end === "head" ? text.slice(0, length) : text.slice(text.length - length);
  let low = 0;
  let high = text.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (estimator.estimateTextTokens(piece(middle)) <= limit) low = middle;
    else high = middle - 1;
  }
  const cut2 = end === "head" ? low : text.length - low;
  if (cut2 > 0 && cut2 < text.length && /[\uDC00-\uDFFF]/.test(text.charAt(cut2))) low -= 1;
  return piece(low);
}

// packages/local-runtime-v2/src/service/assignment/review-target-reader.ts
var INPUT_LOOKBACK_MESSAGES = 20;
async function readReviewTarget(sources, input) {
  const { sessionId, reportKey: reportKey2 } = input.reviewOf;
  const assignment = await read(() => sources.tasks.get(sessionId));
  const materials = reportKey2 ? await readNamedReport(sources, sessionId, reportKey2) : await readLatestRound(sources, sessionId);
  const refs = await readSelectionRefs(sources, input);
  return {
    sessionId,
    ...reportKey2 ? { reportKey: reportKey2 } : {},
    ...assignment?.goal ? { goal: assignment.goal } : {},
    ...assignment?.doneWhen?.length ? { doneWhen: assignment.doneWhen } : {},
    ...roundFields(materials),
    ...refs.length ? { userSelectionRefs: refs } : {}
  };
}
function roundFields(materials) {
  return {
    ...materials.reply.length ? { finalReply: materials.reply } : {},
    ...materials.withheld ? { replyWithheld: true } : {},
    ...roundFiles(materials.files ?? []),
    ...materials.turnId ? { roundTurnId: materials.turnId } : {},
    // A withheld reply is material the reviewer does not get, so the block says so as well.
    ...materials.unavailable || materials.withheld ? { materialsUnavailable: true } : {}
  };
}
function roundFiles(files) {
  const paths = (role) => [
    ...new Set(files.filter((file) => file.role === role).map((file) => file.path))
  ];
  if (!files.some((file) => file.role)) return files.length ? { files: paths() } : {};
  const unlabeled = paths();
  return {
    deliverables: paths("deliverable"),
    evidence: paths("evidence"),
    ...unlabeled.length ? { files: unlabeled } : {}
  };
}
async function readNamedReport(sources, sessionId, reportKey2) {
  const turnId = reportKeyTurn(sessionId, reportKey2);
  const messages = turnId ? await read(() => sources.facts.messages(sessionId, turnId)) : void 0;
  if (!turnId || !messages?.length) return { reply: [], files: void 0, unavailable: true };
  return {
    ...await boundReply(sources, messages, sessionId),
    files: await read(() => sources.assets(sessionId, turnId))
  };
}
async function readLatestRound(sources, sessionId) {
  const last = await read(() => sources.facts.lastTurn(sessionId));
  if (!last) return { reply: [], files: void 0, unavailable: true };
  const messages = await read(() => sources.facts.messages(sessionId, last.turnId));
  return {
    ...await boundReply(sources, messages ?? [], sessionId),
    // Delivered files are read with the same round as the reply, never across the Session.
    files: await read(() => sources.assets(sessionId, last.turnId)),
    turnId: last.turnId
  };
}
function reportKeyTurn(sessionId, reportKey2) {
  const parts = reportKey2.split(":");
  if (parts.length !== 3 || parts[0] !== sessionId) return void 0;
  const turnId = parts[1];
  const state = parts[2];
  return turnId && state ? turnId : void 0;
}
async function boundReply(sources, messages, sessionId) {
  const raw = lastReply(messages);
  if (await replyRefused(sources.writeReview?.report, raw)) return { reply: [], withheld: true };
  return { reply: raw.trim() ? finalReply(raw, sessionId) : [] };
}
async function readSelectionRefs(sources, input) {
  const { callerSessionId, callerTurnId } = input;
  const messages = callerTurnId ? await read(() => sources.facts.messages(callerSessionId, callerTurnId)) : await read(
    () => sources.messages.listRecent(input.callerSessionId, {
      limit: INPUT_LOOKBACK_MESSAGES,
      role: "user"
    })
  );
  const texts2 = (messages ?? []).filter((message) => messageRole(message) === "user").map(messageText).filter((text) => typeof text === "string" && text.length > 0);
  return parseSelectionRefs(texts2.join("\n"));
}
async function read(run) {
  try {
    return await run();
  } catch {
    return void 0;
  }
}
function messageRole(message) {
  return typeof message === "object" && message !== null ? Reflect.get(message, "role") : void 0;
}
function messageText(message) {
  if (typeof message !== "object" || message === null) return void 0;
  const body = Reflect.get(message, "msg_content") ?? Reflect.get(message, "msgContent") ?? Reflect.get(message, "content");
  return typeof body === "string" ? body : void 0;
}
var SURFACE_LINE = /^Surface:\s*([\w-]+)\s*$/u;
var WHOLE_MESSAGE_LINE = /^Quoted message\s*\(message ([^,]+?), part ([^,]*?)(?:, segment \d+ of \d+ in that reply)?(?:, task card)?, full text\):\s*"/u;
var EXCERPT_LINE = /^Quoted excerpt(?:\s+\d+)?\s*\(message ([^,]+?), part (\d+)\)(\s+\[activity card\])?:\s*"/u;
function parseSelectionRefs(text) {
  const scan = { lines: text.split("\n"), refs: [], seen: /* @__PURE__ */ new Set() };
  let surface;
  for (let index = 0; index < scan.lines.length; index += 1) {
    const line = scan.lines[index] ?? "";
    const surfaceMatch = SURFACE_LINE.exec(line);
    if (surfaceMatch) {
      surface = surfaceMatch[1];
      continue;
    }
    const match = matchQuoteLine(line);
    if (!match) continue;
    index = appendSelectionRef(scan, index, match, surface);
  }
  return scan.refs;
}
function matchQuoteLine(line) {
  return WHOLE_MESSAGE_LINE.exec(line) ?? EXCERPT_LINE.exec(line);
}
function appendSelectionRef(scan, index, match, surface) {
  const quoted = readQuoted(scan.lines, index, match[0].length);
  const messageId = match[1]?.trim();
  if (!messageId) return quoted.lastLine;
  const part = match[2]?.trim() ?? "";
  const key = `${messageId}\0${part}`;
  if (scan.seen.has(key)) return quoted.lastLine;
  scan.seen.add(key);
  scan.refs.push({
    messageId,
    ...surface ? { surface } : {},
    ...quoted.text ? { summary: firstSentence2(quoted.text) } : {}
  });
  return quoted.lastLine;
}
function readQuoted(lines, index, start) {
  let text = (lines[index] ?? "").slice(start);
  let cursor = index;
  for (; ; ) {
    const end = closingQuote(text);
    if (end >= 0) return { text: unquote(text.slice(0, end)), lastLine: cursor };
    cursor += 1;
    const next = lines[cursor];
    if (next === void 0) return { text: unquote(text), lastLine: cursor - 1 };
    text += `
${next}`;
  }
}
function closingQuote(text) {
  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (char === "\\") {
      index += 1;
      continue;
    }
    if (char === '"') return index;
  }
  return -1;
}
function unquote(value) {
  return value.replace(/\\"/gu, '"').replace(/\\\\/gu, "\\").trim();
}
function firstSentence2(text) {
  const flat = text.replace(/\s+/gu, " ").trim();
  return flat.match(/^[^。！？.!?]+[。！？.!?]?/u)?.[0]?.trim() ?? flat;
}

// packages/local-runtime-v2/src/service/assignment/state/assignment-status-facts.ts
function underReviewBy(assignment, coordinatorId, reportKey2) {
  return !assignment.completion && assignment.review?.sessionId === coordinatorId && assignment.review.reportKey === reportKey2;
}
function stalled(reason) {
  return reason === void 0 ? {} : { stalled: true, stallReason: reason };
}
function reviewFailed(state, assignment) {
  const error = assignment?.reviewError;
  if (!error || state !== "completed" || assignment.completion || assignment.review) return {};
  return { state: "review_failed", errorMessage: error.reason };
}
function endedOpenRound(state, assignment) {
  return (state === "completed" || state === "failed") && assignment !== void 0 && !assignment.completion && !assignment.pendingStart;
}

// packages/local-runtime-v2/src/service/assignment/verdict/verdict-gate.ts
function verdictStatus(assignment) {
  const verdict = assignment?.verdict;
  if (assignment?.completion) return verdict ? { verdict } : {};
  if (!verdictGated(assignment)) return verdict ? { verdict } : {};
  if (!verdict) return { verdictReviewing: true };
  const claimed = assignment?.verdictClaim?.revision === verdict.revision;
  return claimed ? { verdict } : { awaitingConclusion: true, verdict };
}
function verdictGated(assignment) {
  return assignment?.reviewTask !== void 0;
}
function isVerdictGated(assignment) {
  return verdictGated(assignment) && assignment?.completion === void 0;
}
var VERDICT_CLAIM_TOOL = "assignment_claim_verdict";
function verdictGateBlock(assignment) {
  if (!verdictGated(assignment)) return void 0;
  if (!assignment.verdict)
    return "This task is being reviewed: wait for the review verdict before concluding it.";
  const claim = assignment.verdictClaim;
  if (!claim || claim.revision !== assignment.verdict.revision)
    return `The review verdict has not been read yet: call ${VERDICT_CLAIM_TOOL} with this task's session_id to read it, then conclude the task.`;
  return void 0;
}
function conclusionNotRecorded(sessionIds, note) {
  return Object.assign(
    new Error(`No conclusion was recorded for: ${sessionIds.join(", ")}${note ? `. ${note}` : ""}`),
    { code: "ASSIGNMENT_CONCLUSION_NOT_RECORDED" }
  );
}
function startVerdictReview(store, input) {
  return store.tasks.startVerdictReview(input.sessionId, {
    sessionId: input.reviewTaskId,
    reportKey: input.reportKey,
    at: store.nowMs()
  });
}
async function recordVerdict(store, input) {
  const applied = await store.tasks.recordVerdict(input.sessionId, input.verdict);
  if (!applied) return { applied: false, claimed: false };
  const claimed = await store.tasks.appendEvent(input.sessionId, {
    type: "task.verdict_recorded",
    payload: {
      reviewTaskId: input.verdict.reviewTaskId,
      revision: input.verdict.revision,
      outcome: input.verdict.outcome,
      source: input.verdict.source,
      parseFailed: input.verdict.parseFailed === true
    },
    dedupeKey: verdictIdempotencyKey({
      reviewTaskId: input.verdict.reviewTaskId,
      revision: input.verdict.revision
    })
  });
  store.mark(input.sessionId);
  if (claimed) store.onRecorded?.(input.sessionId, input.verdict);
  return { applied: true, claimed };
}
async function claimStoredVerdict(store, input) {
  const claimed = await store.tasks.claimVerdict(input.sessionId, {
    by: input.by,
    at: store.nowMs()
  });
  if (claimed) store.mark(input.sessionId);
  return claimed;
}

// packages/local-runtime-v2/src/service/assignment/state/origin-routing.ts
function checkedByBunny(pending) {
  return !pending.assignment.completion && isAssignedByBunny(pending.assignment) && pending.item.initiator === "assigner";
}
function sameOrigin(items) {
  const first = items[0];
  if (!first) return [];
  const key = originKey(first);
  return items.filter((pending) => originKey(pending) === key);
}
function assignmentReportOrigin(items, maxReviewRetries) {
  const channel = items[0]?.assignment.originChannel;
  const retried = (pending) => reviewRetriedOnFailure(pending, maxReviewRetries);
  return {
    assignmentReport: {
      items: items.map(({ item, assignment, key }) => ({
        ...item,
        goal: assignment.goal ?? "",
        reportKey: key
      })),
      ...channel ? { channel: { ...channel } } : {},
      ...channel && items.some(retried) ? { retriedOnFailure: true } : {}
    }
  };
}
function reviewRetriedOnFailure(pending, maxReviewRetries) {
  if (!checkedByBunny(pending) || isVerdictGated(pending.assignment)) return false;
  if (pending.item.state !== "completed") return false;
  const retries = pending.assignment.reviewRetries;
  const spent = retries?.reportKey === pending.key ? retries.count : 0;
  return spent < maxReviewRetries;
}
function originKey(pending) {
  const channel = pending.assignment.originChannel;
  return channel ? JSON.stringify([channel.platform, channel.clientName, channel.chatId, channel.threadId ?? ""]) : "";
}
function followUpOrigin(sent, current) {
  const channel = sent ?? current?.originChannel;
  return channel ? { originChannel: originChannelColumn(channel) } : {};
}
function reportRound(pending) {
  const state = pending.item.state;
  if (!pending.turnId || state !== "completed" && state !== "failed") return {};
  return { round: { turnId: pending.turnId, state } };
}
function sameAssignment(current, expected) {
  return current?.assignedAt === expected.assignedAt && current.assignerSessionId === expected.assignerSessionId;
}
function reportKey(assignment, signal) {
  const assignedAt = assignment?.assignedAt;
  if (signal.state !== "failed" || signal.interrupted || assignedAt === void 0)
    return signal.key;
  const error = ((signal.detail ?? "").split(/\r?\n/)[0] ?? "").trim().slice(0, 200);
  return `${signal.sessionId}:${assignedAt}:failed:${error}`;
}
function allowsReportAfterCompletion(completion, gate) {
  if (!completion) return true;
  if (gate.initiator === "user" && completion.reason === "user_round") return true;
  return gate.alreadyPending === true && gate.state === "completed" && completion.state === "completed" && completion.reason === "user_marked";
}
function canReport(task, gate) {
  return !!task && roundEnded(task.session, gate.state) && recordReports(task, gate);
}
function recordReports(task, gate) {
  const assignment = task.assignment;
  return !task.session.archived && assignment.reportBack === true && allowsReportAfterCompletion(assignment.completion, gate) && assignment.lastReportedKey !== gate.key && !gate.reported.has(gate.key);
}
function roundEnded(session, state) {
  if (state === "stopped") return !stoppedByRestart(session);
  if (session.status === "started") return false;
  if (session.status === "aborted" || session.status === "interrupted")
    return stoppedByRestart(session);
  return true;
}
function isTerminalEvent(event) {
  return event.type === "session.finish" || event.type === "session.error" || event.type === "session.abort";
}
function reportSignal(event) {
  switch (event.type) {
    case "session.finish":
      return terminalSignal(event.payload, "completed");
    case "session.error":
      return terminalSignal(event.payload, "failed");
    // A stopped round reports too: without this the assigner never learns the task
    // stopped and its card waits for a conclusion that never comes.
    case "session.abort":
      return terminalSignal(event.payload, "stopped");
    default:
      return void 0;
  }
}
function terminalSignal(payload, state) {
  return {
    sessionId: payload.sessionId,
    turnId: payload.turnId,
    state,
    key: `${payload.sessionId}:${payload.turnId}:${state}`,
    ...payload.error ? { detail: payload.error } : {}
  };
}

// packages/local-runtime-v2/src/service/assignment/state/conclusion-facts.ts
function coded2(message, code) {
  return Object.assign(new Error(message), { code });
}
async function reviewConclusionHeld(assignment, success, sessionId, facts) {
  if (isVerdictGated(assignment)) return true;
  if (!success) return false;
  return await facts.hasRunningBackgroundTask?.(sessionId) === true;
}
async function prepareConclusion(ports, item) {
  const task = await ports.requireTask(item.sessionId);
  const assignment = await ports.requireAssignment(task);
  const blocked = ports.conclusionBlock(assignment);
  if (blocked) throw coded2(blocked, "ASSIGNMENT_VERDICT_REQUIRED");
  const stopped = ports.stoppedReviewBlock(assignment, item.userAskedRecheck === true);
  if (stopped) throw conclusionNotRecorded([task.sessionId], stopped);
  const turn = await ports.facts.lastTurn(task.sessionId);
  if (!turn) throw new Error("Task has no result to summarize");
  const summary = item.summary.trim();
  return {
    result: {
      sessionId: task.sessionId,
      reportKey: `${task.sessionId}:${turn.turnId}:${turn.state}`,
      summary,
      // Carried through rather than re-derived: only the caller knows whether the user asked.
      ...item.userAskedRecheck === true ? { userAskedRecheck: true } : {},
      ...item.deliverables ? { deliverables: [...item.deliverables] } : {}
    },
    summaryItem: {
      sessionId: task.sessionId,
      title: task.title ?? "",
      summary,
      // Stable across coordinator turns, different for a real new task result.
      revision: `${assignment.assignedAt}:${turn.turnId}:${turn.state}`
      // No files: Bunny's conversation shows none. They stay with the task, in its panel
      // and in the completion closeReviewed records below.
    },
    // Only a gate that is still linked routes the conclusion through closeGated. A released gate
    // goes through closeReviewed whichever way the switch is set, so one fact records one way:
    // closeGated writes no reReviewed mark, and the same task concluded with the switch on would
    // carry one. It also keeps an already-closed task benign there instead of a failed write.
    gated: isVerdictGated(assignment),
    // A task whose own background commands or subagents are still running is not done,
    // whichever path would close it: its result reaches the task, not the conclusion.
    backgroundRunning: await ports.facts.hasRunningBackgroundTask?.(task.sessionId) === true
  };
}

// packages/local-runtime-v2/src/service/assignment/verdict/review-give-up.ts
var MAX_REVIEW_RETRIES = 2;
function reviewRetry(assignment, unfinished) {
  const key = assignment.review.reportKey;
  const spent = assignment.reviewRetries?.reportKey === key ? assignment.reviewRetries.count : 0;
  if (unfinished && spent < MAX_REVIEW_RETRIES)
    return { retry: true, reviewRetries: { reportKey: key, count: spent + 1 } };
  if (!unfinished) return { retry: false };
  return { retry: false, gaveUp: true };
}
function givenUpError(review, event, exhausted, at) {
  if (event.type === "session.abort") return reviewErrorFor(review, { stopped: true }, at);
  if (!exhausted) return void 0;
  const error = event.type === "session.error" ? event.payload.error : void 0;
  return reviewErrorFor(review, error ? { error } : {}, at);
}
function reviewErrorFor(review, failure, at) {
  const detail = failure.error?.trim();
  const headline = failure.stopped ? REVIEW_STOPPED : reviewGaveUp(reviewFailureCause(failure.restart === true, detail), MAX_REVIEW_RETRIES);
  const reason = giveUpReason(headline, failure.stopped === true);
  return {
    reportKey: review.reportKey,
    reason: detail ? `${reason}
${detail}` : reason,
    at,
    ...failure.stopped ? { stopped: true } : {}
  };
}
function giveUpReason(headline, stopped) {
  return `${headline}\uFF1B${stopped ? REVIEW_STOPPED_WAY_OUT : REVIEW_GAVE_UP_WAY_OUT}`;
}
function reviewFailureCause(restart, detail) {
  if (restart) return REVIEW_FAILURE_CAUSE.restart;
  if (detail && /timed?\s*out|timeout|超时/i.test(detail)) return REVIEW_FAILURE_CAUSE.timeout;
  return REVIEW_FAILURE_CAUSE.failed;
}

// packages/local-runtime-v2/src/service/assignment/verdict/verdict-wiring.ts
function coded3(message, code) {
  return Object.assign(new Error(message), { code });
}
var STOPPED_REVIEW_NOTE = "The user stopped that review, so do not re-check it or conclude it on your own. Only when the user asks you to re-check it and conclude: re-check it, then submit that item again with user_asked_recheck set to true.";
var AssignmentVerdictWiring = class {
  constructor(host) {
    this.host = host;
  }
  host;
  /** What the verdict writes need from this service; every write stays serialized here. */
  verdictStore() {
    return {
      tasks: this.host.options.tasks,
      nowMs: () => this.host.options.nowMs(),
      mark: (id) => this.host.mark(id),
      onRecorded: (id, verdict) => this.host.verdictRecorded(id, verdict)
    };
  }
  /** Whether config.yaml turns the async review gate on for this runtime. */
  verdictGateOn() {
    return this.host.options.verdictGate?.() === true;
  }
  /**
   * Links a review task to the task it checks, so that task's conclusion becomes gated on
   * the review's verdict. Any verdict an earlier review left is dropped.
   */
  async startVerdictReview(input) {
    return this.host.serialize(async () => {
      const caller = await this.host.require(input.callerSessionId);
      const task = await this.host.require(input.sessionId);
      await this.host.requireSummaryAssignment(task, caller);
      return startVerdictReview(this.verdictStore(), input);
    });
  }
  /**
   * Stores a review verdict and wakes the assigner once per verdict.
   *
   * Idempotency is enforced by the store, not by the caller: the same verdict (same review
   * task and revision) delivered twice applies once, and the wake is claimed through a
   * dedupe key so a redelivery never produces a second turn. Nothing here has to be told
   * not to resend.
   */
  async recordVerdict(input) {
    return this.host.serialize(async () => {
      await this.requireVerdictWriter(input.callerSessionId, input.sessionId);
      const result = await recordVerdict(this.verdictStore(), input);
      if (!result.applied) this.logDroppedVerdict(input.sessionId, input.verdict);
      return result;
    });
  }
  /**
   * A review task's round ended: its final reply becomes the verdict of the task it checks.
   *
   * The revision is this review task's own, monotonic from 1, so a second round of the same
   * review supersedes the first and its claim, while a redelivery of the same round stores
   * nothing. Unreadable reviewer output is recorded as an inconclusive partial rather than
   * dropped, because a review that said nothing is still news the coordinator has to read.
   */
  async recordReviewerVerdict(input) {
    return this.host.serialize(async () => {
      const caller = await this.host.require(input.reviewTaskId);
      const reviewOf = (await this.host.options.tasks.get(caller.sessionId))?.reviewOf;
      if (!reviewOf)
        throw coded3(
          "Only a task dispatched as a review records a verdict",
          "ASSIGNMENT_VERDICT_NOT_REVIEWER"
        );
      await this.requireVerdictWriter(caller.sessionId, reviewOf.sessionId);
      const stored = (await this.host.options.tasks.get(reviewOf.sessionId))?.verdict;
      const revision = stored?.reviewTaskId === caller.sessionId ? stored.revision + 1 : 1;
      const verdict = parseVerdict({
        reviewTaskId: caller.sessionId,
        revision,
        source: "runtime",
        at: input.at,
        text: input.text
      });
      const result = await recordVerdict(this.verdictStore(), {
        sessionId: reviewOf.sessionId,
        verdict
      });
      if (!result.applied) this.logDroppedVerdict(reviewOf.sessionId, verdict);
      return result;
    });
  }
  /**
   * A dispatched review will not report: release the gate of the task it checks, with the
   * reason the user reads. Only the review actually linked to the task may be abandoned, so a
   * stale sweep can never release a gate a newer review installed.
   */
  async abandonVerdictReview(input) {
    return this.host.serialize(async () => {
      const assignment = await this.host.options.tasks.get(input.sessionId);
      const reviewTask = assignment?.reviewTask;
      if (!reviewTask || reviewTask.sessionId !== input.reviewTaskId) return false;
      const abandoned = await this.host.options.tasks.abandonVerdictReview(input.sessionId, {
        reportKey: reviewTask.reportKey,
        reason: input.reason,
        at: input.at,
        ...input.stopped === true ? { stopped: true } : {}
      });
      if (!abandoned) return false;
      this.host.mark(input.sessionId);
      this.host.options.logger.warn(
        { sessionId: input.sessionId, reviewTaskId: input.reviewTaskId },
        "A dispatched review will not report; the task waits for the user with the reason"
      );
      return true;
    });
  }
  /** Only the review task linked to `sessionId` may write that task's verdict. */
  async requireVerdictWriter(callerSessionId, sessionId) {
    const caller = await this.host.require(callerSessionId);
    const checked = await this.host.require(sessionId);
    const callerTask = await this.host.options.tasks.get(caller.sessionId);
    const checkedTask = await this.host.options.tasks.get(checked.sessionId);
    if (callerTask?.reviewOf?.sessionId !== checked.sessionId || checkedTask?.reviewTask?.sessionId !== caller.sessionId)
      throw coded3(
        "Only the review task linked to a task can record its verdict",
        "ASSIGNMENT_VERDICT_NOT_REVIEWER"
      );
  }
  /** A verdict the store refused is never silent: the coordinator has to be able to see it. */
  logDroppedVerdict(sessionId, verdict) {
    this.host.options.logger.warn(
      { sessionId, reviewTaskId: verdict.reviewTaskId, revision: verdict.revision },
      "A review verdict was not stored: the task is closed, or that revision is already stored"
    );
  }
  /**
   * Why this task's conclusion is still held, or undefined when it may be written.
   *
   * The one place the switch is read for the gate: with `bunny.verdictGate` off the gate stops
   * being a gate, so nothing it holds can be left waiting on a verdict that will never land and
   * a release that will never run. `verdictGateBlock` stays a pure reading of the task, which is
   * what its other readers want.
   */
  conclusionBlock(assignment) {
    return this.verdictGateOn() ? verdictGateBlock(assignment) : void 0;
  }
  /**
   * A coordinator turn takes the stored verdict into itself: only the assigner or its current
   * root may, and only a task the gate is holding with a verdict already stored has one.
   *
   * Explicit rather than a side effect of the wake or of concluding. The mechanism exists to
   * make "Bunny read the verdict" provable, and an implicit claim would record it without
   * anyone having read anything. A task whose gate was released keeps its verdict as evidence
   * but has no gate left for a claim to open, so claiming it would write a fact nothing reads;
   * that is refused rather than silently accepted.
   *
   * Returns the verdict itself, so the caller reads it from the same call that records who read
   * it — a claim that hands back nothing would prove nothing.
   */
  async claimVerdict(input) {
    return this.host.serialize(async () => {
      const caller = await this.host.require(input.callerSessionId);
      const task = await this.host.require(input.sessionId);
      await this.host.requireSummaryAssignment(task, caller);
      const assignment = await this.host.options.tasks.get(input.sessionId);
      if (!assignment || assignment.completion || !assignment.reviewTask || !assignment.verdict)
        throw coded3(
          "Only a task whose conclusion is gated on a stored review verdict has a verdict to read",
          "ASSIGNMENT_VERDICT_NOT_CLAIMABLE"
        );
      const verdict = assignment.verdict;
      const claimed = await claimStoredVerdict(this.verdictStore(), {
        sessionId: input.sessionId,
        by: caller.sessionId
      });
      const stored = (await this.host.options.tasks.get(input.sessionId))?.verdictClaim;
      return {
        claimed,
        by: stored?.by ?? caller.sessionId,
        at: stored?.at ?? this.host.options.nowMs(),
        revision: stored?.revision ?? verdict.revision,
        verdict
      };
    });
  }
  /**
   * Why this task's conclusion is held because the user stopped its review, or undefined when it
   * is not held. The one place that rule is decided: the check that refuses a whole batch before
   * it writes anything, and the write itself, both read it from here.
   *
   * A review the user stopped is theirs to restart: Bunny neither re-checks it nor concludes the
   * task from its own reading, exactly as the prompt tells it. Saying so beats returning nothing,
   * which would read as a conclusion that landed.
   *
   * The user asking for it is the one thing that changes that, and it arrives as an explicit
   * statement on the conclusion rather than as anything inferred here: the difference between
   * "the user asked" and "Bunny decided to" is not something the task graph can tell, and a
   * stopped review is exactly the case where guessing it wrong closes a task the user deliberately
   * stopped checking. The closure still records `reReviewed`, so a conclusion that went through
   * this door reads as Bunny's own re-check.
   */
  stoppedReviewBlock(assignment, userAskedRecheck) {
    if (assignment?.reviewError?.stopped !== true) return void 0;
    return userAskedRecheck ? void 0 : STOPPED_REVIEW_NOTE;
  }
  /** Whether this conclusion is refused for a stopped review; logs the door the user's request opened. */
  stoppedReviewHolds(result, assignment) {
    const asked = result.userAskedRecheck === true;
    if (this.stoppedReviewBlock(assignment, asked) !== void 0) return true;
    if (assignment?.reviewError?.stopped !== true) return false;
    this.host.options.logger.warn(
      { sessionId: result.sessionId },
      "Concluding a task whose review the user stopped, on the user\u2019s own request"
    );
    return false;
  }
  /**
   * Closes a task through the report Bunny is reviewing now, or through Bunny's own re-check of
   * one whose dispatched review gave up, keeping its conclusion and delivered files.
   *
   * Says what it did rather than returning nothing: a task nobody put under review has nothing
   * this can close, and the caller has to tell that apart both from a closure that landed and
   * from a write that lost a race.
   */
  closeReviewed(result, callerSessionId) {
    return this.host.serialize(async () => {
      const { sessionId, reportKey: reportKey2 } = result;
      const assignment = await this.host.options.tasks.get(sessionId);
      if (assignment?.completion) return { outcome: "already-closed" };
      if (this.stoppedReviewHolds(result, assignment)) return { outcome: "review-stopped" };
      const reReview = assignment?.reviewError !== void 0;
      const underReview = assignment?.review !== void 0 && underReviewBy(assignment, callerSessionId, reportKey2);
      if (!underReview && !reReview) return { outcome: "not-written" };
      const closed = await this.host.options.tasks.finishReview(sessionId, {
        completion: {
          state: "completed",
          by: "assigner",
          at: this.host.options.nowMs(),
          reason: "review_passed",
          ...underReview ? {} : { reReviewed: true },
          summary: result.summary,
          ...await deliveredArtifacts(this.host.options.assets, sessionId, result.deliverables)
        },
        clearReportedKey: false,
        result: "passed"
      });
      if (!closed?.completion) return { outcome: "write-failed" };
      this.host.mark(sessionId);
      return { outcome: "written" };
    });
  }
  /**
   * Writes every conclusion of a validated batch.
   *
   * Every conclusion now has somewhere to land, so the only failure left is losing a race with
   * something that closed the task in between: a conclusion that wrote nothing used to read as
   * success while the task stayed open for good, and it is an error naming the tasks again.
   *
   * A task that is already closed, and one no review was ever dispatched for, are left exactly
   * as they were: repeating a conclusion is not a failure, and a task nobody put under review
   * has no conclusion of this kind to write.
   */
  async recordConclusions(results, gated, callerSessionId) {
    const failed = [];
    const stopped = [];
    for (const result of results) {
      if (gated.has(result.sessionId)) {
        if (!await this.closeGated(result)) failed.push(result.sessionId);
        continue;
      }
      const { outcome: outcome2 } = await this.closeReviewed(result, callerSessionId);
      if (outcome2 === "write-failed") failed.push(result.sessionId);
      if (outcome2 === "review-stopped") stopped.push(result.sessionId);
    }
    if (stopped.length) throw conclusionNotRecorded(stopped, STOPPED_REVIEW_NOTE);
    if (failed.length) throw conclusionNotRecorded(failed);
  }
  /**
   * A verdict-gated task concludes through the gate, not through a report Bunny happened to
   * be reviewing.
   *
   * The verdict path never writes assignment.review, and the wake that brought Bunny here is
   * a Turn of its own whose last round is not the report under review, so neither half of
   * underReviewBy can hold. Returning whether the closure was really written keeps a
   * conclusion that changed nothing from reading as success.
   */
  closeGated(result) {
    return this.host.serialize(async () => {
      const { sessionId } = result;
      const assignment = await this.host.options.tasks.get(sessionId);
      if (!assignment || assignment.completion) return false;
      const closed = await this.host.options.tasks.finishReview(sessionId, {
        completion: {
          state: "completed",
          by: "assigner",
          at: this.host.options.nowMs(),
          reason: "review_passed",
          summary: result.summary,
          ...await deliveredArtifacts(this.host.options.assets, sessionId, result.deliverables)
        },
        clearReportedKey: false,
        result: "passed"
      });
      if (!closed?.completion) return false;
      this.host.mark(sessionId);
      return true;
    });
  }
  /**
   * Everything about this review that can refuse the dispatch, and nothing that writes.
   *
   * The checked task has to exist, the caller has to be allowed to conclude it, and it has to
   * have a finished round to review. The report under review is the one the dispatch named,
   * else the report the checked task last delivered, else the key of its last finished round.
   * A checked task with no finished round has nothing to review: saying so is better than
   * dispatching a review whose gate nothing would ever open.
   *
   * Kept apart from {@link linkVerdictReview} so the create can run it with the other checks
   * that can refuse it, before anything is written. A dispatch that names `takes_over` stops
   * the task it takes over and closes its queue; refusing after that would leave the user with
   * a failed dispatch and a task that is no longer running, with nothing to show for it.
   */
  async checkVerdictReview(caller, reviewOf) {
    const task = await this.host.require(reviewOf.sessionId);
    await this.host.requireSummaryAssignment(task, caller);
    const reportKey2 = await this.reviewReportKey(reviewOf);
    if (!reportKey2)
      throw coded3("That task has no finished round to review yet", "ASSIGNMENT_REVIEW_NO_REPORT");
    return reportKey2;
  }
  /**
   * Links a freshly dispatched review task to the task it checks, so that task's conclusion
   * becomes gated on the review's verdict. Any verdict an earlier review left is dropped.
   *
   * Only the write: every check that can refuse the dispatch ran in
   * {@link checkVerdictReview}, before the create touched the disk.
   *
   * Called from inside the create's own serialization, so it writes through the gate directly
   * rather than through the serialized public entry point.
   */
  async linkVerdictReview(reviewOf, reviewTaskId, reportKey2) {
    await startVerdictReview(this.verdictStore(), {
      sessionId: reviewOf.sessionId,
      reviewTaskId,
      reportKey: reportKey2
    });
  }
  /** The report this review checks: the one it names, the one last delivered, or the last round. */
  async reviewReportKey(reviewOf) {
    if (reviewOf.reportKey) return reviewOf.reportKey;
    const assignment = await this.host.options.tasks.get(reviewOf.sessionId);
    if (assignment?.lastReportedKey) return assignment.lastReportedKey;
    const turn = await this.host.options.facts.lastTurn(reviewOf.sessionId);
    return turn ? `${reviewOf.sessionId}:${turn.turnId}:${turn.state}` : void 0;
  }
};
var ReportVerdictWiring = class {
  constructor(host) {
    this.host = host;
  }
  host;
  /** The assignment service owns every verdict write; bound once it exists. */
  port;
  /**
   * The assignment service is built after the report service, so the verdict writes it owns are
   * bound here rather than passed to the constructor. Until then no review round is turned into
   * a verdict, which is also what a runtime with the gate off does.
   */
  bind(port) {
    this.port = port;
  }
  gateOn() {
    return this.switchOn() && this.port !== void 0;
  }
  /** Whether config.yaml turns the async review gate on, whatever else is wired up. */
  switchOn() {
    return this.host.options.verdictGate?.() === true;
  }
  /**
   * A review task's round ended: its output becomes the verdict of the task it checks, or,
   * when the round failed or was stopped, the gate of that task is released so nobody is
   * left waiting behind a gate nothing will open.
   *
   * A round the user started in the review task is neither: someone talking to a review is
   * not the review reporting, and reading their words as a verdict would put a conclusion
   * in the user's mouth.
   *
   * The verdict path is a bypass beside the report path, never a stage of it: a verdict write
   * that throws must not take this round's report, the batch reshuffle or the verdict retries
   * down with it. Those all have their own recovery, and losing them to a failure on this side
   * is worse than a verdict that is stored one backstop tick later.
   */
  async reviewVerdict(event) {
    if (!this.gateOn()) return;
    await this.guard("reading a finished review round", () => this.readReviewVerdict(event));
  }
  async readReviewVerdict(event) {
    const { sessionId, turnId } = event.payload;
    if (!turnId) return;
    const assignment = await this.host.options.tasks.get(sessionId);
    const reviewOf = assignment?.reviewOf;
    if (!reviewOf || assignment?.completion?.state === "cancelled") return;
    if (await this.host.userTurn({ sessionId, turnId })) return;
    if (event.type !== "session.finish") {
      await this.releaseVerdictGate(reviewOf.sessionId, sessionId, event.type);
      return;
    }
    this.host.offChainInOrder(
      `verdict:${sessionId}`,
      async () => {
        const messages = await this.host.options.facts.messages(sessionId, turnId);
        return reviewedReply(
          this.host.options.writeReview?.verdict,
          this.host.lastReply(messages),
          sessionId
        );
      },
      (text) => {
        this.host.track(
          () => this.guard(
            "recording a review verdict",
            () => this.recordVerdict(sessionId, reviewOf.sessionId, turnId, text)
          )
        );
      }
    );
  }
  /** Records a reviewed verdict, unless the review task moved on while its reply was reviewed. */
  async recordVerdict(sessionId, checked, turnId, text) {
    if (!this.gateOn()) return;
    const assignment = await this.host.options.tasks.get(sessionId);
    if (assignment?.reviewOf?.sessionId !== checked || assignment.completion?.state === "cancelled") return;
    const latest = await this.host.options.facts.latestTurn?.(sessionId);
    if (latest && latest.turnId !== turnId) return;
    await this.port?.record({ reviewTaskId: sessionId, text, at: this.host.options.nowMs() });
  }
  /**
   * Every dispatched review that will not hold a task's conclusion any longer has its gate
   * released, with the reason the user reads.
   *
   * A review that will not report — its task failed, was stopped or closed, its Session is
   * gone, or it ran past the deadline without reporting — releases the gate so no task waits
   * for good. A review that did report keeps its gate until a coordinator turn has read the
   * verdict, bounded by its own horizon below.
   *
   * One task whose cause or release throws must not stop the sweep for the others: the next
   * tick would try them again anyway, and a task that could be released now is better
   * released now.
   */
  async sweep() {
    if (!this.port) return;
    const switchedOff = !this.switchOn();
    const now = this.host.options.nowMs();
    for (const { sessionId, assignment } of await this.host.options.tasks.list({
      archived: false
    })) {
      const reviewTask = assignment.reviewTask;
      if (!reviewTask || assignment.completion) continue;
      const cause = switchedOff ? "switched-off" : await this.guard(
        "reading why a review gave up",
        () => this.reviewGaveUpCause(assignment, reviewTask, now)
      );
      if (!cause) continue;
      await this.guard(
        "releasing a verdict gate",
        () => this.releaseVerdictGate(sessionId, reviewTask.sessionId, cause)
      );
    }
  }
  /** Why this review will not hold the task's conclusion any longer, or undefined while it might. */
  async reviewGaveUpCause(assignment, reviewTask, now) {
    const verdict = assignment.verdict;
    if (verdict) {
      const claim = assignment.verdictClaim;
      if (claim && claim.revision === verdict.revision) return void 0;
      return now - verdict.at >= this.host.reviewTimeoutMs ? "unread" : void 0;
    }
    const lost = await this.reviewWillNotReport(reviewTask.sessionId);
    if (lost) return lost;
    return now - reviewTask.at >= this.host.reviewTimeoutMs ? "timeout" : void 0;
  }
  /** Why this review will not report at all, or undefined while it still might. */
  async reviewWillNotReport(reviewTaskId) {
    const review = await this.host.options.sessions.get(reviewTaskId);
    if (!review || review.archived) return "missing";
    const completion = (await this.host.options.tasks.get(reviewTaskId))?.completion;
    if (completion?.state === "cancelled") return "closed";
    const last = await this.host.options.facts.lastTurn(reviewTaskId);
    if (completion && !last) return "closed";
    if (!last || last.state === "completed") return void 0;
    if (await this.host.userTurn({ sessionId: reviewTaskId, turnId: last.turnId }))
      return void 0;
    return last.state === "stopped" ? "session.abort" : "session.error";
  }
  /** The verdict path never fails the report path beside it; what broke is logged and nothing else. */
  async guard(what, run) {
    try {
      return await run();
    } catch (error) {
      this.host.options.logger.warn(
        { error: error instanceof Error ? error.message : String(error) },
        `The verdict path failed while ${what}; the report path is untouched`
      );
      return void 0;
    }
  }
  /** Releases one gate with a reason whose first line is written for the user. */
  async releaseVerdictGate(sessionId, reviewTaskId, cause) {
    const stopped = cause === "session.abort";
    await this.port?.abandon({
      sessionId,
      reviewTaskId,
      reason: giveUpReason(this.gaveUpHeadline(cause), stopped),
      at: this.host.options.nowMs(),
      ...stopped ? { stopped: true } : {}
    });
  }
  gaveUpHeadline(cause) {
    switch (cause) {
      case "session.error":
        return VERDICT_REVIEW_GAVE_UP.failed;
      case "session.abort":
        return VERDICT_REVIEW_GAVE_UP.stopped;
      case "timeout":
        return verdictReviewTimedOut(Math.round(this.host.reviewTimeoutMs / 6e4));
      case "unread":
        return verdictUnreadTimedOut(Math.round(this.host.reviewTimeoutMs / 6e4));
      case "switched-off":
        return VERDICT_REVIEW_GAVE_UP.switchedOff;
      case "missing":
        return VERDICT_REVIEW_GAVE_UP.missing;
      case "closed":
        return VERDICT_REVIEW_GAVE_UP.closed;
    }
  }
};

// packages/local-runtime-v2/src/service/assignment/orchestration/assignment.service.ts
var AssignmentService = class {
  constructor(options, mark = () => {
  }, activity, reports) {
    this.options = options;
    this.mark = mark;
    this.activity = activity;
    this.reports = reports;
    this.queue = new AssignmentQueue(options, {
      require: (id) => this.require(id),
      origin: (caller) => this.origin(caller, "create"),
      mark: (id) => this.mark(id),
      reportFailed: (signal) => this.reports?.ended(signal, "failed")
    });
    this.verdictWiring = new AssignmentVerdictWiring({
      options: this.options,
      serialize: (run) => this.serialize(run),
      require: (id) => this.require(id),
      requireSummaryAssignment: (task, caller) => this.requireSummaryAssignment(task, caller),
      mark: (id) => this.mark(id),
      verdictRecorded: (id, verdict) => this.reports?.verdictRecorded(id, verdict)
    });
  }
  options;
  mark;
  activity;
  reports;
  creates = /* @__PURE__ */ new Map();
  operation = Promise.resolve();
  /** Only used inside `serialize()`; see {@link AssignmentQueue}. */
  queue;
  async serialize(run) {
    const previous = this.operation;
    let release;
    this.operation = new Promise((resolve3) => {
      release = resolve3;
    });
    await previous;
    try {
      return await run();
    } finally {
      release();
    }
  }
  /** Every verdict write and every conclusion write; see verdict/verdict-wiring.ts. */
  verdictWiring;
  /** @see AssignmentVerdictWiring.startVerdictReview */
  startVerdictReview(input) {
    return this.verdictWiring.startVerdictReview(input);
  }
  /** @see AssignmentVerdictWiring.recordVerdict */
  recordVerdict(input) {
    return this.verdictWiring.recordVerdict(input);
  }
  /** @see AssignmentVerdictWiring.recordReviewerVerdict */
  recordReviewerVerdict(input) {
    return this.verdictWiring.recordReviewerVerdict(input);
  }
  /** @see AssignmentVerdictWiring.abandonVerdictReview */
  abandonVerdictReview(input) {
    return this.verdictWiring.abandonVerdictReview(input);
  }
  /** @see AssignmentVerdictWiring.claimVerdict */
  claimVerdict(input) {
    return this.verdictWiring.claimVerdict(input);
  }
  /** Explicit user-facing conclusions; reading a report or sending rework never calls this. */
  async summarize(input) {
    const caller = await this.require(input.callerSessionId);
    if (caller.agentName !== BUNNY_AGENT_NAME) throw new Error("Only Bunny can summarize tasks");
    if (!input.items.length) throw new Error("At least one task conclusion is required");
    const ports = {
      requireTask: (sessionId) => this.require(sessionId),
      requireAssignment: (task) => this.requireSummaryAssignment(task, caller),
      conclusionBlock: (assignment) => this.verdictWiring.conclusionBlock(assignment),
      stoppedReviewBlock: (assignment, userAskedRecheck) => this.verdictWiring.stoppedReviewBlock(assignment, userAskedRecheck),
      facts: this.options.facts
    };
    const ids = /* @__PURE__ */ new Set();
    const prepared = [];
    for (const item of input.items) {
      assertAcceptableConclusion(item, ids);
      ids.add(item.sessionId);
      prepared.push(await prepareConclusion(ports, item));
    }
    const running = prepared.filter((entry) => entry.backgroundRunning).map((entry) => entry.result.sessionId);
    if (running.length > 0)
      throw coded(
        `These tasks still have background work running: ${running.join(", ")}. Wait for it to finish, then conclude them.`,
        "ASSIGNMENT_BACKGROUND_RUNNING"
      );
    await withholdRefusedConclusions(this.options.writeReview?.summary, prepared);
    await this.verdictWiring.recordConclusions(
      prepared.map((entry) => entry.result),
      new Set(prepared.filter((entry) => entry.gated).map((entry) => entry.result.sessionId)),
      caller.sessionId
    );
    return { items: prepared.map((entry) => entry.summaryItem) };
  }
  async requireSummaryAssignment(task, caller) {
    const assignment = await this.options.tasks.get(task.sessionId);
    if (!isAssignedByBunny(assignment) || assignment.assignerSessionId !== caller.sessionId && (!assignment.assignerWasRoot || caller.sessionId !== await this.options.agents.currentRoot(BUNNY_AGENT_NAME)))
      throw new Error("Only the assigner or its current root can summarize this task");
    return assignment;
  }
  async setCompletion(request) {
    const input = await withWritableReason(this.options.writeReview, request);
    return this.serialize(async () => {
      const target = await this.require(input.sessionId);
      const assignment = await this.closable(target.sessionId, input);
      if (input.state === "cancelled" && !assignment.pendingStart)
        await this.stopForCancel(target.sessionId, `assignment_cancel_by_${input.by}`);
      const closed = await this.options.tasks.close(target.sessionId, {
        state: input.state,
        by: input.by,
        at: this.options.nowMs(),
        reason: closureReason(input),
        ...input.summary !== void 0 ? { summary: input.summary } : {},
        // A task closed as done keeps what it delivered; a cancelled one is not a result.
        ...input.state === "completed" ? await deliveredArtifacts(this.options.assets, target.sessionId) : {}
      });
      const updated = closed && await this.options.sessions.get(target.sessionId);
      if (!closed || !updated) throw new Error("Assignment target was deleted");
      this.queue.closed(target.sessionId);
      this.mark(target.sessionId);
      await this.queue.startPending();
      return this.status(updated, closed);
    });
  }
  /** Closes a task whose round went quiet with work still hanging (`reason: 'stalled'`), freeing its slot. */
  closeHung(input) {
    return this.serialize(async () => {
      const assignment = await this.options.tasks.get(input.sessionId);
      if (!assignment || assignment.completion) return;
      try {
        await this.stopRound(input.sessionId, "assignment_stalled");
      } catch {
      }
      const closed = await this.options.tasks.close(input.sessionId, {
        state: "completed",
        by: "assigner",
        at: this.options.nowMs(),
        reason: "stalled",
        summary: input.detail,
        ...await deliveredArtifacts(this.options.assets, input.sessionId)
      });
      if (!closed) return;
      this.queue.closed(input.sessionId);
      this.mark(input.sessionId);
      await this.queue.startPending();
    });
  }
  async closable(sessionId, input) {
    const assignment = await this.options.tasks.get(sessionId);
    if (!assignment) throw new Error("Session has no assignment");
    if (input.by === "assigner" && input.callerSessionId !== assignment.assignerSessionId && input.callerSessionId !== await this.options.agents.currentRoot(assignment.assignerAgentName))
      throw new Error("Only the assigner or its current root can close this assignment");
    return assignment;
  }
  /** Stops a task's round as a user stop does; `initiator` only tells telemetry who asked. */
  stopRound(sessionId, initiator) {
    const { ingress } = this.options.conversation;
    return ingress.interruptTurn({ sessionId, reason: "user_stop", initiator });
  }
  /** Drops waiting messages and stops the running turn before a cancellation closes the task. */
  async stopForCancel(sessionId, initiator, pending = {
    message: ASSIGNMENT_ERROR.cancelPending,
    code: "ASSIGNMENT_CANCEL_PENDING"
  }) {
    await this.dropQueued(sessionId);
    const stopped = await this.stopRound(sessionId, initiator);
    if (stopped.status === "abort-timeout") throw coded(pending.message, pending.code);
    await this.dropQueued(sessionId);
  }
  /**
   * The task a new one takes over (R5.4): one of Bunny's tasks that is still
   * open. Checked before anything is stopped or created.
   */
  async takeoverOriginal(sessionId) {
    if (sessionId === void 0) return void 0;
    const session = await this.options.sessions.get(sessionId);
    const assignment = session && !session.archived ? await this.options.tasks.get(sessionId) : void 0;
    if (!isAssignedByBunny(assignment))
      throw coded(ASSIGNMENT_ERROR.takeoverNotOwned, "ASSIGNMENT_TAKEOVER_NOT_OWNED");
    if (assignment.completion)
      throw coded(takeoverClosed(assignment.completion.state), "ASSIGNMENT_TAKEOVER_CLOSED");
    return { sessionId, assignment };
  }
  /** A successor stays in its original's space unless Bunny names another. */
  successorSpace(named, original) {
    if (named !== void 0 || !original) return named;
    return this.options.worklines.sessionSpace(original.sessionId);
  }
  /**
   * Stops the original so the two tasks never run at once; a queued one never
   * ran. When it cannot stop yet, nothing is created and the claimed location
   * is given back.
   */
  async stopTakenOver(original, claim) {
    if (!original) return;
    try {
      if (!original.assignment.pendingStart)
        await this.stopForCancel(original.sessionId, "assignment_takeover", {
          message: ASSIGNMENT_ERROR.takeoverPending,
          code: "ASSIGNMENT_TAKEOVER_PENDING"
        });
    } catch (error) {
      await releaseExecutionLocation(claim, this.options.logger);
      throw error;
    }
    this.queue.closed(original.sessionId);
  }
  async closeTakenOver(original, successorSessionId) {
    if (!original) return;
    const closed = await this.options.tasks.close(original.sessionId, {
      state: "taken_over",
      by: "assigner",
      at: this.options.nowMs(),
      reason: "taken_over",
      successorSessionId
    });
    if (!closed) throw new Error(`Assignment target was deleted: ${original.sessionId}`);
    this.mark(original.sessionId);
  }
  /** Stops a task's running round, or the background work alone keeping it running (R5.6). */
  stop(input) {
    return this.serialize(async () => {
      await this.requireAssigner(input.callerSessionId);
      const target = await this.require(input.sessionId);
      const assignment = await this.options.tasks.get(target.sessionId);
      if (!isAssignedByBunny(assignment))
        throw coded(ASSIGNMENT_ERROR.stopNotOwned, "ASSIGNMENT_NOT_OWNED");
      if (assignment.completion) throw coded(ASSIGNMENT_ERROR.stopClosed, "ASSIGNMENT_CLOSED");
      if (assignment.pendingStart) throw coded(ASSIGNMENT_ERROR.stopQueued, "ASSIGNMENT_QUEUED");
      const held = await heldByBackground(this.options.facts, target);
      const { status } = await this.stopRound(target.sessionId, "assignment_stop");
      const ran = status !== "not-running" && status !== "turn-mismatch";
      if (!ran && !held) throw coded(ASSIGNMENT_ERROR.stopNotRunning, "ASSIGNMENT_NOT_RUNNING");
      if (!ran) await stopHeldRound(this.options, target.sessionId, this.reports);
      this.mark(target.sessionId);
      return this.status(await this.options.sessions.get(target.sessionId) ?? target);
    });
  }
  async dropQueued(sessionId) {
    const ingress = this.options.conversation.ingress;
    for (const item of await ingress.listQueued(sessionId))
      if (item.status === "queued") await ingress.cancelQueued(sessionId, item.itemId);
  }
  /**
   * The only automatic way back to open work: a real turn started in the task,
   * by the assigner, a queued message or the user typing in it. The task runs
   * again and shows so; a review in progress is superseded by the new round.
   * A closure recorded after this turn started is a later decision and is
   * kept, and a cancelled task stays closed.
   */
  started(sessionId, startedAt = this.options.nowMs(), turnId) {
    return this.serialize(async () => {
      this.queue.turnStarted(sessionId);
      const target = await this.options.sessions.get(sessionId);
      if (!target || target.archived) return;
      if (await this.options.tasks.reopen(sessionId, startedAt, turnId)) this.mark(sessionId);
    });
  }
  /**
   * The terminal event reaches subscribers before the Turn's end is committed,
   * so a state read for it can still see the admitted Turn; read again once
   * the Turn has settled. A coordinator that just settled takes its held reports.
   */
  turnSettled(sessionId) {
    this.mark(sessionId);
    this.reports?.settled(sessionId);
  }
  release(sessionId) {
    return this.serialize(async () => {
      if (!await this.options.sessions.get(sessionId) || !await this.options.tasks.get(sessionId))
        return;
      this.queue.ended(sessionId);
      await this.queue.startPending();
    });
  }
  /**
   * The task now waits for the user's approval or answer and gives up its
   * slot. Its turn resumes after the reply without passing admission again.
   */
  waiting(sessionId) {
    return this.serialize(async () => {
      if (!await this.options.tasks.get(sessionId)) return;
      await this.queue.startPending();
    });
  }
  ready() {
    return this.serialize(() => this.queue.startPending());
  }
  async close() {
    await this.operation;
  }
  /**
   * A create from `assignment_create`. The tool names no model: the task runs on the
   * assigner's task model rule (Bunny's saved task model). A model a stale caller still
   * sends is dropped here, never forwarded.
   */
  createFromTool(input) {
    const rest = { ...input };
    delete rest.model;
    return this.create(rest);
  }
  /** The project an assignment tool dispatches into, by its own name and arguments. */
  async resolveAssignmentProject(callerSessionId, toolName, args) {
    if (toolName === "assignment_create") {
      const project = Reflect.get(args, "project");
      if (project !== void 0 && typeof project !== "string") throw new Error("Invalid project");
      return (await this.executionProject(project))?.projectDir ?? "default";
    }
    return toolName === "assignment_send" ? this.sendProject(callerSessionId, args) : void 0;
  }
  async sendProject(callerSessionId, args) {
    const id = Reflect.get(args, "session_id");
    if (id === "me" || id === callerSessionId) return void 0;
    if (typeof id !== "string") throw new Error("session_id is required");
    const target = await this.require(id);
    if (target.isDefaultWorkspace) return "default";
    if (target.projectWorkspaceDir) return target.projectWorkspaceDir;
    const dir = target.runLocation?.parentRepoDir ?? target.workspaceDir;
    return (await containingProject(await this.candidateProjectDirs(), dir))?.projectDir ?? dir;
  }
  async prepareSend(input) {
    const target = await this.require(input.sessionId);
    await this.requireAssigner(input.callerSessionId);
    if (!isAssignedByBunny(await this.options.tasks.get(target.sessionId)))
      throw new Error("Bunny can only send to its own assignments");
    if (input.reason !== void 0 && !ASSIGNMENT_SEND_REASONS.includes(input.reason))
      throw new Error("reason must be one of rework, supplement, decision");
    if (input.computerUse) {
      await checkComputerUseGrant(
        this.options.computerUseGrants,
        input.computerUse,
        target.title ?? "",
        target.agentName
      );
      await saveComputerUseGrant(this.options.computerUseGrants, target.sessionId);
    }
    const { assignment, origin, previous } = await this.assign(
      input.callerSessionId,
      input.sessionId,
      {
        reportBack: true,
        reason: input.reason,
        ...input.callerTurnId ? { callerTurnId: input.callerTurnId } : {},
        ...input.originChannel ? { originChannel: input.originChannel } : {}
      }
    );
    return {
      origin,
      reportBack: true,
      title: target.title ?? "",
      projectName: target.isDefaultWorkspace ? "default" : path4.basename(projectDirectoryOf(target)),
      /** Undo this send's assignment when its message was never admitted. */
      rollback: () => this.restoreAssignment(input.sessionId, previous, assignment)
    };
  }
  /**
   * The assignment is written before delivery so a fast start and finish
   * already report to the new assigner. When delivery is then rejected, the
   * previous assignment comes back (with any report it was still owed),
   * unless something newer replaced this one in between. A closure recorded
   * meanwhile is kept.
   */
  restoreAssignment(sessionId, previous, applied) {
    return this.serialize(async () => {
      if (await this.options.tasks.restore(sessionId, applied, previous)) this.mark(sessionId);
    });
  }
  async create(input) {
    await this.requireAssigner(input.callerSessionId);
    const replayed = await this.replay(input);
    if (replayed) return replayed;
    await assertCreateInputWritable(this.options.writeReview, input);
    const key = input.requestId && JSON.stringify([input.callerSessionId, input.requestId]);
    const current = key ? this.creates.get(key) : void 0;
    if (current) return { ...await current, reused: true };
    const operation = this.queuedCreate(input);
    if (key) this.creates.set(key, operation);
    try {
      return await operation;
    } finally {
      if (key) this.creates.delete(key);
    }
  }
  /** The checked task's reply is reviewed outside the write queue, as the create's fields are. */
  async queuedCreate(input) {
    const { reviewOf } = input;
    const target = reviewOf && await readReviewTarget(this.options, { ...input, reviewOf });
    return this.serialize(() => this.createSession(input, target));
  }
  async projects() {
    const projects = [];
    let cursor;
    do {
      const page = await this.options.projects.listPage({
        includeHiddenProjects: true,
        // A project the user registered before opening any conversation in it is still theirs.
        includeEmptyProjects: true,
        limit: 200,
        ...cursor ? { cursor } : {}
      });
      projects.push(
        ...page.projects.filter((item) => item.projectKind === "workspace" && item.workspaceDir)
      );
      cursor = page.hasMore ? page.nextCursor : void 0;
      if (page.hasMore && !cursor)
        throw new Error("Project pagination is missing its continuation cursor");
    } while (cursor);
    return projects;
  }
  /**
   * Registered workspace projects plus the projects linked to spaces. A space's
   * linked project is a project the user chose, even before any session opened it.
   */
  async candidateProjectDirs() {
    const registered = (await this.projects()).flatMap(
      (item) => item.workspaceDir ? [normalizeProjectDir(item.workspaceDir)] : []
    );
    const linked = (await this.options.worklines.list()).flatMap((item) => item.projects ?? []).filter((dir) => path4.isAbsolute(dir)).map((dir) => normalizeProjectDir(dir));
    return [.../* @__PURE__ */ new Set([...registered, ...linked])];
  }
  async project(project) {
    const dirs = await this.candidateProjectDirs();
    const target = path4.isAbsolute(project) ? await containingProject(dirs, project) : projectByName(dirs, project);
    if (!target) {
      throw Object.assign(
        new Error(
          path4.isAbsolute(project) ? ASSIGNMENT_ERROR.projectPathNotFound : ASSIGNMENT_ERROR.projectNotMatched
        ),
        {
          code: "ASSIGNMENT_PROJECT_NOT_FOUND",
          candidates: dirs.map((dir) => ({ name: path4.basename(dir), path: dir }))
        }
      );
    }
    return target;
  }
  /** A follow-up round for one of Bunny's tasks, written before its message is delivered. */
  async assign(callerSessionId, targetId, send) {
    return this.serialize(async () => {
      const caller = await this.requireAssigner(callerSessionId);
      await this.require(targetId);
      const current = await this.options.tasks.get(targetId);
      refuseSend(current);
      const assignment = {
        ...this.makeAssignment(caller, { via: "send", reportBack: send.reportBack }),
        ...current?.goal ? { goal: current.goal } : {},
        ...current?.doneWhen ? { doneWhen: current.doneWhen } : {},
        ...current?.userWords ? { userWords: current.userWords } : {},
        ...followUpOrigin(send.originChannel, current),
        // What a task reviews is part of what it is: a follow-up round keeps it.
        ...current?.reviewOf ? { reviewOf: { ...current.reviewOf } } : {},
        ...current?.completion ? { completion: current.completion } : {},
        ...current?.requestId ? {
          requestId: current.requestId,
          requestAssignerSessionId: current.requestAssignerSessionId
        } : {}
      };
      if (!await this.options.tasks.reassign(targetId, assignment, {
        ...send.reason ? { reason: send.reason } : {},
        ...send.callerTurnId ? { dispatchTurnId: send.callerTurnId } : {}
      }))
        throw new Error("Assignment target was deleted");
      this.mark(targetId);
      return { assignment, origin: await this.origin(caller, "send"), previous: current };
    });
  }
  /**
   * Open tasks come first, newest assigned first, then closed tasks by the same order, so a
   * bounded list never drops an open task for a newer closed one.
   */
  async list(agentName, limit = 50) {
    assertTaskLimit(limit);
    const assigned = sortTasksByDispatchOrder(
      await this.options.tasks.list({ archived: false, assignerAgentName: agentName })
    ).slice(0, limit);
    const statuses = await Promise.all(
      assigned.map(async ({ sessionId, assignment }) => {
        const session = await this.options.sessions.get(sessionId);
        return session && !session.archived ? this.status(session, assignment) : void 0;
      })
    );
    return statuses.filter((status) => status !== void 0);
  }
  page(agentName, input) {
    return listAssignmentPage(
      this.options,
      agentName,
      input,
      (session, assignment) => this.status(session, assignment)
    );
  }
  /**
   * Review counts for `turnId`: total tasks reviewed (live `assignment.review` plus
   * `review.finished` history cleared by `closeReviewed`), and still-open reviews that
   * `finishReview` would close if this Turn finished now.
   */
  async reviewRoundCounts(sessionId, turnId) {
    const reviewed = /* @__PURE__ */ new Set();
    let openReviewCount = 0;
    for (const task of await this.options.tasks.list({ reviewSessionId: sessionId })) {
      if (task.assignment.review?.turnId !== turnId) continue;
      reviewed.add(task.sessionId);
      if (task.assignment.completion) continue;
      if (await this.closesOnTurnEnd(task.sessionId)) openReviewCount += 1;
    }
    for (const id of await this.options.tasks.reviewedTaskIds(turnId)) reviewed.add(id);
    return { reviewedTaskCount: reviewed.size, openReviewCount };
  }
  /**
   * Whether `finishReview` would close this task's review when its reviewer's Turn ends.
   * It declines a task whose own round no longer reads as completed, and a Session that is
   * gone from the main database closes nothing.
   */
  async closesOnTurnEnd(taskSessionId) {
    const session = await this.options.sessions.get(taskSessionId);
    if (!session) return false;
    return (await this.options.facts.status(session)).state === "completed";
  }
  async reviewedTaskCount(sessionId, turnId) {
    return (await this.reviewRoundCounts(sessionId, turnId)).reviewedTaskCount;
  }
  /** Tasks linked by the authoritative assignment graph, including parentless Sessions. */
  async assignerSessionOf(sessionId) {
    return assignerSessionOf(this.options.tasks, sessionId);
  }
  /** @see listDispatchedTasks — the read itself lives beside the other pure graph reads. */
  async listDispatched(assignerSessionIds, limit = 200) {
    return listDispatchedTasks(this.options, assignerSessionIds, limit);
  }
  /** Pass `assignment` when the caller already read it from the task graph. */
  async status(session, known) {
    const assignment = known === void 0 ? await this.options.tasks.get(session.sessionId) : known ?? void 0;
    const status = await this.options.facts.status(session);
    return {
      ...status,
      session,
      ...assignment ? { assignment } : {},
      worklineId: this.options.worklines.sessionSpace(session.sessionId),
      artifactCount: await deliverableCount(this.options.assets, session.sessionId, assignment),
      projectName: executionLocationLabel(session),
      ...assignment?.pendingStart ? { state: "queued" } : {},
      ...reviewFailed(status.state, assignment),
      ...this.reportPending(session.sessionId, status.state, assignment),
      ...this.reviewing(session.sessionId, status.state, assignment),
      ...verdictStatus(assignment),
      ...!assignment?.pendingStart && status.state === "running" ? {
        activity: await this.activity?.current(session.sessionId),
        // A question waiting for the user is never a stall.
        ...status.pendingQuestionCount ? {} : stalled(this.activity?.stallReason(session.sessionId))
      } : {}
    };
  }
  /** The round is over but its report has not reached the assigner yet. */
  reportPending(sessionId, state, assignment) {
    const failedBunnyRound = state === "failed" && isAssignedByBunny(assignment) && !assignment.pendingStart;
    if (assignment?.completion || state !== "completed" && !failedBunnyRound) return {};
    return this.reports?.awaiting(sessionId) ? { reportPending: true } : {};
  }
  /**
   * Bunny is still checking the round that finished or failed (the status
   * table's 核对中): its report is on the way, a review of the finished round is
   * open, or Bunny's Turn handles the failed round's error. Never once the task
   * is closed, queued, or its review gave up.
   */
  reviewing(sessionId, state, assignment) {
    if (!endedOpenRound(state, assignment)) return {};
    if (state === "completed" && (assignment.review || assignment.reviewError))
      return assignment.review ? { reviewing: true } : {};
    return this.reports?.reviewing(sessionId) ? { reviewing: true } : {};
  }
  /**
   * The gate link this dispatch would install, with every check that can refuse it already
   * run, or nothing when the gate is off or this is not a review dispatch.
   *
   * Called before the create touches the disk: a refusal after `stopTakenOver` would leave the
   * task a `takes_over` dispatch named stopped and closed, with nothing to show for it.
   */
  async verdictLinkOf(input, caller, gateOn) {
    if (!input.reviewOf || !gateOn) return void 0;
    return {
      reviewOf: input.reviewOf,
      reportKey: await this.verdictWiring.checkVerdictReview(caller, input.reviewOf)
    };
  }
  async createSession(input, target) {
    const caller = await this.requireAssigner(input.callerSessionId);
    if (input.computerUse)
      await checkComputerUseGrant(
        this.options.computerUseGrants,
        input.computerUse,
        input.title,
        await this.options.agents.taskAgent(input.agent)
      );
    await requireReadableAttachments(
      input.attachments,
      input.callerTurnId,
      (turnId) => this.options.facts.messages(input.callerSessionId, turnId)
    );
    const existing = await this.replay(input);
    if (existing) return existing;
    const original = await this.takeoverOriginal(input.takesOver);
    const sessionId = `mvs_${randomUUID2().replaceAll("-", "")}`;
    const spaceId = await this.routeSpace(this.successorSpace(input.space, original));
    const model = await checkedAssignmentModel(this.options, input, caller);
    const verdictGate = this.verdictWiring.verdictGateOn();
    const verdictLink = await this.verdictLinkOf(input, caller, verdictGate);
    const attachments = await taskAttachmentPaths(
      input.attachments,
      input.callerTurnId,
      (turnId) => this.options.facts.messages(input.callerSessionId, turnId)
    );
    const location = await this.executionLocation(input, spaceId, sessionId);
    await this.stopTakenOver(original, location.claim);
    const queued = await this.queue.isFull();
    const instruction = taskInstruction(input, target, verdictGate);
    const assignment = this.createdAssignment(caller, input, queued, {
      attachments,
      instruction,
      takenOver: original?.assignment
    });
    const created = await this.recordSession(input, sessionId, location, model);
    let session = created;
    let locationHint;
    try {
      ({ session, hint: locationHint } = await this.enterSubPath(created, location.subPath));
      if (input.computerUse)
        await saveComputerUseGrant(this.options.computerUseGrants, session.sessionId);
      const queuePosition = queued ? await this.queue.position() : void 0;
      const link2 = spaceLinkOf(input, spaceId, Boolean(location.project), queuePosition);
      await this.options.tasks.openInSpace(session.sessionId, assignment, spaceId, link2);
      if (verdictLink)
        await this.verdictWiring.linkVerdictReview(
          verdictLink.reviewOf,
          session.sessionId,
          verdictLink.reportKey
        );
      await this.closeTakenOver(original, session.sessionId);
      if (!queued) await this.queue.submit(session, instruction, caller, attachments);
    } catch (error) {
      try {
        await this.options.conversation.lifecycle.deleteSession(session.sessionId);
      } finally {
        await releaseExecutionLocation(location.claim, this.options.logger);
      }
      throw error;
    }
    this.mark(session.sessionId);
    return acceptedWith(await this.accepted(session, assignment, false), locationHint, attachments);
  }
  createdAssignment(caller, input, queued, start) {
    const { attachments, instruction, takenOver } = start;
    return {
      ...this.makeAssignment(caller, {
        via: "create",
        reportBack: input.reportBack !== false,
        requestId: input.requestId
      }),
      goal: input.content,
      doneWhen: input.doneWhen,
      userWords: input.userWords,
      // A takeover is dispatched from the original's report Turn, which has no chat of its
      // own: like a desktop send, it keeps the chat the work answers in.
      ...followUpOrigin(input.originChannel, takenOver),
      ...input.reviewOf ? { reviewOf: { ...input.reviewOf } } : {},
      ...queued ? {
        pendingStart: {
          content: instruction,
          queuedAt: this.options.nowMs(),
          ...attachments.length ? { attachments: [...attachments] } : {}
        }
      } : {}
    };
  }
  /** Creates the task conversation; a failed create gives back what this call put on disk. */
  async recordSession(input, sessionId, location, model) {
    const { project, workspaceDir, runLocation } = location;
    try {
      return await this.options.records.createSession({
        sessionId,
        agentName: await this.options.agents.taskAgent(input.agent),
        workspaceDir,
        // The space directory is allocated here, not by the caller: keep its identity.
        isDefaultWorkspace: !project,
        preserveDefaultWorkspaceIdentity: true,
        // The task may run in a directory inside the Project: record the Project itself so
        // that directory is never registered as a Project of its own.
        ...project ? { projectWorkspaceDir: project.projectDir } : {},
        ...runLocation ? { runLocation, appMode: "coding" } : {},
        title: input.title,
        sessionKind: "conversation",
        parentSessionId: null,
        // The task graph owns the assigner link; a Session-only reader (the TUI's
        // delegation view) has no other way back to the coordinator that owns this
        // task, so the dispatch records it on the Session record too.
        purpose: createBunnyAssignmentPurpose(input.callerSessionId),
        visibility: project ? "visible" : "hidden",
        ...model ? { model } : {}
      });
    } catch (error) {
      await releaseExecutionLocation(location.claim, this.options.logger);
      throw error;
    }
  }
  /**
   * Every task names its space (id or exact name), which must exist; a successor that names none
   * keeps its original's. The space the user has open never decides it (R3.6).
   */
  async routeSpace(named) {
    const spaces = await this.options.worklines.list();
    const wanted = named?.trim();
    if (!wanted)
      throw Object.assign(new Error(assignmentSpaceRequired(spaces)), {
        code: "ASSIGNMENT_SPACE_REQUIRED"
      });
    const match = spaces.find((item) => item.id === wanted) ?? spaces.find((item) => item.name === wanted);
    if (!match)
      throw Object.assign(new Error(assignmentSpaceNotFound(wanted, spaces)), {
        code: "ASSIGNMENT_INVALID_SPACE"
      });
    return match.id;
  }
  /**
   * Where a new task runs. A task that names a project works in the project and leaves
   * `artifacts/<sid8>-<slug>.link.json` pointing at it; a task that names none works in the
   * directory this Runtime was started in, and only a Runtime without a working directory of
   * its own falls back to `artifacts/<sid8>-<slug>/` of its space. The claim lists what this
   * call created, for a failed create to give back.
   */
  async executionLocation(input, spaceId, sessionId) {
    const project = await this.executionProject(input.project);
    if (!project && input.worktree === true) throw new Error("A worktree requires a Git project");
    const taskEntry = path4.join(
      this.options.worklines.directory(spaceId),
      SPACE_ARTIFACTS_DIR,
      assignmentEntryName(sessionId, input.title)
    );
    if (!project) {
      const claim = { createdDirs: await claimDirectory(taskEntry) };
      return {
        project,
        workspaceDir: taskEntry,
        runLocation: void 0,
        subPath: void 0,
        claim
      };
    }
    const start = await projectStart(
      project.directory,
      input.worktree === true,
      this.options.nowMs()
    );
    const link2 = await claimFile(
      `${taskEntry}.link.json`,
      assignmentLink({
        sessionId,
        title: input.title,
        path: project.directory,
        runLocation: start.runLocation?.mode ?? "current",
        createdAtMs: this.options.nowMs()
      })
    );
    return { project, ...start, claim: mergeClaims(start.claim, link2) };
  }
  executionProject(reference) {
    const normalized = reference?.trim();
    if (normalized === "default") return Promise.resolve(void 0);
    return normalized === void 0 ? this.defaultProject() : this.project(normalized);
  }
  defaultProject() {
    return defaultProjectOf(
      this.options.workingDirectory?.(),
      this.options.internalDirectories?.()
    );
  }
  /**
   * A worktree is made at the repository root; a task asked to run in a directory
   * inside the repository then starts at the same directory inside its worktree.
   * The project and the worktree stay recorded under the repository root. The
   * worktree checks out HEAD, so a directory that exists only in uncommitted work
   * is absent there: the task then starts at the worktree root and is told why.
   */
  async enterSubPath(session, subPath) {
    if (!subPath) return { session };
    const dir = path4.join(session.workspaceDir, subPath);
    if (!await isDirectory(dir)) return { session, hint: worktreeSubPathMissing(subPath) };
    const updated = await this.options.sessions.update(session.sessionId, { workspaceDir: dir });
    if (!updated) throw new Error("Assignment target was deleted");
    return { session: updated };
  }
  async replay(input) {
    validateCreateInput(input);
    if (!input.requestId) return void 0;
    const [task] = await this.options.tasks.list({
      request: { assignerSessionId: input.callerSessionId, requestId: input.requestId }
    });
    const session = task && await this.options.sessions.get(task.sessionId);
    return session ? this.accepted(session, task.assignment, true) : void 0;
  }
  async accepted(session, assignment, reused) {
    const id = this.options.worklines.sessionSpace(session.sessionId);
    const space = id && (await this.options.worklines.list()).find((item) => item.id === id);
    const label = executionLocationLabel(session);
    return {
      // A task whose space was deleted since it was dispatched belongs to none.
      ...id ? { space: { id, name: space ? space.name : id } } : {},
      executionLocation: { directory: session.workspaceDir, label },
      sessionId: session.sessionId,
      title: session.title ?? "",
      projectDir: projectDirectoryOf(session),
      projectName: session.isDefaultWorkspace ? "default" : path4.basename(projectDirectoryOf(session)),
      worklineId: this.options.worklines.sessionSpace(session.sessionId),
      ...assignment.pendingStart ? { queued: true } : {},
      agentName: session.agentName,
      status: "accepted",
      reused,
      reportBack: assignment.reportBack === true
    };
  }
  /**
   * Only Bunny's own conversations assign tasks; every task row is written for
   * one of them. Bunny's task tree has two levels: a task, even one run by the
   * Bunny agent, never assigns further work; its own sub-agents stay available.
   */
  async requireAssigner(callerSessionId) {
    const caller = await this.require(callerSessionId);
    const isTask = await this.options.tasks.get(caller.sessionId) !== void 0;
    assertBunnyAssigner(caller, isTask, BUNNY_AGENT_NAME);
    return caller;
  }
  /** The assigner facts of a new round; the caller is a checked Bunny conversation. */
  makeAssignment(caller, input) {
    const { via, reportBack, requestId } = input;
    return {
      assignerSessionId: caller.sessionId,
      assignerAgentName: caller.agentName,
      assignerWasRoot: caller.sessionType === "root",
      reportBack,
      assignedAt: this.options.nowMs(),
      via,
      depth: 1,
      ...requestId ? { requestId, requestAssignerSessionId: caller.sessionId } : {}
    };
  }
  async origin(caller, via) {
    return {
      assignment: {
        assignerSessionId: caller.sessionId,
        assignerAgentName: caller.agentName,
        assignerDisplayName: await this.options.agents.displayName(caller.agentName),
        via
      }
    };
  }
  async require(id) {
    const session = await this.options.sessions.get(id);
    if (!session || session.archived) throw new Error(`Session is missing or archived: ${id}`);
    return session;
  }
};

// packages/local-runtime-v2/src/service/assignment/review-checks/review-tier.ts
var HEAVY_TIER_BYTES = 2e5;
var REVIEW_TIER_LIMITS = {
  light: { files: 3, bytes: 1500, judgment: 2 },
  heavy: { bytes: HEAVY_TIER_BYTES, manyFiles: 20, manyFilesBytes: 1e5 }
};
function reviewTier(signals) {
  const { light, heavy } = REVIEW_TIER_LIMITS;
  if (signals.totalBytes >= heavy.bytes || signals.fileCount >= heavy.manyFiles && signals.totalBytes >= heavy.manyFilesBytes)
    return "heavy";
  if (signals.fileCount <= light.files && signals.totalBytes <= light.bytes && signals.judgmentCriteria <= light.judgment)
    return "light";
  return "standard";
}

// packages/local-runtime-v2/src/service/assignment/review-checks/review-plan.ts
async function buildReviewPlan(input) {
  const files = [...new Set(input.files)];
  const delivered = [.../* @__PURE__ */ new Set([...files, ...input.delivered ?? []])];
  const read2 = input.read;
  const size = input.size ?? (async (path6) => {
    const content = await read2(path6);
    return typeof content === "string" ? Buffer.byteLength(content, "utf8") : content?.bytes;
  });
  let totalBytes = 0;
  for (const path6 of files) totalBytes += await size(path6) ?? 0;
  const checks = await runDoneChecks(input.criteria, delivered, read2);
  const judgment = [
    ...input.criteria.map(parseCriterion).filter((item) => !item.check).map((item) => item.text),
    // A check that could not run leaves its criterion to be judged by reading.
    ...checks.filter((check) => check.unchecked).map((check) => check.criterion)
  ];
  return {
    tier: reviewTier({ fileCount: files.length, totalBytes, judgmentCriteria: judgment.length }),
    files,
    totalBytes,
    checks,
    judgment
  };
}
var TIER_LABEL = { light: "\u8F7B", standard: "\u6807\u51C6", heavy: "\u91CD" };
var REWORK_CALL = "\u8FD4\u5DE5\u7684\u8C03\u7528\u65B9\u5F0F\uFF1Aassignment_send\uFF0Creason \u586B rework\uFF08assignment \u5DE5\u5177\u53EA\u80FD\u5728 run_code \u91CC\u8C03\u7528\u65F6\uFF0C\u5728 run_code \u91CC\u8C03\u7528\uFF09\u3002";
function checkLines(checks) {
  const lines = [];
  const passed = checks.filter((check) => check.passed).map((check) => escapeAssignmentData(check.criterion));
  if (passed.length) lines.push(`- [\u673A\u5668\u68C0\u67E5\u901A\u8FC7\uFF0C\u8FD0\u884C\u65F6\u5DF2\u6838\u5BF9\uFF0C\u4E0D\u5FC5\u518D\u5224\u65AD] ${passed.join("\uFF1B")}`);
  for (const check of checks.filter((item) => item.unchecked))
    lines.push(`- [\u672A\u505A\u673A\u5668\u68C0\u67E5\uFF0C\u9700\u8981\u4F60\u5224\u65AD] ${escapeAssignmentData(check.criterion)}\uFF1A${escapeAssignmentData(check.detail)}`);
  const failed = checks.filter(failedCheck);
  for (const check of failed)
    lines.push(`- [\u673A\u5668\u68C0\u67E5\u672A\u901A\u8FC7] ${escapeAssignmentData(check.criterion)}\uFF1A${escapeAssignmentData(check.detail)}`);
  if (failed.length) lines.push(REWORK_CALL);
  return lines;
}
function scopeLine(plan) {
  return plan.tier === "heavy" ? `\u6838\u5BF9\u8303\u56F4\uFF1A\u4EA4\u4ED8\u603B\u91CF\u8FBE\u5230 ${HEAVY_TIER_BYTES / 1e3} KB\uFF0C\u53EF\u4EE5\u5148\u8BFB\u673A\u5668\u68C0\u67E5\u6D89\u53CA\u7684\u6587\u4EF6\uFF0C\u5176\u4F59\u6587\u4EF6\u6309\u6807\u51C6\u62BD\u8BFB\u3002` : "\u6838\u5BF9\u8303\u56F4\uFF1A\u4EA4\u4ED8\u603B\u91CF\u4E0D\u5927\uFF0C\u5168\u90E8\u4EA4\u4ED8\u6587\u4EF6\u90FD\u5728\u6838\u5BF9\u8303\u56F4\u5185\u3002";
}
function renderReviewChecks(plan) {
  const lines = [
    `<review-checks tier="${plan.tier}">`,
    `\u6838\u5BF9\u6863\u4F4D\uFF1A${TIER_LABEL[plan.tier]}\uFF08${plan.files.length} \u4E2A\u4EA4\u4ED8\u6587\u4EF6\uFF0C${plan.totalBytes} \u5B57\u8282\uFF0C\u7531\u8FD0\u884C\u65F6\u5224\u5B9A\uFF09`
  ];
  if (plan.files.length) lines.push(scopeLine(plan));
  lines.push(...checkLines(plan.checks));
  if (plan.tier !== "light" && plan.judgment.length) {
    lines.push("\u9700\u8981\u4F60\u5224\u65AD\u7684\u6807\u51C6\uFF08\u9010\u6761\u5BF9\u7167\u6587\u4EF6\u5185\u5BB9\uFF0C\u5199\u660E\u4F9D\u636E\uFF09\uFF1A");
    for (const text of plan.judgment) lines.push(`- ${escapeAssignmentData(text)}`);
  }
  lines.push("</review-checks>");
  return lines.join("\n");
}

// packages/local-runtime-v2/src/service/assignment/review-checks/review-block.ts
async function reviewPlanFor(options, task, assignment, turnId) {
  if (options.reviewChecks?.() !== true) return void 0;
  const [round, all] = await Promise.all([
    options.assets(task.sessionId, turnId),
    options.assets(task.sessionId)
  ]);
  const read2 = (options.reader ?? deliverableReader)(task.workspaceDir);
  const size = options.size ?? (options.reader ? void 0 : deliverableSize);
  const localPaths = (assets) => assets.map((asset) => asset.path).filter((path6) => !isHttpUrl(path6));
  return buildReviewPlan({
    criteria: assignment.doneWhen ?? [],
    files: localPaths(round),
    delivered: localPaths(all),
    read: read2,
    ...size ? { size: size(task.workspaceDir) } : {}
  });
}
async function reportDeliveries(options, task, assignment, round) {
  const assets = await options.assets(task.sessionId, round.turnId);
  return { assets, ...await reviewChecksPart(options, task, assignment, round) };
}
async function reviewChecksPart(options, task, assignment, round) {
  if (round.state !== "completed" || round.initiator === "user") return {};
  try {
    const plan = await reviewPlanFor(options, task, assignment, round.turnId);
    if (!plan || !plan.files.length && !plan.checks.length) return {};
    return { reviewChecks: renderReviewChecks(plan) };
  } catch {
    return {};
  }
}

// packages/local-runtime-v2/src/service/assignment/verdict/verdict-notice.ts
function renderVerdictNotice(input) {
  const { sessionId, verdict } = input;
  const safe2 = escapeAssignmentData;
  const head = `<verdict-notice task="${safe2(sessionId)}" revision="${String(verdict.revision)}" source="${safe2(verdict.source)}">`;
  const out = [
    head,
    `\u6838\u5BF9\u7ED3\u8BBA\uFF1A${safe2(verdict.outcome)}\uFF08\u76EE\u6807\u72B6\u6001\uFF1A${safe2(goalStatusOf(verdict))}\uFF09`
  ];
  if (verdict.parseFailed)
    out.push("\u8FD9\u4EFD\u6838\u5BF9\u8F93\u51FA\u4E0D\u662F\u7ED3\u6784\u5316\u7ED3\u8BBA\uFF0C\u5DF2\u6309 partial \u8BB0\u5F55\uFF1B\u8BF7\u81EA\u5DF1\u8BFB\u4EFB\u52A1\u7ED3\u679C\u518D\u5224\u65AD\u3002");
  if (verdict.summary) out.push(`\u6838\u5BF9\u6458\u8981\uFF1A${safe2(verdict.summary)}`);
  if (verdict.evidence.length) {
    out.push("\u6838\u5BF9\u5F15\u7528\u7684\u8BC1\u636E\uFF1A");
    for (const item of verdict.evidence)
      out.push(
        `- [${safe2(item.kind)}] ${safe2(item.ref)}${item.detail ? ` \u2014 ${safe2(item.detail)}` : ""}`
      );
  }
  out.push(
    `\u8FD9\u6761\u901A\u77E5\u4E0D\u4EE3\u8868\u4F60\u8BFB\u8FC7\uFF1A\u5148\u7528 ${VERDICT_CLAIM_TOOL}\uFF08session_id=${safe2(sessionId)}\uFF09\u628A\u8FD9\u4EFD\u7ED3\u8BBA\u8BFB\u8FDB\u8FD9\u4E00\u8F6E\u3002`,
    "\u8BFB\u5B8C\u518D\u51B3\u5B9A\uFF1A\u8BA4\u540C\u5C31\u7528 assignment_summary \u7ED3\u6848\uFF1B\u4E0D\u8BA4\u540C\u5C31 assignment_send \u8FD4\u5DE5\u3002",
    "\u7ED3\u6848\u4ECD\u7136\u53EA\u8BA4\u4F60\u7684\u7ED3\u8BBA\uFF0C\u8FD9\u4EFD verdict \u672C\u8EAB\u4E0D\u4F1A\u7ED3\u6848\uFF1B\u6CA1\u9886\u8FC7\u5B83\uFF0Cassignment_summary \u4F1A\u62D2\u7EDD\u4F60\u3002",
    "</verdict-notice>"
  );
  return out.join("\n");
}

// packages/local-runtime-v2/src/service/assignment/verdict/verdict-wake.ts
function verdictWakeOrigin(channel) {
  return channel ? { verdictWake: { channel: { ...channel } } } : void 0;
}
function wakeChannel(assignment) {
  return assignment.originChannel ? { originChannel: assignment.originChannel } : {};
}
function channelKey(wake) {
  const channel = wake.originChannel;
  return channel ? JSON.stringify([channel.platform, channel.clientName, channel.chatId, channel.threadId ?? ""]) : "";
}
var VERDICT_WAKE_DELAY_MS = 2e3;
var VERDICT_DELIVERED = "task.verdict_delivered";
var VerdictWakeDelivery = class {
  constructor(deps) {
    this.deps = deps;
  }
  deps;
  batches = /* @__PURE__ */ new Map();
  timers = /* @__PURE__ */ new Map();
  delivering = /* @__PURE__ */ new Set();
  /**
   * A review verdict was stored: wake the checked task's assigner in a Turn of its own.
   *
   * Call this only for a verdict the store actually applied. Redelivery safety does not
   * rely on that: a verdict already marked delivered in task history is never woken
   * again, so a retry after a crash cannot produce a second Turn.
   */
  recorded(sessionId, verdict) {
    if (this.deps.options.verdictGate?.() !== true) return;
    this.deps.track(async () => {
      const assignment = await this.deps.options.tasks.get(sessionId);
      if (!assignment) return;
      const target = await this.deps.reportTarget(assignment);
      if (!target) return;
      const wake = {
        sessionId,
        verdict,
        key: verdictIdempotencyKey({
          reviewTaskId: verdict.reviewTaskId,
          revision: verdict.revision
        }),
        ...wakeChannel(assignment)
      };
      const batch = this.batches.get(target) ?? /* @__PURE__ */ new Map();
      batch.set(sessionId, wake);
      this.batches.set(target, batch);
      this.deps.onDelivered?.(sessionId);
      this.schedule(target);
    });
  }
  /**
   * Startup recovery: a verdict stored before the last shutdown is woken again.
   *
   * The batches live in this process, so a restart loses every wake that had not gone out
   * yet, and nothing else would pick them up: the backstop only retries what is already
   * held here. Re-reading the task graph puts each stored verdict of an open task back into
   * its assigner's batch. A verdict task history already records as delivered is dropped
   * again by collectPending, so this never produces a second Turn.
   */
  async recover() {
    if (this.deps.isClosed() || this.deps.options.verdictGate?.() !== true) return;
    for (const { sessionId, assignment } of await this.deps.options.tasks.list({
      archived: false
    })) {
      const verdict = assignment.verdict;
      if (!verdict || assignment.completion) continue;
      const target = await this.deps.reportTarget(assignment);
      if (!target) continue;
      const batch = this.batches.get(target) ?? /* @__PURE__ */ new Map();
      batch.set(sessionId, {
        sessionId,
        verdict,
        key: verdictIdempotencyKey({
          reviewTaskId: verdict.reviewTaskId,
          revision: verdict.revision
        }),
        ...wakeChannel(assignment)
      });
      this.batches.set(target, batch);
    }
    for (const [target, batch] of this.batches) if (batch.size) this.schedule(target);
  }
  /** A Turn of `target` settled; a wake held for it may go out now. */
  settled(target) {
    if (this.batches.get(target)?.size) this.schedule(target);
  }
  /** Every held wake is tried again; used by the backstop and by terminal events. */
  retryAll() {
    for (const [target, verdicts] of this.batches) if (verdicts.size) this.schedule(target);
  }
  close() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }
  /** Verdict wakes wait the same beat as reports, and never interrupt a running Turn. */
  schedule(target) {
    if (this.deps.isClosed() || this.timers.has(target) || this.delivering.has(target)) return;
    const timer = setTimeout(() => {
      this.timers.delete(target);
      this.deps.track(() => this.flush(target));
    }, VERDICT_WAKE_DELAY_MS);
    timer.unref?.();
    this.timers.set(target, timer);
  }
  /**
   * Sends every pending verdict wake for `target` as one Turn, then marks each delivered.
   * A busy target is left holding them: its terminal event or settlement sends them on.
   */
  async flush(target) {
    const batch = this.batches.get(target);
    if (!batch?.size || this.deps.isClosed()) return;
    const targetSession = await this.deps.options.sessions.get(target);
    if (!targetSession || targetSession.status === "started") return;
    const all = await this.collectPending(batch);
    const first = all[0];
    const pending = first ? all.filter((wake) => channelKey(wake) === channelKey(first)) : [];
    if (!pending.length) return;
    this.delivering.add(target);
    try {
      if (await this.submit(target, pending)) await this.markDelivered(batch, pending);
    } finally {
      this.delivering.delete(target);
      if (batch.size) this.schedule(target);
    }
  }
  /** The batch's still-unwoken verdicts; one already woken leaves the batch here. */
  async collectPending(batch) {
    const pending = [];
    for (const wake of batch.values()) {
      if (await this.alreadyWoken(wake)) batch.delete(wake.sessionId);
      else pending.push(wake);
    }
    return pending;
  }
  /** Marks each delivered verdict in task history, then drops it from the batch. */
  async markDelivered(batch, pending) {
    for (const wake of pending) {
      await this.deps.options.tasks.appendEvent(wake.sessionId, {
        type: "task.verdict_delivered",
        payload: {
          key: wake.key,
          reviewTaskId: wake.verdict.reviewTaskId,
          revision: wake.verdict.revision,
          outcome: wake.verdict.outcome
        },
        dedupeKey: `${VERDICT_DELIVERED}:${wake.key}`
      });
      if (batch.get(wake.sessionId)?.key === wake.key) batch.delete(wake.sessionId);
      this.deps.onDelivered?.(wake.sessionId);
    }
  }
  /** Whether task history already records this verdict as woken. */
  async alreadyWoken(wake) {
    try {
      const events = await this.deps.options.tasks.listEvents({
        sessionId: wake.sessionId,
        types: [VERDICT_DELIVERED]
      });
      return events.some((event) => event.payload.key === wake.key);
    } catch (error) {
      this.deps.options.logger.warn(
        {
          sessionId: wake.sessionId,
          error: error instanceof Error ? error.message : String(error)
        },
        "Verdict delivery history unreadable; sending the wake again"
      );
      return false;
    }
  }
  /** One Turn carrying every pending verdict for this assigner. */
  async submit(target, pending) {
    const origin = verdictWakeOrigin(pending[0]?.originChannel);
    try {
      const result = await this.deps.options.conversation.ingress.submit({
        sessionId: target,
        source: "communication",
        allowQueue: false,
        message: {
          content: pending.map((wake) => renderVerdictNotice(wake)).join("\n\n"),
          attachments: [],
          ...origin ? { origin } : {}
        }
      });
      if ("accepted" in result && result.accepted === false) return false;
      return "turnId" in result;
    } catch (error) {
      if (!(error instanceof ConversationTurnRejectedError)) throw error;
      return false;
    }
  }
};

// packages/local-runtime-v2/src/service/assignment/orchestration/report.service.ts
var BACKSTOP_INTERVAL_MS = 5 * 6e4;
var MAX_BACKSTOP_RETRIES = 6;
var REPORTED_ROUND_STATES = /* @__PURE__ */ new Set([
  "completed",
  "failed",
  "stopped"
]);
var AssignmentReportService = class {
  constructor(options, onDelivered) {
    this.options = options;
    this.onDelivered = onDelivered;
    this.offChain = new OffChainReviews(options.logger);
    this.verdicts = new VerdictWakeDelivery({
      options,
      reportTarget: (assignment) => this.reportTarget(assignment),
      track: (run) => this.track(run),
      isClosed: () => this.closed,
      onDelivered
    });
    this.unsubscribe = options.events.subscribe({
      next: (event) => this.track(() => this.observe(event))
    });
    this.verdictWiring = new ReportVerdictWiring({
      options: this.options,
      reviewTimeoutMs: MAX_BACKSTOP_RETRIES * BACKSTOP_INTERVAL_MS,
      userTurn: (signal) => this.userTurn(signal),
      lastReply: (messages) => lastReply(messages),
      track: (run) => this.track(run),
      offChainInOrder: (task, review, apply) => this.offChain.inOrder(task, review, apply)
    });
  }
  options;
  onDelivered;
  batches = /* @__PURE__ */ new Map();
  /** Verdict wakes: separate from report batches, a wake is not a task report. */
  verdicts;
  /** The verdict path's report-side wiring; see verdict/verdict-wiring.ts. */
  verdictWiring;
  reported = /* @__PURE__ */ new Set();
  /**
   * Bunny sessions that asked a questionnaire in the turn now running. A session
   * runs one turn at a time, so an ask seen since its last start belongs to the
   * turn that finishes next. Only such a question holds that review open.
   */
  askedThisTurn = /* @__PURE__ */ new Set();
  /**
   * Failed rounds of Bunny's tasks whose report reached Bunny: the task and the
   * Bunny Turn handling its error. A failure has no review to record; process
   * memory only, like a held report.
   */
  handling = /* @__PURE__ */ new Map();
  /** Backstop retries spent per report; only reports still outstanding stay here. */
  backstopRetries = /* @__PURE__ */ new Map();
  backstopTimer;
  unsubscribe;
  work = Promise.resolve();
  offChain;
  closed = false;
  /** @see ReportVerdictWiring.bind */
  bindVerdictPort(port) {
    this.verdictWiring.bind(port);
  }
  /** A round that ended outside a terminal event: a failed queued start, or a background stop. */
  ended(signal, state) {
    this.captureOffChain({ ...signal, state });
  }
  /**
   * Whether this task's finished round has a report the coordinator has not
   * received yet. Process memory only; restart recovery captures it again.
   */
  awaiting(sessionId) {
    for (const batch of this.batches.values()) if (batch.pending.has(sessionId)) return true;
    return false;
  }
  /**
   * Whether Bunny is about to check or is handling this task's last round: its
   * report waits to reach Bunny, or the failed round's report is in Bunny's
   * Turn. A round the user started is not Bunny's to check. The review of a
   * finished round is on the task itself.
   */
  reviewing(sessionId) {
    if (this.handling.has(sessionId)) return true;
    for (const batch of this.batches.values()) {
      const pending = batch.pending.get(sessionId);
      if (pending && checkedByBunny(pending)) return true;
    }
    return false;
  }
  /**
   * A Turn of `sessionId` has settled. When it was a coordinator holding
   * reports, they go out now: its terminal event may have come while the
   * Session still read as running.
   */
  settled(sessionId) {
    const batch = this.batches.get(sessionId);
    if (batch?.pending.size) this.schedule(sessionId, batch);
    this.verdicts.settled(sessionId);
  }
  /**
   * A review verdict was stored: wake the checked task's assigner in a Turn of its own,
   * so Bunny reads the verdict, tells the user, and only then concludes the task.
   *
   * Call this only for a verdict the store actually applied. Redelivery safety does not
   * rely on that: a verdict already marked delivered in task history is never woken
   * again, so a retry after a crash cannot produce a second Turn.
   */
  verdictRecorded(sessionId, verdict) {
    this.verdicts.recorded(sessionId, verdict);
  }
  async ready() {
    this.startBackstop();
    for (const { sessionId, assignment } of await this.options.tasks.list({ archived: false })) {
      if (!assignment.reportBack) continue;
      const session = await this.options.sessions.get(sessionId);
      if (!session || session.archived || session.status === "started") continue;
      if (!isVerdictGated(assignment) && assignment.review && !await this.recoverReview({ session, assignment }))
        continue;
      await this.recoverRound(session, void 0, { settled: true });
    }
    await this.verdicts.recover();
    await this.verdictWiring.sweep();
  }
  /**
   * Reports the task's last round if the previous process did not. A round the
   * app's restart cut off goes back to Bunny as a failed round, once for its
   * Turn; it is never run again by itself.
   */
  async recoverRound(session, detail, { settled = false } = {}) {
    const last = await this.options.facts.lastTurn(session.sessionId);
    if (!last) return;
    const interrupted = stoppedByRestart(session);
    if (interrupted) await this.appendRound(session.sessionId, last.turnId, "interrupted");
    const signal = {
      sessionId: session.sessionId,
      turnId: last.turnId,
      state: last.state,
      key: `${session.sessionId}:${last.turnId}:${last.state}`,
      ...interrupted ? { detail: ROUND_INTERRUPTED_BY_RESTART, interrupted } : {},
      ...!interrupted && detail ? { detail } : {}
    };
    this.captureOffChain(signal, void 0, settled);
  }
  startBackstop() {
    if (this.closed || this.backstopTimer) return;
    this.backstopTimer = setInterval(
      () => this.track(() => this.runBackstop()),
      BACKSTOP_INTERVAL_MS
    );
    this.backstopTimer.unref?.();
  }
  async runBackstop() {
    const outstanding = /* @__PURE__ */ new Set();
    for (const { sessionId, assignment } of await this.options.tasks.list({ archived: false })) {
      if (!assignment.reportBack) continue;
      try {
        const key = await this.retryTask(sessionId, assignment);
        if (key) outstanding.add(key);
      } catch (error) {
        this.options.logger.warn(
          { sessionId, error: error instanceof Error ? error.message : String(error) },
          "Assignment report retry failed"
        );
      }
    }
    for (const key of this.backstopRetries.keys())
      if (!outstanding.has(key)) this.backstopRetries.delete(key);
    for (const coordinatorId of new Set([...this.handling.values()].map((e) => e.coordinatorId)))
      if (await this.heldReviewEnd(coordinatorId)) this.releaseHandling(coordinatorId);
    await this.verdictWiring.sweep();
    this.verdicts.retryAll();
  }
  /** One task's backstop retry. Returns the key of the report still outstanding. */
  async retryTask(sessionId, assignment) {
    const session = await this.options.sessions.get(sessionId);
    if (!session || session.archived) return void 0;
    if (!isVerdictGated(assignment) && assignment.review) {
      const task = { session, assignment };
      const end = await this.heldReviewEnd(task.assignment.review.sessionId);
      if (!end || (await this.options.facts.status(session)).pendingQuestionCount) return void 0;
      const key2 = task.assignment.review.reportKey;
      if (this.spendBackstopRetry(sessionId, key2)) await this.closeHeldReview(task, end);
      return key2;
    }
    const key = await this.unreportedRound(session, assignment);
    if (key && this.spendBackstopRetry(sessionId, key))
      await this.recoverRound(session, session.errorMessage);
    return key;
  }
  spendBackstopRetry(sessionId, key) {
    const spent = this.backstopRetries.get(key) ?? 0;
    if (spent >= MAX_BACKSTOP_RETRIES) return false;
    this.backstopRetries.set(key, spent + 1);
    if (spent + 1 === MAX_BACKSTOP_RETRIES)
      this.options.logger.warn(
        { sessionId, reportKey: key },
        "Assignment report retries are spent; it waits for the next event or restart"
      );
    return true;
  }
  /**
   * The key of the task's last round when it finished and never reported. Null
   * when a report for it went out, the task moved on, or something still holds
   * it: a question or approval waiting for the user, or a next round in the queue.
   */
  async unreportedRound(session, assignment) {
    const last = await this.settledRound(session, assignment);
    if (!last) return void 0;
    const reported = assignment.lastReportedKey;
    const failurePrefix = `${session.sessionId}:${assignment.assignedAt}:failed:`;
    if (last.state === "failed" && !stoppedByRestart(session) && reported?.startsWith(failurePrefix))
      return void 0;
    const key = `${session.sessionId}:${last.turnId}:${last.state}`;
    return reported === key || this.reported.has(key) ? void 0 : key;
  }
  /** The task's last round, when it finished and nothing still holds the task. */
  async settledRound(session, assignment) {
    if (assignment.completion || assignment.pendingStart || !roundEnded(session)) return void 0;
    const last = await this.options.facts.lastTurn(session.sessionId);
    if (!last || last.state !== "completed" && last.state !== "failed") return void 0;
    const status = await this.options.facts.status(session);
    return status.state === last.state && !status.pendingQuestionCount ? last : void 0;
  }
  /**
   * How a review held after its Turn ended comes out, once its coordinator is
   * idle with no question left to wait for. A running Turn ends it by event.
   */
  async heldReviewEnd(coordinatorId) {
    const coordinator = await this.options.sessions.get(coordinatorId);
    if (!coordinator || coordinator.status === "started") return void 0;
    if ((await this.options.facts.status(coordinator)).pendingQuestionCount) return void 0;
    const last = await this.options.facts.lastTurn(coordinatorId);
    return last && HELD_REVIEW_END[last.state];
  }
  closeHeldReview(task, type) {
    return this.finishReview(task, { type, payload: { turnId: task.assignment.review.turnId } });
  }
  /** A failure Bunny did not handle before its Turn ended now waits for the user. */
  releaseHandling(coordinatorId) {
    for (const entry of [...this.handling.values()])
      if (entry.coordinatorId === coordinatorId) this.endHandling(coordinatorId, entry.turnId);
  }
  /**
   * The user skipped a question, so what it held moves on now: a coordinator's
   * reviews close, and a finished task reports. An answer needs none of this: it
   * starts a Turn of its own, whose events carry the task on.
   */
  async questionDismissed(sessionId) {
    const session = await this.options.sessions.get(sessionId);
    if (!session) return;
    if (session.agentName === BUNNY_AGENT_NAME) await this.closeHeldReviews(session.sessionId);
    const assignment = await this.options.tasks.get(sessionId);
    if (!assignment?.reportBack || session.archived) return;
    if (assignment.review) return this.closeHeldReviews(assignment.review.sessionId);
    if (await this.unreportedRound(session, assignment))
      await this.recoverRound(session, session.errorMessage);
  }
  async closeHeldReviews(coordinatorId) {
    const end = await this.heldReviewEnd(coordinatorId);
    if (!end) return;
    for (const task of await this.reviewingTasks(coordinatorId))
      await this.closeHeldReview(task, end);
    this.releaseHandling(coordinatorId);
  }
  /**
   * The previous process ended this review before it finished. Returns whether
   * the report should be captured again; a review still running is left alone.
   */
  async recoverReview(task) {
    const coordinator = await this.options.sessions.get(task.assignment.review.sessionId);
    if (coordinator?.status === "started") return false;
    const retry = this.reviewRetryFor(task, true);
    await this.options.tasks.finishReview(task.session.sessionId, {
      ...retry.reviewRetries ? { reviewRetries: retry.reviewRetries } : {},
      ...retry.gaveUp ? {
        reviewError: reviewErrorFor(
          task.assignment.review,
          { restart: true },
          this.options.nowMs()
        )
      } : {},
      clearReportedKey: retry.retry,
      result: "failed"
    });
    return retry.retry;
  }
  async close() {
    this.closed = true;
    this.unsubscribe();
    if (this.backstopTimer) clearInterval(this.backstopTimer);
    for (const batch of this.batches.values()) if (batch.timer) clearTimeout(batch.timer);
    this.verdicts.close();
    await this.offChain.settled();
    await this.work;
  }
  track(run) {
    const previous = this.work;
    this.work = (async () => {
      await previous;
      if (this.closed) return;
      try {
        await run();
      } catch (error) {
        this.options.logger.warn(
          { error: error instanceof Error ? error.message : String(error) },
          "Assignment report operation failed"
        );
      }
    })();
  }
  /**
   * Reviews a round's reply beside the chain, then captures its report on it, a task's rounds in
   * the order they ended. Capture checks there whether the round still reports.
   */
  captureOffChain(signal, notBeforeMs, settled = false) {
    this.offChain.inOrder(
      signal.sessionId,
      () => this.reviewRound(signal, settled),
      (reviewed) => this.track(() => this.capture(signal, notBeforeMs, reviewed))
    );
  }
  /**
   * The round's reply as its report would carry it; nothing for a round that never reports, so no
   * reply of a concluded or reported round is sent for review. Unless the session's state is
   * `settled`, only the task record is asked: an event can arrive before its session reads ended.
   */
  async reviewRound(signal, settled) {
    const gate = settled ? await this.reportGate(signal) : await this.recordGate(signal);
    if (!gate) return void 0;
    const messages = signal.turnId ? await this.options.facts.messages(signal.sessionId, signal.turnId) : [];
    const completed = signal.state === "completed";
    return reviewedReport(
      this.options.writeReview,
      lastReply(messages),
      gate.task.session.sessionId,
      completed
    );
  }
  async observe(event) {
    if (event.type === "session.start") this.handling.delete(event.payload.sessionId);
    if (isSkipEvent(event)) return this.questionDismissed(event.payload.sessionId);
    if (isTerminalEvent(event)) await this.recordRound(event);
    if (isTerminalEvent(event)) await this.verdictWiring.reviewVerdict(event);
    await this.reviewEvent(event);
    const signal = reportSignal(event);
    if (signal) this.captureOffChain(signal);
    if (isTerminalEvent(event)) {
      for (const [target, batch] of this.batches)
        if (batch.pending.size) this.schedule(target, batch);
      this.verdicts.retryAll();
    }
  }
  /** Every finished round of a task enters its history once, whoever started it. */
  async recordRound(event) {
    const { sessionId, turnId } = event.payload;
    if (!turnId) return;
    const state = ROUND_STATE[event.type];
    const written = await this.appendRound(sessionId, turnId, state, roundErrorKind(event));
    if (written && state === "aborted") this.onDelivered?.(sessionId);
  }
  async appendRound(sessionId, turnId, state, errorKind) {
    const initiator = await this.userTurn({ sessionId, turnId }) ? "user" : "assigner";
    return this.options.tasks.appendEvent(sessionId, {
      type: "task.round_ended",
      payload: { turnId, state, initiator, ...errorKind ? { errorKind } : {} },
      dedupeKey: `round:${sessionId}:${turnId}`
    });
  }
  async reviewEvent(event) {
    if (event.type === "questionnaire.ask") return this.noteAsk(event);
    if (event.type !== "session.start" && !isTerminalEvent(event)) return;
    const coordinator = await this.options.sessions.get(event.payload.sessionId);
    if (coordinator?.agentName !== BUNNY_AGENT_NAME) return;
    const asked = this.askedThisTurn.delete(coordinator.sessionId);
    const tasks = await this.reviewingTasks(coordinator.sessionId);
    if (event.type === "session.start") {
      this.resumeHandling(coordinator.sessionId, event.payload.turnId);
      return this.resumeReview(tasks, event.payload.turnId);
    }
    if (event.type === "session.finish" && asked && (await this.options.facts.status(coordinator)).pendingQuestionCount > 0)
      return;
    for (const task of tasks) await this.finishReview(task, event);
    this.endHandling(coordinator.sessionId, event.payload.turnId);
  }
  /** The answer to Bunny's question carries the handling of a failure on in a new Turn. */
  resumeHandling(coordinatorId, turnId) {
    if (!turnId) return;
    for (const entry of this.handling.values())
      if (entry.coordinatorId === coordinatorId) entry.turnId = turnId;
  }
  /**
   * Bunny's Turn ended without sending the task on or closing it: the error is
   * one Bunny did not handle, and it now waits for the user.
   */
  endHandling(coordinatorId, turnId) {
    for (const [sessionId, entry] of this.handling) {
      if (entry.coordinatorId !== coordinatorId || entry.turnId !== turnId) continue;
      this.handling.delete(sessionId);
      this.onDelivered?.(sessionId);
    }
  }
  /** A recovery redelivery after restart re-shows an old question; it was not asked now. */
  async noteAsk(event) {
    if (event.payload.deliveryReason === "recovery") return;
    const session = await this.options.sessions.get(event.payload.sessionId);
    if (session?.agentName === BUNNY_AGENT_NAME) this.askedThisTurn.add(session.sessionId);
  }
  /** Open tasks whose report this coordinator is reviewing. */
  async reviewingTasks(coordinatorId) {
    const tasks = [];
    for (const { sessionId, assignment } of await this.options.tasks.list({
      archived: false,
      reviewSessionId: coordinatorId
    })) {
      if (assignment.review?.sessionId !== coordinatorId || assignment.completion) continue;
      const session = await this.options.sessions.get(sessionId);
      if (session && !session.archived)
        tasks.push({ session, assignment });
    }
    return tasks;
  }
  async resumeReview(tasks, turnId) {
    if (!turnId) return;
    for (const task of tasks) await this.options.tasks.resumeReview(task.session.sessionId, turnId);
  }
  /**
   * A successful review closes the task. A failed review redelivers a bounded
   * number of times, then gives up. A stopped review did not get done either:
   * it gives up at once, since the user stopped it (R6.4). A review that gave
   * up keeps the task open with its report marked as delivered: the report is
   * already in the coordinator's history, so nothing restarts it, here or after
   * a restart, and the task waits for the user with the reason.
   */
  async finishReview(task, event) {
    const assignment = task.assignment;
    const review = assignment.review;
    if (review.turnId !== event.payload.turnId) return;
    const success = event.type === "session.finish";
    if (success && (await this.options.facts.status(task.session)).state !== "completed") return;
    const { retry, reviewRetries, gaveUp } = this.reviewRetryFor(
      task,
      event.type === "session.error"
    );
    const sessionId = task.session.sessionId;
    if (await reviewConclusionHeld(assignment, success, sessionId, this.options.facts)) {
      await this.options.tasks.finishReview(sessionId, {
        clearReportedKey: false,
        result: REVIEW_RESULT[event.type]
      });
      this.onDelivered?.(sessionId);
      return;
    }
    await this.completeReview(task, event, { retry, reviewRetries, gaveUp });
  }
  async completeReview(task, event, { retry, reviewRetries, gaveUp }) {
    const sessionId = task.session.sessionId;
    const review = task.assignment.review;
    const success = event.type === "session.finish";
    const reviewError = givenUpError(review, event, gaveUp === true, this.options.nowMs());
    const closed = await this.options.tasks.finishReview(sessionId, {
      ...reviewRetries ? { reviewRetries } : {},
      ...success ? { completion: await this.reviewedCompletion(task) } : {},
      ...reviewError ? { reviewError } : {},
      clearReportedKey: retry,
      result: REVIEW_RESULT[event.type]
    });
    if (success && closed) {
      this.options.onReviewConcluded?.({ sessionId, coordinatorSessionId: review.sessionId });
    }
    this.onDelivered?.(sessionId);
    if (retry) await this.redeliver(sessionId, review.reportKey, reviewCooldownMs(event));
  }
  /**
   * Bunny's review ended without a conclusion: the report's summary stands for it. The
   * closure is marked automatic, so a background result the task started that finishes
   * later reopens the task instead of only telling Bunny.
   */
  async reviewedCompletion(task) {
    return {
      state: "completed",
      by: "assigner",
      at: this.options.nowMs(),
      reason: "review_passed",
      automatic: true,
      summary: task.assignment.review.summary,
      ...await deliveredArtifacts(this.options.assets, task.session.sessionId)
    };
  }
  /** The retry decision for one review attempt, logging once the retries are spent. */
  reviewRetryFor(task, unfinished) {
    const retry = reviewRetry(task.assignment, unfinished);
    if (retry.gaveUp)
      this.options.logger.warn(
        { sessionId: task.session.sessionId, reportKey: task.assignment.review.reportKey },
        "Assignment review kept failing; the report waits for the user"
      );
    return retry;
  }
  /** A retry of a review a refusal cool-down failed waits `cooldownMs` before it goes out. */
  async redeliver(sessionId, deliveredKey, cooldownMs) {
    this.reported.delete(deliveredKey);
    const last = await this.options.facts.lastTurn(sessionId);
    if (last)
      this.captureOffChain(
        {
          sessionId,
          turnId: last.turnId,
          state: last.state,
          key: `${sessionId}:${last.turnId}:${last.state}`
        },
        cooldownMs === void 0 ? void 0 : this.options.nowMs() + cooldownMs
      );
  }
  /**
   * Every finished, failed or stopped round reports back, marked with who started it. A round the
   * user started in the task is never reviewed: it closes here as completed by the user (R5.3). A
   * reviewed round is already on its way, so the user marking the task done keeps its report.
   */
  async capture(signal, notBeforeMs, reviewed) {
    const gate = reviewed && await this.reportGate(signal, true);
    if (!gate) return;
    const { task, key, initiator, target } = gate;
    const made = await this.makePending(task, { ...signal, key }, initiator, reviewed);
    const pending = await this.closeUserRound(made);
    const batch = this.batches.get(target) ?? newBatch();
    batch.pending.set(task.session.sessionId, pending);
    this.batches.set(target, batch);
    if (notBeforeMs !== void 0) holdBatch(batch, notBeforeMs);
    this.onDelivered?.(task.session.sessionId);
    this.schedule(target, batch);
  }
  /** What the task record alone says of whether a round reports. */
  async recordGate(signal, alreadyPending = false) {
    if (!REPORTED_ROUND_STATES.has(signal.state)) return void 0;
    const task = await this.reportable(signal.sessionId);
    if (!task) return void 0;
    const key = reportKey(task.assignment, signal);
    const initiator = await this.userTurn(signal) ? "user" : "assigner";
    const gate = { key, reported: this.reported, initiator, state: signal.state, alreadyPending };
    return recordReports(task, gate) ? { task, key, initiator } : void 0;
  }
  /** Whether a round reports now and to whom; background work still running holds it back. */
  async reportGate(signal, alreadyPending = false) {
    const gate = await this.recordGate(signal, alreadyPending);
    if (!gate || !roundEnded(gate.task.session, signal.state)) return void 0;
    const { state, pendingQuestionCount } = await this.options.facts.status(gate.task.session);
    if (pendingQuestionCount || state === "running" && signal.state !== "stopped") return;
    const target = await this.reportTarget(gate.task.assignment);
    return target ? { ...gate, target } : void 0;
  }
  /** Where a report goes: the assigner, or the current root when it was the root. */
  async reportTarget(assignment) {
    const assigner = await this.options.sessions.get(assignment.assignerSessionId);
    if (!assigner) return void 0;
    return assignment.assignerWasRoot ? this.options.agents.currentRoot(assignment.assignerAgentName) : this.currentTarget(assigner);
  }
  /** Whether the user typed this round's input in the task; an unreadable source reads as Bunny's. */
  async userTurn(signal) {
    if (!signal.turnId) return false;
    try {
      return await this.options.facts.startedByUser?.(signal.sessionId, signal.turnId) === true;
    } catch (error) {
      this.options.logger.warn(
        { error: error instanceof Error ? error.message : String(error), ...signal },
        "Assignment round source unreadable; reporting it as the assigner round"
      );
      return false;
    }
  }
  /** The user's own round ended normally: the task is done, by the user. */
  async closeUserRound(pending) {
    const { assignment, item } = pending;
    if (item.initiator !== "user" || item.state !== "completed" || assignment.completion)
      return pending;
    const closed = await this.options.tasks.close(item.sessionId, {
      state: "completed",
      by: "user",
      at: this.options.nowMs(),
      reason: "user_round",
      summary: pending.summary,
      ...await deliveredArtifacts(this.options.assets, item.sessionId)
    });
    return closed ? { ...pending, assignment: closed } : pending;
  }
  async reportable(sessionId) {
    const session = await this.options.sessions.get(sessionId);
    const assignment = session && await this.options.tasks.get(sessionId);
    return session && assignment ? { session, assignment } : void 0;
  }
  async makePending({ session, assignment }, signal, initiator, reply) {
    const item = {
      worklineId: this.options.worklines.sessionSpace(session.sessionId),
      sessionId: session.sessionId,
      title: session.title ?? "",
      projectName: executionLocationLabel(session),
      state: signal.state,
      initiator,
      ...signal.detail ? { detail: signal.detail } : {},
      ...signal.state === "stopped" && stoppedByUser(session) ? { stoppedByUser: true } : {}
    };
    const spaceName = item.worklineId ? (await this.options.worklines.list()).find((space) => space.id === item.worklineId)?.name ?? item.worklineId : void 0;
    return {
      ...await reportDeliveries(this.options, session, assignment, { ...signal, initiator }),
      item,
      turnId: signal.turnId,
      assignment,
      key: signal.key,
      // The reply re-enters the coordinator's history and the task row: reviewed as input.
      text: reply.text,
      summary: reply.summary,
      spaceName
    };
  }
  schedule(target, batch) {
    if (this.closed || batch.timer || batch.delivering) return;
    const now = this.options.nowMs();
    while (batch.deliveries.length && (batch.deliveries[0] ?? 0) <= now - 6e4)
      batch.deliveries.shift();
    const nextAvailable = (batch.deliveries[0] ?? now) + 6e4 - now;
    const delay = Math.max(
      batch.deliveries.length >= 3 ? Math.max(2e3, nextAvailable) : 2e3,
      (batch.notBeforeMs ?? now) - now
    );
    batch.timer = setTimeout(() => {
      batch.timer = void 0;
      this.track(() => this.flush(target, batch));
    }, delay);
    batch.timer.unref?.();
  }
  currentTarget(assigner) {
    if (assigner.sessionType === "root" || assigner.origin === "root-repair")
      return this.options.agents.currentRoot(assigner.agentName);
    return Promise.resolve(assigner.sessionId);
  }
  async redirect(target, batch, session) {
    const rootAssignment = [...batch.pending.values()].find(
      (pending) => pending.assignment.assignerWasRoot
    )?.assignment;
    const currentTarget = rootAssignment ? await this.options.agents.currentRoot(rootAssignment.assignerAgentName) : await this.currentTarget(session);
    if (currentTarget === target) return false;
    const current = this.batches.get(currentTarget) ?? newBatch(batch.deliveries);
    for (const [id, pending] of batch.pending)
      if (!current.pending.has(id)) current.pending.set(id, pending);
    if (batch.notBeforeMs !== void 0) holdBatch(current, batch.notBeforeMs);
    batch.pending.clear();
    this.batches.set(currentTarget, current);
    this.schedule(currentTarget, current);
    return true;
  }
  async flush(target, batch) {
    if (!batch.pending.size || this.closed) return;
    const targetSession = await this.options.sessions.get(target);
    if (!targetSession) return;
    if (await this.redirect(target, batch, targetSession)) return;
    if (targetSession.status === "started") return;
    const items = sameOrigin(await this.currentReports(batch));
    if (!items.length) return;
    batch.delivering = true;
    let held = false;
    try {
      const delivery = await this.deliver(target, items);
      held = delivery.kind === "held";
      if (delivery.kind !== "delivered") return;
      const { turnId } = delivery;
      batch.deliveries.push(this.options.nowMs());
      await this.acknowledgeAll(batch, items, target, turnId);
    } finally {
      this.finishDelivery(target, batch, held);
    }
  }
  finishDelivery(target, batch, held) {
    batch.delivering = false;
    if (batch.pending.size && !held) this.schedule(target, batch);
  }
  reportMessage(items) {
    const reports = items.map(renderTaskReport2);
    return {
      content: reports.map((report) => report.content).join("\n\n"),
      displayContent: reports.map((report) => report.displayContent).join("\n\n"),
      attachments: [],
      origin: assignmentReportOrigin(items, MAX_REVIEW_RETRIES)
    };
  }
  async deliver(target, items) {
    try {
      const result = await this.options.conversation.ingress.submit({
        sessionId: target,
        source: "communication",
        allowQueue: false,
        message: this.reportMessage(items)
      });
      if ("accepted" in result && result.accepted === false) return { kind: "held" };
      return "turnId" in result ? { kind: "delivered", turnId: result.turnId } : { kind: "held" };
    } catch (error) {
      if (!(error instanceof ConversationTurnRejectedError)) throw error;
      return { kind: error.reason === "compaction-active" ? "compacting" : "held" };
    }
  }
  async currentReports(batch) {
    const current = [];
    for (const pending of batch.pending.values()) {
      if (await this.supersededByNewerTurn(pending)) {
        batch.pending.delete(pending.item.sessionId);
        continue;
      }
      const task = await this.reportable(pending.item.sessionId);
      if (canReport(task, {
        key: pending.key,
        reported: this.reported,
        initiator: pending.item.initiator,
        state: pending.item.state,
        alreadyPending: true
      }) && sameAssignment(task.assignment, pending.assignment))
        current.push({ ...pending, assignment: task.assignment });
      else batch.pending.delete(pending.item.sessionId);
    }
    return current;
  }
  async supersededByNewerTurn(pending) {
    if (!pending.turnId) return false;
    const latest = await this.options.facts.latestTurn?.(pending.item.sessionId);
    if (!latest || latest.turnId === pending.turnId) return false;
    try {
      await this.options.tasks.appendEvent(pending.item.sessionId, {
        type: "task.report_dropped",
        payload: {
          turnId: pending.turnId,
          latestTurnId: latest.turnId,
          state: pending.item.state
        },
        dedupeKey: `report_dropped:${pending.key}:${latest.turnId}`
      });
    } catch {
    }
    return true;
  }
  /** The batch is already delivered: one failed acknowledgement must not hold the rest. */
  async acknowledgeAll(batch, items, target, turnId) {
    for (const pending of items) {
      try {
        await this.acknowledge(batch, pending, target, turnId);
      } catch (error) {
        this.options.logger.warn(
          { error: error instanceof Error ? error.message : String(error), target },
          "Assignment report acknowledgement failed"
        );
      }
    }
  }
  async acknowledge(batch, pending, target, turnId) {
    this.reported.add(pending.key);
    if (this.reported.size > 1e3) {
      const oldest = this.reported.values().next().value;
      if (oldest) this.reported.delete(oldest);
    }
    const checked = checkedByBunny(pending);
    const gated = isVerdictGated(pending.assignment);
    await this.options.tasks.recordReport(pending.item.sessionId, pending.assignment, {
      reportKey: pending.key,
      ...reportRound(pending),
      // Only Bunny's own round is reviewed; the user's round is not an approval to check.
      ...checked && !gated && pending.item.state === "completed" ? {
        review: {
          sessionId: target,
          turnId,
          reportKey: pending.key,
          summary: pending.summary
        }
      } : {}
    });
    if (checked && pending.item.state === "failed")
      this.handling.set(pending.item.sessionId, { coordinatorId: target, turnId });
    if (batch.pending.get(pending.item.sessionId)?.key === pending.key)
      batch.pending.delete(pending.item.sessionId);
    this.onDelivered?.(pending.item.sessionId);
  }
};
function isSkipEvent(event) {
  return event.type === "questionnaire.state" && event.payload.state.status === "pending" && event.payload.state.dismissedAt !== void 0;
}
var REVIEW_RESULT = {
  "session.finish": "passed",
  "session.error": "failed",
  "session.abort": "stopped"
};
var HELD_REVIEW_END = {
  completed: "session.finish",
  failed: "session.error",
  stopped: "session.abort"
};
var ROUND_STATE = {
  "session.finish": "completed",
  "session.error": "failed",
  "session.abort": "aborted"
};
function roundErrorKind(event) {
  if (event.type !== "session.error") return void 0;
  const { error, errorCode: errorCode2 } = event.payload;
  const reason = classifyFinishStepError({
    ...typeof error === "string" ? { errorMessage: error } : {},
    ...typeof errorCode2 === "number" ? { statusCode: errorCode2 } : {}
  });
  return reason === "network" ? "network" : void 0;
}
function holdBatch(batch, notBeforeMs) {
  if ((batch.notBeforeMs ?? 0) >= notBeforeMs) return;
  batch.notBeforeMs = notBeforeMs;
  if (batch.timer) clearTimeout(batch.timer);
  batch.timer = void 0;
}
function reviewCooldownMs(event) {
  return event.type === "session.error" ? refusalCooldownMs(event.payload.error) : void 0;
}
function newBatch(deliveries = []) {
  return { pending: /* @__PURE__ */ new Map(), deliveries, delivering: false };
}

// packages/local-runtime-v2/src/service/assignment/orchestration/update.service.ts
var AssignmentUpdateService = class {
  constructor(options) {
    this.options = options;
    this.unsubscribe = options.events.subscribe({
      next: (event) => {
        const sessionId = affectedSession(event);
        if (!sessionId) return;
        this.mark(sessionId);
        if (event.type === "permission.ask" || event.type === "permission.resolved")
          this.markOwningTask(sessionId);
      }
    });
  }
  options;
  dirty = /* @__PURE__ */ new Set();
  unsubscribe;
  draining;
  resolving = /* @__PURE__ */ new Set();
  closed = false;
  async close() {
    this.closed = true;
    this.unsubscribe();
    this.dirty.clear();
    await Promise.all([this.draining, ...this.resolving]);
  }
  mark(sessionId) {
    if (this.closed) return;
    this.dirty.add(sessionId);
    this.draining ??= this.runDrain();
  }
  /**
   * A subagent's approval request changes the state of the task above it, which
   * counts the request; the subagent Session itself has no task to publish.
   */
  markOwningTask(sessionId) {
    const lookup = {};
    lookup.done = (async () => {
      await Promise.resolve();
      try {
        const owner = await findOwningTaskSessionId(this.options, sessionId);
        if (owner && owner !== sessionId) this.mark(owner);
      } catch (error) {
        this.options.logger.warn(
          { sessionId, error: error instanceof Error ? error.message : String(error) },
          "Assignment owner lookup failed"
        );
      } finally {
        if (lookup.done) this.resolving.delete(lookup.done);
      }
    })();
    this.resolving.add(lookup.done);
  }
  async runDrain() {
    try {
      await this.drain();
    } finally {
      this.draining = void 0;
      const pending = this.dirty.values().next().value;
      if (pending !== void 0) this.mark(pending);
    }
  }
  // An event that arrives while its session is being read marks it dirty again,
  // so the last published state always reflects the latest event.
  async drain() {
    await Promise.resolve();
    for (const sessionId of this.dirty) {
      this.dirty.delete(sessionId);
      if (this.closed) return;
      try {
        await this.publishOne(sessionId);
      } catch (error) {
        this.options.logger.warn(
          { sessionId, error: error instanceof Error ? error.message : String(error) },
          "Assignment update failed"
        );
      }
    }
  }
  /** Publishes a live task's status unless it was archived or closed out meanwhile. */
  async publishOne(sessionId) {
    if (this.options.tasks.assignerOf(sessionId) === void 0) return;
    const session = await this.options.sessions.get(sessionId);
    const assignment = session && await this.options.tasks.get(sessionId);
    if (!session || !assignment || session.archived) return;
    const status = await this.options.status(session, assignment);
    const current = await this.options.sessions.get(sessionId);
    if (this.closed || !current || current.archived) return;
    if (await this.options.tasks.get(sessionId)) this.options.publish(status);
  }
};
var ASSIGNMENT_EVENTS = /* @__PURE__ */ new Set([
  "session.start",
  "session.finish",
  "session.error",
  "session.abort",
  "session.queue.updated",
  "session.title_updated",
  "permission.ask",
  "permission.resolved",
  "questionnaire.ask",
  "questionnaire.dismiss",
  "questionnaire.superseded",
  // A v2 skip only publishes this; the task stops reading as waiting for an answer.
  "questionnaire.state",
  // Background work keeps a quiet round in progress; its start and end change the state.
  "background_task.updated"
]);
function affectedSession(event) {
  if (!ASSIGNMENT_EVENTS.has(event.type)) return void 0;
  const id = Reflect.get(event.payload, "sessionId");
  return typeof id === "string" ? id : void 0;
}

// packages/local-runtime-v2/src/service/assignment/orchestration/activity.service.ts
import path5 from "node:path";
var IDLE_TIMEOUT_MS = 10 * 6e4;
var REPEATED_ERROR_LIMIT = 3;
var HUNG_WORK_LIMIT_MS = 60 * 6e4;
function hungWorkCloseEnabled() {
  return process.env.MCODE_ASSIGNMENT_HUNG_WORK_CLOSE === "1";
}
function hungWorkLimitMs() {
  if (!hungWorkCloseEnabled()) return void 0;
  const parsed = Number(process.env.MCODE_ASSIGNMENT_HUNG_WORK_LIMIT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : HUNG_WORK_LIMIT_MS;
}
var AssignmentActivityService = class {
  /**
   * A stall is shown, never reported: it is marked on the task, written to its
   * history and cleared by the next progress (R5.5). Waiting for an approval
   * or an answer is not a stall.
   */
  constructor(options, mark, closeHung) {
    this.options = options;
    this.mark = mark;
    this.closeHung = closeHung;
    this.unsubscribe = options.events.subscribe({
      next: (event) => {
        if (event.type === "session.start") {
          const reservation = options.stream.reserve(event.payload.sessionId);
          this.stop(event.payload.sessionId);
          const run = {
            reservation,
            text: "",
            lastPublished: -Infinity,
            turnId: event.payload.turnId ?? "",
            lastProgressAt: options.nowMs(),
            progress: 0,
            calls: /* @__PURE__ */ new Map()
          };
          this.runs.set(event.payload.sessionId, run);
          run.work = this.consume(event.payload.sessionId, run);
        } else if (event.type === "session.finish" || event.type === "session.error" || event.type === "session.abort") {
          this.stop(event.payload.sessionId);
        }
      }
    });
  }
  options;
  mark;
  closeHung;
  activities = /* @__PURE__ */ new Map();
  runs = /* @__PURE__ */ new Map();
  /** Stall event writes run in order; close() waits for the chain so none is lost on shutdown. */
  eventWrites = Promise.resolve();
  unsubscribe;
  /** Why the task's running round is stalled; undefined while it makes progress. */
  stallReason(id) {
    return this.runs.get(id)?.stallReason;
  }
  async current(id) {
    const current = this.activities.get(id);
    if (current) return current;
    const [message] = await this.options.messages.listRecent(id, { role: "assistant", limit: 1 });
    return message ? activityFromMessage(message, this.options.nowMs()) : void 0;
  }
  async close() {
    this.unsubscribe();
    const work = [...this.runs.values()].flatMap((run) => [run.work, run.idleWork, run.hungWork]);
    for (const id of this.runs.keys()) this.stop(id);
    await Promise.all([...work, this.eventWrites]);
  }
  stop(id) {
    const run = this.runs.get(id);
    if (run?.timer) clearTimeout(run.timer);
    if (run?.idleTimer) clearTimeout(run.idleTimer);
    run?.reservation.close();
    this.runs.delete(id);
    this.activities.delete(id);
  }
  async consume(id, run) {
    try {
      const session = await this.options.sessions.get(id);
      if (!session || session.archived || !await this.options.tasks.get(id) || this.runs.get(id) !== run)
        return;
      this.watchIdle(id, run);
      for await (const frame of run.reservation.source) {
        if (this.runs.get(id) !== run) return;
        this.consumeFrame(id, run, frame);
      }
    } catch (error) {
      this.options.logger.warn({ error, sessionId: id }, "Assignment activity observation failed");
    } finally {
      run.reservation.close();
      if (this.runs.get(id) === run) this.stop(id);
    }
  }
  consumeFrame(id, run, frame) {
    if (frame.kind !== "runtime-event") return;
    const response = streamResponse(frame.data);
    if (response?.type === RespDataType.AgentMessage && isTodoEvent(response.agent_message)) {
      this.progress(id, run);
      this.schedule(id, run);
      return;
    }
    const chunk = response?.type === RespDataType.AgentMessageChunk ? object(response.agent_message_chunk) : void 0;
    if (!chunk) return;
    this.observeProgress(id, run, chunk);
    this.update(id, run, chunk);
  }
  progress(id, run) {
    run.lastProgressAt = this.options.nowMs();
    run.progress++;
    if (run.stallReason !== void 0) {
      run.stallReason = void 0;
      this.mark(id);
    }
    this.watchIdle(id, run);
  }
  observeProgress(id, run, chunk) {
    if (typeof chunk.msg_content === "string" && chunk.msg_content.length) this.progress(id, run);
    if (!Array.isArray(chunk.tool_calls)) return;
    for (const value of chunk.tool_calls) this.observeTool(id, run, value);
  }
  observeTool(id, run, value) {
    const call = object(value);
    if (!call || typeof call.tool_call_id !== "string" || typeof call.tool_name !== "string")
      return;
    const status = call.tool_call_status;
    if (typeof status !== "number" || run.calls.get(call.tool_call_id) === status) return;
    run.calls.set(call.tool_call_id, status);
    if (status === ToolCallStatus.Start || status === ToolCallStatus.Finished)
      this.progress(id, run);
    if (status === ToolCallStatus.Finished) run.recentError = void 0;
    if (status === ToolCallStatus.Failed) this.observeError(id, run, call);
  }
  observeError(id, run, call) {
    const text = errorText(call.tool_call_result_data);
    const tool = call.tool_name;
    const previous = run.recentError;
    const count = previous?.tool === tool && previous.text === text ? previous.count + 1 : 1;
    run.recentError = { tool, text, count };
    if (count >= REPEATED_ERROR_LIMIT)
      this.stall(id, run, "repeated_error", stallRepeatedError(text.split(/\r?\n/, 1)[0]));
  }
  watchIdle(id, run, delay = IDLE_TIMEOUT_MS - (this.options.nowMs() - run.lastProgressAt)) {
    if (run.idleTimer) clearTimeout(run.idleTimer);
    run.idleTimer = setTimeout(
      () => {
        run.idleTimer = void 0;
        run.idleWork = this.observeIdle(id, run);
      },
      Math.max(1, delay)
    );
    run.idleTimer.unref?.();
  }
  async observeIdle(id, run) {
    try {
      await this.checkIdle(id, run);
    } catch (error) {
      this.options.logger.warn({ error, sessionId: id }, "Assignment stall observation failed");
    }
  }
  async checkIdle(id, run) {
    const session = await this.options.sessions.get(id);
    if (!session || session.archived || (await this.options.tasks.get(id))?.completion) return;
    const [status, working] = await Promise.all([
      this.options.facts.status(session),
      this.working(id, run)
    ]);
    if (this.runs.get(id) !== run || run.stallReason !== void 0) return;
    const quiet = this.options.nowMs() - run.lastProgressAt;
    if (quiet < IDLE_TIMEOUT_MS) return;
    this.observeQuietRound(id, run, { status, working, quiet });
  }
  /**
   * The round has been quiet for at least the idle timeout. Work of its own stops counting
   * once the round has been quiet past the bound: a call that has not returned for that long
   * is not coming back on its own, so the round reads as stalled instead of working for ever.
   * No bound while the close is off, so nothing changes.
   */
  observeQuietRound(id, run, observation) {
    const { status, working, quiet } = observation;
    const limit = hungWorkLimitMs();
    const hung = working && limit !== void 0 && quiet >= limit;
    if (!idleStalled(status, working && !hung)) {
      this.watchIdle(id, run, IDLE_TIMEOUT_MS);
      return;
    }
    if (limit !== void 0 && hung)
      this.stall(id, run, "hung_work", stallHungWork(Math.max(1, Math.round(limit / 6e4))));
    else this.stall(id, run, "no_progress", STALL_NO_PROGRESS);
  }
  /**
   * Whether the round still has work running: a tool call dispatched and not returned, or a
   * background task of the task's own. A call that returns meanwhile is progress itself.
   */
  async working(id, run) {
    if (runningCall(run)) return true;
    return await this.options.facts.hasRunningBackgroundTask?.(id) === true;
  }
  stall(id, run, kind, reason) {
    if (run.stallReason !== void 0) return;
    run.stallReason = reason;
    this.mark(id);
    const key = `${id}:${run.turnId}:stalled:${run.progress}`;
    this.eventWrites = this.recordStall(this.eventWrites, id, kind, key);
    if (kind === "hung_work") run.hungWork = this.closeHungRound(id, reason);
  }
  async closeHungRound(id, detail) {
    try {
      await this.closeHung?.({ sessionId: id, detail });
    } catch (error) {
      this.options.logger.warn({ error, sessionId: id }, "Assignment hung round close failed");
    }
  }
  async recordStall(previous, id, kind, dedupeKey) {
    await previous;
    try {
      if (await this.options.tasks.appendEvent(id, {
        type: "task.stalled",
        payload: { kind },
        dedupeKey
      }))
        this.mark(id);
    } catch (error) {
      this.options.logger.warn({ error, sessionId: id }, "Assignment stall event failed");
    }
  }
  update(id, run, chunk) {
    if (typeof chunk.msg_id === "string" && run.messageId !== chunk.msg_id) {
      run.messageId = chunk.msg_id;
      run.text = "";
    }
    if (typeof chunk.msg_content === "string") run.text += chunk.msg_content;
    const activity = activityFromMessage({ ...chunk, msg_content: run.text }, this.options.nowMs());
    if (!activity) return;
    const previous = this.activities.get(id);
    if (previous?.kind === activity.kind && previous.target === activity.target) return;
    this.activities.set(id, activity);
    this.schedule(id, run);
  }
  schedule(id, run) {
    if (run.timer) return;
    const delay = Math.max(0, 2e3 - (this.options.nowMs() - run.lastPublished));
    if (!delay) {
      run.lastPublished = this.options.nowMs();
      this.mark(id);
      return;
    }
    run.timer = setTimeout(() => {
      run.timer = void 0;
      run.lastPublished = this.options.nowMs();
      this.mark(id);
    }, delay);
    run.timer.unref?.();
  }
};
function idleStalled(status, working) {
  return status.state === "running" && !status.pendingQuestionCount && !working;
}
function runningCall(run) {
  for (const status of run.calls.values()) if (status === ToolCallStatus.Start) return true;
  return false;
}
function activityFromMessage(value, at) {
  const message = object(value);
  if (!message) return void 0;
  const calls = message.tool_calls;
  const call = Array.isArray(calls) ? object(calls.at(-1)) : void 0;
  if (call && typeof call.tool_name === "string")
    return toolActivity(call.tool_name, toolArguments(call), at);
  if (typeof message.msg_content !== "string") return void 0;
  const text = message.msg_content.trim().split(/[。？！.!?\n]/, 1)[0]?.slice(0, 60);
  return text ? { kind: "text", target: text, at } : void 0;
}
function streamResponse(data) {
  if (typeof data !== "string") return void 0;
  try {
    return object(JSON.parse(data));
  } catch {
    return void 0;
  }
}
function isTodoEvent(value) {
  const message = object(value);
  if (message?.msg_type !== MsgType.SystemEvent || typeof message.msg_content !== "string")
    return false;
  try {
    return JSON.parse(message.msg_content).eventType === "todo_updated";
  } catch {
    return false;
  }
}
function errorText(value) {
  if (typeof value !== "string") return "";
  try {
    const result = JSON.parse(value);
    if (typeof result === "string") return result;
    if (typeof result?.error === "string") return result.error;
    if (Array.isArray(result?.content))
      return result.content.filter(
        (block) => block.type === "text" && typeof block.text === "string"
      ).map((block) => block.text).join("\n");
  } catch {
  }
  return value;
}
function toolArguments(call) {
  if (typeof call.tool_call_args !== "string") return {};
  try {
    return object(JSON.parse(call.tool_call_args)) ?? {};
  } catch {
    return {};
  }
}
function toolActivity(name, args, at) {
  if (["read", "read_file", "edit", "write", "apply_patch"].includes(name))
    return {
      kind: ["read", "read_file"].includes(name) ? "read" : "edit",
      target: fileTarget(args),
      at
    };
  if (name === "bash") {
    const command = string(args, "command").replace(/^(?:\s*cd\s+[^&;|]+(?:&&|;)\s*)+/, "");
    return {
      kind: /\b(test|vitest|jest|pytest)\b/.test(command) ? "test" : "command",
      target: command.slice(0, 60),
      at
    };
  }
  if (["grep", "glob"].includes(name))
    return { kind: "search", target: string(args, "pattern"), at };
  if (["web_search", "web_fetch"].includes(name) || /browser/i.test(name))
    return { kind: "web", at };
  return { kind: "tool", target: name, at };
}
function fileTarget(args) {
  const patch = string(args, "patch") || string(args, "input");
  const header = /\*\*\* (?:Update|Add|Delete) File: ([^\r\n]+)/.exec(patch)?.[1] ?? "";
  const file = string(args, "path") || string(args, "file_path") || string(args, "file") || header;
  return path5.win32.basename(path5.basename(file));
}
function string(args, key) {
  return typeof args[key] === "string" ? args[key] : "";
}
function object(value) {
  return typeof value === "object" && value !== null ? value : void 0;
}

// packages/local-runtime-v2/src/service/assignment/state/assignment-state-view.ts
var ASSIGNMENT_STATE_READ_CAP_MS = 200;
function sessionStateFingerprint(session) {
  return JSON.stringify([
    session.status,
    session.errorSource ?? null,
    session.errorMessage ?? null,
    session.agentName,
    executionLocationLabel(session)
  ]);
}
var AssignmentStateView = class {
  constructor(options) {
    this.options = options;
  }
  options;
  statuses = /* @__PURE__ */ new Map();
  refreshing;
  last;
  /** An `assignment.updated` projection: the task's status as published. */
  observe(status) {
    this.statuses.set(status.session.sessionId, {
      status,
      fingerprint: sessionStateFingerprint(status.session)
    });
  }
  /** Startup: builds every task's status from the task graph in the background. */
  rebuild() {
    settleInBackground(this.settledRefresh());
  }
  /**
   * The current view within the read cap; never throws for a slow or failed
   * refresh. `asOfMs` is the cutoff a handoff header states (spec 9.5).
   */
  async read() {
    const refresh = this.settledRefresh();
    let timer;
    const timeout = new Promise((resolve3) => {
      timer = setTimeout(
        () => resolve3(void 0),
        this.options.readCapMs ?? ASSIGNMENT_STATE_READ_CAP_MS
      );
    });
    try {
      const current = await Promise.race([refresh, timeout]);
      if (current) return current;
      return { ...this.last ?? this.cached(), stale: true };
    } finally {
      clearTimeout(timer);
    }
  }
  /** The running refresh, or a new one; resolves undefined when it fails. */
  async settledRefresh() {
    this.refreshing ??= this.loadOnce();
    try {
      return await this.refreshing;
    } catch {
      return void 0;
    }
  }
  async loadOnce() {
    try {
      return await this.load();
    } finally {
      this.refreshing = void 0;
    }
  }
  async load() {
    const asOfMs = this.options.nowMs();
    const tasks = await this.options.tasks.list({
      assignerAgentName: BUNNY_AGENT_NAME,
      archived: false
    });
    const records2 = await Promise.all(
      tasks.map((task) => this.options.sessions.get(task.sessionId))
    );
    const live = /* @__PURE__ */ new Set();
    const statuses = await Promise.all(
      tasks.map(async ({ assignment }, index) => {
        const session = records2[index];
        if (!session || session.archived) return void 0;
        live.add(session.sessionId);
        const fingerprint = sessionStateFingerprint(session);
        const known = this.statuses.get(session.sessionId);
        if (known && known.fingerprint === fingerprint)
          return { ...known.status, session, assignment };
        if (known && known.status.session.updatedAtMs > session.updatedAtMs)
          return { ...known.status, assignment };
        const status = await this.options.status(session, assignment);
        const published = this.statuses.get(session.sessionId);
        if (published && published !== known) return published.status;
        this.statuses.set(session.sessionId, { status, fingerprint });
        return status;
      })
    );
    for (const id of this.statuses.keys()) if (!live.has(id)) this.statuses.delete(id);
    const read2 = {
      tasks: statuses.filter((item) => item !== void 0).sort((a, b) => b.session.updatedAtMs - a.session.updatedAtMs),
      stale: false,
      asOfMs
    };
    this.last = read2;
    return read2;
  }
  cached() {
    return {
      tasks: [...this.statuses.values()].map((entry) => entry.status),
      stale: true,
      partial: true,
      asOfMs: 0
    };
  }
};

// packages/local-runtime-v2/src/service/assignment/closed-task-background.service.ts
import { randomUUID as randomUUID3 } from "node:crypto";

// packages/local-runtime-v2/src/service/channel-system/delivery/routing.ts
function resolveChannelRoute(input) {
  const source = input?.source;
  if (!source || !source.startsWith("channel:") && source !== "questionnaire") {
    return void 0;
  }
  const sourceContext = nestedChannelContext(input.sourceContext);
  if (!sourceContext) return void 0;
  const platform = readString(sourceContext, "platform");
  const chatType = readString(sourceContext, "chatType");
  const chatId = readString(sourceContext, "chatId");
  const senderId = readString(sourceContext, "senderId");
  const clientName = readString(sourceContext, "clientName");
  if (!platform || !chatType || !chatId || !senderId || !clientName) return void 0;
  return {
    platform,
    chatType,
    chatId,
    senderId,
    clientName,
    ...optionalString(sourceContext, "threadId"),
    ...optionalString(sourceContext, "sourceMessageId"),
    ...optionalString(sourceContext, "contextToken"),
    ...optionalString(sourceContext, "channel"),
    ...optionalString(sourceContext, "channel_id")
  };
}
function resolveAssignmentReplyRoute(input) {
  return readReplyAddress(assignmentAddress(input));
}
function resolveWakeReplyRoute(input) {
  return readReplyAddress(wakeAddress(input), {
    withSourceMessageId: isBackgroundTaskWake(input)
  });
}
function resolveTurnReplyChannel(input) {
  return resolveChannelRoute(input) ?? resolveAssignmentReplyRoute(input) ?? resolveWakeReplyRoute(input);
}
function sameReplyChannel(left, right) {
  if (!left || !right) return left === void 0 && right === void 0;
  return left.platform === right.platform && left.clientName === right.clientName && left.chatId === right.chatId && (left.threadId ?? "") === (right.threadId ?? "");
}
function assignmentAddress(input) {
  if (input?.source !== "communication") return void 0;
  const origin = readRecord(input.sourceContext?.origin);
  return readRecord(readRecord(origin?.assignmentReport)?.channel) ?? readRecord(readRecord(origin?.verdictWake)?.channel);
}
function wakeAddress(input) {
  if (input?.source === "cron") return input.sourceContext?.replyChannel;
  if (input?.source !== "background-task") return void 0;
  const origin = readRecord(input.sourceContext?.origin);
  return origin?.kind === "background-task-terminal" ? origin.replyChannel : void 0;
}
function isBackgroundTaskWake(input) {
  return input?.source === "background-task" && wakeAddress(input) !== void 0;
}
function readReplyAddress(value, options = {}) {
  const channel = readRecord(value);
  if (!channel) return void 0;
  const platform = readString(channel, "platform");
  const chatType = readString(channel, "chatType");
  const chatId = readString(channel, "chatId");
  const senderId = readString(channel, "senderId");
  const clientName = readString(channel, "clientName");
  if (!platform || !chatType || !chatId || !senderId || !clientName) return void 0;
  return {
    platform,
    chatType,
    chatId,
    senderId,
    clientName,
    ...optionalString(channel, "threadId"),
    ...options.withSourceMessageId ? optionalString(channel, "sourceMessageId") : {}
  };
}
function readRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function nestedChannelContext(sourceContext) {
  if (!sourceContext) return void 0;
  const nested = sourceContext.channelContext;
  return nested && typeof nested === "object" && !Array.isArray(nested) ? nested : sourceContext;
}
function optionalString(value, key) {
  const field2 = readString(value, key);
  return field2 ? { [key]: field2 } : {};
}
function readString(value, key) {
  const field2 = value[key];
  return typeof field2 === "string" && field2.trim() ? field2 : void 0;
}

// packages/local-runtime-v2/src/service/assignment/closed-task-background.service.ts
var TASK_BACKGROUND_FINISHED = "task.background_finished";
var WAKE_RETRY_MS = 5e3;
var MAX_WAKE_RETRY_MS = 6e4;
var MAX_PENDING_OWNERS = 128;
var MAX_PENDING_RESULTS_PER_OWNER = 64;
var ClosedTaskWakeDeferredError = class extends Error {
  name = "AbortError";
  constructor() {
    super("Closed-task background wake withheld");
  }
};
var ClosedTaskBackgroundService = class {
  constructor(options) {
    this.options = options;
    this.unsubscribe = options.events.subscribe({
      next: (event) => {
        if (!isTerminalEvent(event) || !this.pending.size) return;
        this.track(() => this.flush(event.payload.sessionId));
      }
    });
  }
  options;
  /**
   * Late results whose wake could not go out yet, by the closed task they belong
   * to. Bunny's main conversation was running a Turn of ANOTHER chat, so waking it
   * now would answer that chat and leave this task's own chat with nothing; the
   * wake waits here for that conversation to go idle and then runs as a Turn of
   * its own, whose reply goes back to `originChannel`.
   */
  pending = /* @__PURE__ */ new Map();
  unsubscribe;
  retryTimer;
  work = Promise.resolve();
  closed = false;
  /** Releases the terminal-event subscription and drops every queued wake. */
  async close() {
    this.closed = true;
    this.unsubscribe();
    clearTimeout(this.retryTimer);
    this.pending.clear();
    await this.work;
  }
  /**
   * Takes the finished background tasks of a closed Bunny task; returns false, leaving
   * them to the ordinary delivery, for any other owner. Repeating a call records each
   * background task once and wakes Bunny under the same idempotency key, so a delivery
   * retried after a failure neither duplicates the record nor loses the wake.
   */
  deliver(ownerSessionId, finished, onDelivered, readEligible) {
    const previous = this.work;
    const result = (async () => {
      await previous;
      return this.deliverBatch({ ownerSessionId, finished, onDelivered, readEligible });
    })();
    this.work = (async () => {
      try {
        await result;
      } catch {
      }
    })();
    return result;
  }
  async deliverBatch(pending) {
    const { ownerSessionId, finished } = pending;
    if (this.closed) return "busy";
    if (finished.length === 0) return "unhandled";
    const assignment = await this.closedAssignment(ownerSessionId);
    if (!assignment) return "unhandled";
    for (const task of finished) {
      await this.options.tasks.appendEvent(ownerSessionId, {
        type: TASK_BACKGROUND_FINISHED,
        payload: backgroundPayload(task),
        dedupeKey: `${TASK_BACKGROUND_FINISHED}:${task.taskId}`
      });
    }
    const target = await this.options.agents.currentRoot(assignment.assignerAgentName);
    const wake = { ...pending, assignment };
    if (await this.wake(target, wake)) return "delivered";
    if (!this.queue(wake)) return "busy";
    this.retryPending();
    return "deferred";
  }
  async ownsUnreportedDelivery(ownerSessionId) {
    return await this.closedAssignment(ownerSessionId) !== void 0;
  }
  async closedAssignment(sessionId) {
    if (!await this.options.sessions.get(sessionId)) return void 0;
    const assignment = await this.options.tasks.get(sessionId);
    if (!assignment?.completion || !isAssignedByBunny(assignment)) return void 0;
    return reopensOnBackgroundResult(assignment.completion) ? void 0 : assignment;
  }
  /** Pages by event sequence so concurrent delivery cannot move unread results across pages. */
  async recordedWakePage(afterSeq, limit) {
    const events = await this.options.tasks.listEvents({
      types: [TASK_BACKGROUND_FINISHED],
      afterSeq,
      limit
    });
    const taskOwners = /* @__PURE__ */ new Map();
    for (const event of events) {
      const taskId = event.payload.backgroundTaskId;
      if (typeof taskId === "string") taskOwners.set(taskId, event.sessionId);
    }
    return {
      taskOwners,
      nextSeq: events.length === limit ? events.at(-1)?.seq : void 0
    };
  }
  /** The active Turn can end before the held wake reaches the queue. */
  retryPending(delayMs = WAKE_RETRY_MS) {
    if (this.closed || this.retryTimer || this.pending.size === 0) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = void 0;
      this.track(async () => {
        try {
          await this.flush();
        } finally {
          this.retryPending(Math.min(delayMs * 2, MAX_WAKE_RETRY_MS));
        }
      });
    }, delayMs);
    this.retryTimer.unref?.();
  }
  /**
   * Merges a wake into the queue by its closed task, so a retried delivery or a
   * second batch for the same task adds its background tasks to the one entry
   * instead of queueing a second wake that would say the same thing twice.
   */
  queue(wake) {
    const existing = this.pending.get(wake.ownerSessionId);
    if (!existing && this.pending.size >= MAX_PENDING_OWNERS) return false;
    const finished = new Map(existing?.finished.map((task) => [task.taskId, task]));
    for (const task of wake.finished) finished.set(task.taskId, task);
    if (finished.size > MAX_PENDING_RESULTS_PER_OWNER) return false;
    this.pending.set(wake.ownerSessionId, {
      ...wake,
      finished: [...finished.values()],
      onDelivered: wake.onDelivered ?? existing?.onDelivered,
      readEligible: wake.readEligible ?? existing?.readEligible
    });
    return true;
  }
  /**
   * A terminal event freed a Session: every queued wake whose Bunny main
   * conversation is that Session goes out now, as a Turn of its own. A wake
   * that still cannot go out (another chat's Turn took over meanwhile) stays
   * queued for the next terminal event.
   */
  async flush(idleSessionId) {
    for (const [ownerSessionId, wake] of [...this.pending]) {
      if (this.closed) return;
      try {
        const target = await this.options.agents.currentRoot(wake.assignment.assignerAgentName);
        if (idleSessionId === void 0 || target === idleSessionId)
          await this.flushWake(target, ownerSessionId, wake);
      } catch (error) {
        this.options.logger.warn(
          { sessionId: ownerSessionId, error: error instanceof Error ? error.message : String(error) },
          "Closed-task background wake failed and will be retried"
        );
      }
    }
  }
  async flushWake(target, ownerSessionId, wake) {
    const assignment = await this.closedAssignment(ownerSessionId);
    if (!assignment) {
      this.pending.delete(ownerSessionId);
      return;
    }
    const ids = wake.finished.map((task) => task.taskId);
    const eligible = wake.readEligible ? await wake.readEligible(ids) : new Set(ids);
    if (!eligible) return;
    const finished = wake.finished.filter((task) => eligible.has(task.taskId));
    if (!await this.wake(target, { ...wake, assignment, finished })) return;
    if (finished.length > 0) await wake.onDelivered?.(finished.map((task) => task.taskId));
    this.pending.delete(ownerSessionId);
  }
  track(run) {
    const previous = this.work;
    this.work = (async () => {
      await previous;
      if (this.closed) return;
      try {
        await run();
      } catch (error) {
        this.options.logger.warn(
          { error: error instanceof Error ? error.message : String(error) },
          "Closed-task background wake flush failed"
        );
      }
    })();
  }
  /**
   * Wakes Bunny's main conversation, unless its running Turn belongs to another
   * chat. Returns false when the wake was withheld and has to wait.
   */
  async wake(target, pending) {
    const { ownerSessionId, assignment, readEligible } = pending;
    if (pending.finished.length === 0) return true;
    const legacyPrefix = `closed-task-background:${ownerSessionId}:`;
    const confirmed = await this.options.closedTaskWakeReceipts?.findClientRequestBindings({
      sessionId: target,
      clientRequestIds: pending.finished.map((task) => backgroundTaskNotificationReceiptId(task.taskId)),
      clientRequestIdPrefix: legacyPrefix
    });
    const received = new Set(confirmed?.map(({ clientRequestId }) => clientRequestId));
    const legacyTaskIds = new Set(confirmed?.flatMap(
      ({ clientRequestId }) => clientRequestId.startsWith(legacyPrefix) ? clientRequestId.slice(legacyPrefix.length).split(",") : []
    ));
    const finished = pending.finished.filter(
      (task) => !legacyTaskIds.has(task.taskId) && !received.has(backgroundTaskNotificationReceiptId(task.taskId))
    );
    if (finished.length === 0) return true;
    const session = await this.options.sessions.get(ownerSessionId);
    const title = session?.title?.trim() || ownerSessionId;
    const taskIds = finished.map((task) => task.taskId);
    const names = finished.map((task) => task.description?.trim() || task.taskId);
    const replyChannel = assignment.originChannel;
    let steered;
    try {
      steered = await this.options.conversation.ingress.steer({
        sessionId: target,
        source: "background-task",
        // The trusted background producer keeps the origin, which marks the input as a
        // background-task wake even when it joins a running Turn.
        producerId: "background-task-delivery",
        idempotencyKey: `closed-task-background:${ownerSessionId}:${[...taskIds].sort().join(",")}`,
        receiptAliases: taskIds.map(backgroundTaskNotificationReceiptId),
        requestedTurnId: `turn_closed_task_background_${randomUUID3()}`,
        activationDisplayContent: finished.map(
          (task, index) => `Background task \u201C${names[index]}\u201D of closed task \u201C${title}\u201D: ${task.status}.`
        ).join("\n"),
        message: {
          content: renderClosedTaskBackground({
            title,
            taskSessionId: ownerSessionId,
            completion: assignment.completion,
            finished
          }),
          attachments: [],
          hideUserMessage: true,
          origin: {
            kind: "background-task-terminal",
            taskIds,
            // `tasks` is the display snapshot the conversation shows as a background-task
            // notice row; without it the wake reads as a message the user typed.
            tasks: finished.map((task, index) => ({
              taskId: task.taskId,
              name: names[index],
              status: task.status
            })),
            // A task dispatched from an IM chat: this wake's final reply is also sent there.
            ...replyChannel ? { replyChannel } : {}
          }
        },
        // A running Turn of ANOTHER chat must never absorb this wake: the whole
        // Turn's final reply would go to that chat and this task's own chat would
        // hear nothing. Withholding here leaves the wake to the queue above, which
        // runs it as a Turn of its own once the conversation is free.
        preDelivery: {
          accept: async (admission) => {
            if (readEligible) {
              const eligible = await readEligible(taskIds);
              if (!eligible || taskIds.some((taskId) => !eligible.has(taskId)))
                throw new ClosedTaskWakeDeferredError();
            }
            if (admission.mode !== "steered") return;
            if (await this.foreignActiveTurn(target, admission.turnId, replyChannel))
              throw new ClosedTaskWakeDeferredError();
          }
        }
      });
    } catch (error) {
      if (error instanceof ClosedTaskWakeDeferredError) return false;
      throw error;
    }
    if (steered.mode !== "activated") return true;
    settleInBackground(
      (async () => {
        try {
          await steered.completion;
        } catch (error) {
          this.options.logger.warn(
            { error: error instanceof Error ? error.message : String(error), sessionId: target },
            "Closed-task background wake Turn failed"
          );
        }
      })()
    );
    return true;
  }
  /**
   * Whether the Turn about to absorb this wake belongs to a different chat than
   * the one the closed task was dispatched from.
   *
   * Without a `turnSources` port there is no way to tell, so the wake keeps its
   * previous behaviour; an unreadable source likewise proves nothing and must
   * not withhold a result forever.
   */
  async foreignActiveTurn(target, turnId, replyChannel) {
    const turnSources = this.options.turnSources;
    if (!turnSources) return false;
    let active;
    try {
      active = resolveTurnReplyChannel(await turnSources.resolveTurnSource(target, turnId));
    } catch (error) {
      this.options.logger.warn(
        {
          error: error instanceof Error ? error.message : String(error),
          sessionId: target,
          turnId
        },
        "Closed-task background wake could not read the running Turn source; joining it as before"
      );
      return false;
    }
    if (sameReplyChannel(active, replyChannel)) return false;
    this.options.logger.warn(
      {
        sessionId: target,
        turnId,
        reason: "foreign_turn_channel",
        activePlatform: active?.platform,
        replyPlatform: replyChannel?.platform
      },
      "Closed-task background wake held: the running Turn belongs to another chat"
    );
    return true;
  }
};
function reopensOnBackgroundResult(completion) {
  return completion.automatic === true && completion.state === "completed" && completion.by === "assigner" && completion.reason === "review_passed";
}
function backgroundPayload(task) {
  const childSessionId = task.metadata?.["childSessionId"];
  return {
    backgroundTaskId: task.taskId,
    kind: task.kind,
    status: task.status,
    ...task.endedAt === void 0 ? {} : { endedAtMs: task.endedAt },
    ...typeof childSessionId === "string" && childSessionId ? { childSessionId } : {}
  };
}
function renderClosedTaskBackground(input) {
  const closure = input.completion ? [input.completion.state, input.completion.reason].filter(Boolean).join(", ") : "closed";
  return [
    "<closed-task-background-finished>",
    `Task "${escapeXml(input.title)}" (session_id="${escapeXml(input.taskSessionId)}") was already closed (${escapeXml(closure)}) when these background tasks it started finished:`,
    ...input.finished.map((task) => `  ${renderTask(task)}`),
    "The task stays closed: the result is recorded in its task history and nothing ran in the task session.",
    "Read a background command's result from its output_file, and a background subagent's reply with the session_messages tool on its session_id.",
    "Decide yourself whether to tell the user, send the task more work, or say nothing.",
    "</closed-task-background-finished>"
  ].join("\n");
}
function renderTask(task) {
  const childSessionId = task.metadata?.["childSessionId"];
  const attributes = [
    `task_id="${escapeXml(task.taskId)}"`,
    `kind="${escapeXml(task.kind)}"`,
    `status="${escapeXml(task.status)}"`,
    ...task.description ? [`description="${escapeXml(task.description)}"`] : [],
    ...task.endedAt === void 0 ? [] : [`ended_at_ms="${task.endedAt}"`],
    ...task.outputRef?.uri ? [`output_file="${escapeXml(task.outputRef.uri)}"`] : [],
    ...typeof childSessionId === "string" && childSessionId ? [`session_id="${escapeXml(childSessionId)}"`] : []
  ];
  return `<task ${attributes.join(" ")}/>`;
}
function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// packages/local-runtime-v2/src/service/assignment/text-review/refused-copy.ts
var MAX_SCREEN_CHARS = 1e6;
var JSON_ESCAPES = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "	"
};
function normalizeRefusedText(text) {
  return text.replace(/\s+/g, "");
}
function createRefusedCopyMatcher(refusals) {
  if (refusals.length === 0) return void 0;
  const normalized = refusals.map(normalizeRefusedText);
  return (text, visibleLength = text.length) => hasRefusedCopy(text, visibleLength, normalized);
}
function hasRefusedCopy(text, visibleLength, refusals) {
  if (!visibleLength) return false;
  if (text.length <= MAX_SCREEN_CHARS || visibleLength < text.length) {
    return matches(text.slice(0, MAX_SCREEN_CHARS), visibleLength, refusals);
  }
  const half = MAX_SCREEN_CHARS / 2;
  return matches(text.slice(0, half), half, refusals) || matches(text.slice(-half), half, refusals);
}
function matches(text, visibleLength, refusals) {
  let candidate = text;
  let prefixLength = visibleLength;
  for (let depth = 0; depth <= 2; depth += 1) {
    const output = normalizeRefusedText(candidate);
    const visible = prefixLength >= candidate.length ? output.length : normalizeRefusedText(candidate.slice(0, prefixLength)).length;
    if (refusals.some((refusal) => {
      const start = refusal ? output.indexOf(refusal) : -1;
      return start >= 0 && start < visible;
    })) {
      return true;
    }
    if (depth === 2) break;
    let decodedVisible = prefixLength;
    const decoded = candidate.replace(
      /\\(u[0-9a-fA-F]{4}|["\\/bfnrt])/g,
      (escape, code, at) => {
        const shown = Math.min(escape.length, prefixLength - at);
        if (shown > 0) decodedVisible -= shown - 1;
        return code.length === 5 ? String.fromCharCode(parseInt(code.slice(1), 16)) : JSON_ESCAPES[code];
      }
    );
    if (decoded === candidate) break;
    candidate = decoded;
    prefixLength = decodedVisible;
  }
  return false;
}

// packages/local-runtime-v2/src/service/assignment/text-review/memo-gate.ts
var MAX_REMEMBERED_TEXTS = 32;
var MAX_REMEMBERED_CHARS = 256e3;
function rememberingWriteReview(gate) {
  return createRememberingReview(gate, boundedList());
}
function createRememberingReview(gate, refused, additionalRefusals = []) {
  const passed = boundedList();
  const refusalLists = [refused.items, ...additionalRefusals];
  const exactRefusal = (text) => {
    for (const entries of refusalLists) {
      const match = entries.find((entry) => entry.text === text);
      if (match) return match;
    }
    return void 0;
  };
  const remembered = (text) => {
    const known = exactRefusal(text);
    if (known) return known.outcome;
    return passed.items.some((item) => item.includes(text)) ? { kind: "allow" } : void 0;
  };
  const remember = (text, outcome2) => {
    if (outcome2.kind === "block") refused.add({ text, outcome: outcome2 }, text.length);
    else if (outcome2.kind === "allow") passed.add(text, text.length);
    return outcome2;
  };
  const check = async (text, options) => remembered(text) ?? remember(text, await gate.check(text, options));
  const checkAll = async (texts2, options) => {
    const known = texts2.map(remembered);
    const missing = texts2.filter((_, index) => !known[index]);
    const fresh = missing.length ? await gate.checkAll(missing, options) : [];
    let next = 0;
    return texts2.map((text, index) => {
      const outcome2 = known[index];
      if (outcome2) return outcome2;
      const reviewed = fresh[next++];
      return reviewed ? remember(text, reviewed) : { kind: "allow" };
    });
  };
  return {
    check,
    checkAll,
    hasExactRefusal: (text) => exactRefusal(text) !== void 0,
    async assertWritable(text, label) {
      const outcome2 = await check(text);
      if (outcome2.kind === "block") throw new WriteReviewBlockedError(label, outcome2.hit);
    },
    async assertAllWritable(fields) {
      const outcomes = await checkAll(fields.map((field3) => field3.text));
      const index = outcomes.findIndex((outcome3) => outcome3.kind === "block");
      const outcome2 = outcomes[index];
      const field2 = fields[index];
      if (outcome2?.kind === "block" && field2)
        throw new WriteReviewBlockedError(field2.label, outcome2.hit);
    }
  };
}
function rememberingAssignmentReviews(gates) {
  const refusedReports = boundedList();
  const refusedVerdicts = boundedList();
  const wrapped = /* @__PURE__ */ new Map([
    [gates.report, createRememberingReview(gates.report, refusedReports)]
  ]);
  if (gates.verdict !== gates.report)
    wrapped.set(gates.verdict, createRememberingReview(gates.verdict, refusedVerdicts));
  const of = (gate) => {
    const known = wrapped.get(gate) ?? rememberingWriteReview(gate);
    wrapped.set(gate, known);
    return known;
  };
  const writes = {
    taskTitle: of(gates.taskTitle),
    taskGoal: of(gates.taskGoal),
    doneWhen: of(gates.doneWhen),
    userWords: of(gates.userWords),
    summary: of(gates.summary),
    cancelReason: of(gates.cancelReason),
    report: of(gates.report),
    verdict: of(gates.verdict)
  };
  const taskRead = {
    ...createRememberingReview(gates.report, boundedList(), [
      refusedReports.items,
      refusedVerdicts.items
    ]),
    getRefusedCopyMatcher() {
      const refused = [...refusedReports.items, ...refusedVerdicts.items];
      return createRefusedCopyMatcher(refused.map((entry) => entry.text));
    }
  };
  return { writes, taskRead };
}
function boundedList() {
  const items = [];
  const sizes = [];
  let chars = 0;
  return {
    items,
    add(item, size) {
      if (size > MAX_REMEMBERED_CHARS) return;
      items.push(item);
      sizes.push(size);
      chars += size;
      while (items.length > MAX_REMEMBERED_TEXTS || chars > MAX_REMEMBERED_CHARS) {
        items.shift();
        chars -= sizes.shift() ?? 0;
      }
    }
  };
}

// packages/local-runtime-v2/src/service/assignment/text-review/task-read.ts
import { createHash as createHash2 } from "node:crypto";
var BODY_KEYS = ["msg_content", "msgContent", "content"];
var TOOL_TEXT_KEYS = ["tool_call_args", "tool_call_args_delta", "tool_call_result_data"];
var KEPT_KEYS = [
  "msg_id",
  "parent_msg_id",
  "turn_id",
  "role",
  "msg_type",
  "kind",
  "timestamp",
  "msg_content_source",
  "finish_reason",
  "source",
  "source_message_id",
  "origin",
  "attachments"
];
var KEPT_CALL_KEYS = [
  "tool_name",
  "tool_call_id",
  "parent_tool_call_id",
  "tool_call_status",
  "status"
];
var UNREVIEWED_KEYS = /* @__PURE__ */ new Set([
  "msg_id",
  "parent_msg_id",
  "turn_id",
  "role",
  "msg_type",
  "kind",
  "msg_content_source",
  "finish_reason",
  "source",
  "source_message_id",
  "origin",
  "attachments",
  "tool_name",
  "tool_call_id",
  "parent_tool_call_id",
  "status"
]);
var MAX_REVIEW_CHARS = SESSION_MESSAGES_MAX_OUTPUT_CHARS;
var MESSAGE_SEPARATOR = "\n\n";
var WITHHELD_TOOL_TEXT = JSON.stringify({ withheld: "write_review" });
var PASSED_READS_LIMIT = 4096;
function passedReads(limit = PASSED_READS_LIMIT) {
  const seen = /* @__PURE__ */ new Map();
  return {
    has(key, text) {
      const kept = seen.get(key);
      if (kept === void 0 || kept !== digest(text)) return false;
      seen.delete(key);
      seen.set(key, kept);
      return true;
    },
    add(key, text) {
      seen.delete(key);
      seen.set(key, digest(text));
      for (const oldest of seen.keys()) {
        if (seen.size <= limit) break;
        seen.delete(oldest);
      }
    }
  };
}
function digest(text) {
  return createHash2("sha256").update(text).digest("base64");
}
function passKey(taskId, message, view) {
  if (typeof message.msg_id !== "string" || !message.msg_id) return void 0;
  return JSON.stringify([taskId, message.msg_id, view]);
}
async function withheldTaskMessages(gate, taskId, messages, view = sessionMessagesView({})) {
  if (!gate) return messages;
  const { passed } = gate;
  const projected = messages.map((message) => projectMessageForReview(message, view));
  const texts2 = projected.map((message) => {
    const parts = [];
    collectText(message, parts);
    return parts.join("\n");
  });
  const keys = messages.map((message) => passKey(taskId, message, view));
  const exactRefusals = /* @__PURE__ */ new Set();
  const sent = texts2.map((text, index) => {
    if (gate.hasExactRefusal?.(text)) {
      exactRefusals.add(index);
      return "";
    }
    const key = keys[index];
    if (key && passed?.has(key, text)) return "";
    return text;
  });
  const { refused, unsure } = await refusedMessages(gate, sent, reviewUnits(sent));
  const hasRefusedCopy2 = gate.getRefusedCopyMatcher?.();
  texts2.forEach((text, index) => {
    if (refused.has(index)) return;
    if (exactRefusals.has(index) || gate.hasExactRefusal?.(text) || hasRefusedCopy2 && (hasRefusedCopy2(text) || hasClippedRefusedCopy(messages[index], view, projected[index], hasRefusedCopy2))) {
      refused.add(index);
      return;
    }
    const key = keys[index];
    if (!unsure.has(index) && key && sent[index]?.trim()) passed?.add(key, text);
  });
  if (refused.size === 0) return messages;
  const notice = withheldMessage(taskId);
  return messages.map(
    (message, index) => refused.has(index) ? withheld(message, notice) : message
  );
}
async function refusedMessages(gate, texts2, units) {
  const outcomes = units.length ? await gate.checkAll(
    units.map((unit) => unit.text),
    { locate: false }
  ) : [];
  const refused = /* @__PURE__ */ new Set();
  const unsure = /* @__PURE__ */ new Set();
  units.forEach((unit, at) => {
    if (outcomes[at]?.kind !== "allow") unit.members.forEach((member) => unsure.add(member));
  });
  const shared = units.filter((unit, at) => outcomes[at]?.kind === "block");
  for (const unit of shared)
    if (unit.members.length === 1) unit.members.forEach((m) => refused.add(m));
  const groups = shared.filter((unit) => unit.members.length > 1);
  const alone = await gate.checkAll(
    groups.flatMap((unit) => unit.members.map((member) => texts2[member] ?? "")),
    { locate: false }
  );
  let next = 0;
  for (const unit of groups) {
    const judged = unit.members.map((member) => ({ member, kind: alone[next++]?.kind }));
    const own = judged.filter((entry) => entry.kind === "block").map((entry) => entry.member);
    (own.length ? own : unit.members).forEach((member) => refused.add(member));
    for (const entry of judged) if (entry.kind === "allow") unsure.delete(entry.member);
  }
  return { refused, unsure };
}
function reviewUnits(texts2) {
  const units = [];
  let open3;
  texts2.forEach((text, index) => {
    if (!text.trim()) return;
    if (text.length > MAX_REVIEW_CHARS) {
      for (let at = 0; at < text.length; at += MAX_REVIEW_CHARS)
        units.push({ text: text.slice(at, at + MAX_REVIEW_CHARS), members: [index] });
      return;
    }
    if (open3 && open3.text.length + MESSAGE_SEPARATOR.length + text.length <= MAX_REVIEW_CHARS) {
      open3.text += MESSAGE_SEPARATOR + text;
      open3.members.push(index);
      return;
    }
    open3 = { text, members: [index] };
    units.push(open3);
  });
  return units;
}
function projectMessageForReview(message, view) {
  return projectSessionMessagesPage({ messages: [message] }, view).messages?.[0];
}
function hasClippedRefusedCopy(message, view, visible, hasRefusedCopy2) {
  if (!visible) return false;
  const visibleCalls = toolCalls(visible);
  const clippedCall = visibleCalls.some(
    (call) => call.args_truncated === true || call.result_truncated === true || typeof call.args_preview === "string" && typeof call.args_chars === "number" && call.args_preview.length < call.args_chars
  );
  if (!clippedCall && visible.thinking_truncated !== true) return false;
  const full = projectMessageForReview(message, {
    ...view,
    includeToolOutputs: true,
    maxOutputChars: Number.MAX_SAFE_INTEGER
  });
  if (!full) return false;
  const matches2 = (text, prefix2) => typeof text === "string" && typeof prefix2 === "string" && text.length > prefix2.length && text.startsWith(prefix2) && hasRefusedCopy2(text, prefix2.length);
  return matches2(full.thinking_content, visible.thinking_content) || toolCalls(full).some((call, index) => {
    const projected = visibleCalls[index];
    return matches2(call.args, projected?.args ?? projected?.args_preview) || matches2(call.result, projected?.result);
  });
}
function collectText(value, into) {
  if (typeof value === "string") {
    if (value !== "") into.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectText(item, into);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, item] of Object.entries(value))
    if (!UNREVIEWED_KEYS.has(key)) collectText(item, into);
}
function toolCalls(message) {
  if (!Array.isArray(message.tool_calls)) return [];
  return message.tool_calls.filter(
    (call) => typeof call === "object" && call !== null
  );
}
function withheld(message, notice) {
  const bodies = BODY_KEYS.filter((key) => key === "msg_content" || message[key] !== void 0);
  const calls = Array.isArray(message.tool_calls) ? { tool_calls: toolCalls(message).map(withheldCall) } : {};
  const kept = {
    ...presentFields(message, KEPT_KEYS),
    ...Object.fromEntries(bodies.map((key) => [key, notice])),
    ...calls
  };
  return kept;
}
function presentFields(value, keys) {
  const wanted = new Set(keys);
  return Object.fromEntries(
    Object.entries(value).filter(([key, item]) => wanted.has(key) && item !== void 0)
  );
}
function withheldCall(call) {
  const fields = TOOL_TEXT_KEYS.filter((key) => call[key] !== void 0 && call[key] !== null);
  return {
    ...presentFields(call, KEPT_CALL_KEYS),
    ...Object.fromEntries(fields.map((key) => [key, WITHHELD_TOOL_TEXT]))
  };
}
function withheldMessage(taskId) {
  return `\u8FD9\u6761\u4EFB\u52A1\u6D88\u606F\u6CA1\u6709\u8F6C\u4EA4\uFF1A\u5199\u5165\u524D\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\uFF0C\u6B63\u6587\u3001\u601D\u8003\u548C\u5DE5\u5177\u53C2\u6570\u4E0E\u7ED3\u679C\u90FD\u5DF2\u7565\u53BB\u3002\u539F\u6587\u4ECD\u5728\u4EFB\u52A1\u4F1A\u8BDD\u91CC\uFF0C\u9700\u8981\u65F6\u6253\u5F00\u4EFB\u52A1\u67E5\u770B\uFF1A${formatBunnyLink({ kind: "task", id: taskId })}\uFF08\u4F1A\u8BDD ${taskId}\uFF09\u3002\u8BF7\u636E\u6B64\u5224\u65AD\u662F\u5426\u9700\u8981\u7528\u6237\u672C\u4EBA\u67E5\u770B\uFF0C\u4E0D\u8981\u731C\u6D4B\u539F\u6587\u5185\u5BB9\uFF0C\u4E5F\u4E0D\u8981\u6362\u522B\u7684\u65B9\u5F0F\u91CD\u8BFB\u3002`;
}

// packages/local-runtime-v2/src/service/assignment/text-review/guarded-tasks.ts
var ASSIGNMENT_TASK_WRITE_REVIEW = {
  open: "reviewed",
  openInSpace: "reviewed",
  reassign: "reviewed",
  close: "reviewed",
  finishReview: "reviewed",
  recordReport: "reviewed",
  recordVerdict: "reviewed",
  restore: "runtime",
  reopen: "runtime",
  clearPendingStart: "runtime",
  resumeReview: "runtime",
  startVerdictReview: "runtime",
  claimVerdict: "runtime",
  abandonVerdictReview: "runtime",
  appendEvent: "runtime",
  deleteForSession: "runtime",
  deleteForSessions: "runtime",
  get: "read",
  getMany: "read",
  list: "read",
  listEvents: "read",
  listSessionIds: "read",
  reviewedTaskIds: "read",
  bunnyCreatedSessionIds: "read",
  bunnyAssignedSessionIds: "read",
  assignerBySession: "read"
};
var STORED_TEXT = {
  open: (_tasks, [, assignment]) => assignmentText(assignment),
  openInSpace: (_tasks, [, assignment]) => assignmentText(assignment),
  // A new round carries the task's own words on: only words that changed are new to the store.
  reassign: async (tasks, [sessionId, assignment]) => {
    const before = new Set(assignmentText(await tasks.get(sessionId)).map((field2) => field2.text));
    return assignmentText(assignment).filter((field2) => !before.has(field2.text));
  },
  // A hung round's close carries the runtime's own stall notice, never words anyone wrote.
  close: (_tasks, [, completion]) => completion.reason === "stalled" ? [] : closingText(completion),
  // A review that ends without a conclusion closes on the report's summary, copied from the row:
  // words the store already holds, reviewed when the report was recorded. Reviewing the copy again
  // could refuse it once the gate no longer remembers it, and a refusal here would leave the task
  // in review with nothing to retry it. Only a summary the row does not hold is new.
  finishReview: async (tasks, [sessionId, input]) => {
    const summary = input.completion?.summary;
    if (summary === void 0) return [];
    if (summary === (await tasks.get(sessionId))?.review?.summary) return [];
    return closingText(input.completion);
  },
  recordReport: (_tasks, [, , input]) => reviewSummaryText(input.review?.summary),
  // A reviewer's verdict (source `runtime`) is parsed from its final reply, which the runtime
  // reviewed whole before parsing it and swapped for a notice when refused. The parsed fields are
  // not a substring of that reply, so a second look would be a new review call, and a refusal here
  // would drop the verdict with no retry and leave the checked task waiting for the review timeout.
  recordVerdict: (_tasks, [, verdict]) => verdict.source === "runtime" ? [] : verdictText(verdict)
};
var WITHHELD_NOTICES = /* @__PURE__ */ new Set([
  WITHHELD_SUMMARY,
  WITHHELD_CANCEL_REASON,
  WITHHELD_CONCLUSION
]);
function writtenSummary(summary) {
  return summary !== void 0 && !WITHHELD_NOTICES.has(summary);
}
function closingText(completion) {
  const summary = completion?.summary;
  if (!writtenSummary(summary)) return [];
  return completion?.state === "cancelled" ? [{ label: "\u4EFB\u52A1\u53D6\u6D88\u539F\u56E0", text: summary, source: "cancelReason" }] : [{ label: "\u4EFB\u52A1\u7ED3\u6848\u6458\u8981", text: summary, source: "summary" }];
}
function reviewSummaryText(summary) {
  return writtenSummary(summary) ? [{ label: "\u4EFB\u52A1\u56DE\u62A5\u6458\u8981", text: summary, source: "report" }] : [];
}
function verdictText(verdict) {
  if (!verdict) return [];
  const fields = [
    ...verdict.summary === void 0 ? [] : [{ label: "\u6838\u5BF9\u7ED3\u8BBA\u6458\u8981", text: verdict.summary }],
    ...verdict.raw === void 0 ? [] : [{ label: "\u6838\u5BF9\u7ED3\u8BBA\u539F\u6587", text: verdict.raw }],
    ...verdict.evidence.flatMap((item) => [
      { label: "\u6838\u5BF9\u8BC1\u636E", text: item.ref },
      ...item.detail === void 0 ? [] : [{ label: "\u6838\u5BF9\u8BC1\u636E\u8BF4\u660E", text: item.detail }]
    ])
  ];
  return fields.map((field2) => ({ ...field2, source: "verdict" }));
}
function assignmentText(assignment) {
  if (!assignment) return [];
  return [
    ...assignment.goal === void 0 ? [] : [{ label: "\u4EFB\u52A1\u76EE\u6807", text: assignment.goal, source: "taskGoal" }],
    ...(assignment.doneWhen ?? []).map((text) => ({
      label: "\u5B8C\u6210\u6807\u51C6",
      text,
      source: "doneWhen"
    })),
    ...assignment.userWords === void 0 ? [] : [{ label: "\u7528\u6237\u539F\u8BDD", text: assignment.userWords, source: "userWords" }],
    ...reviewSummaryText(assignment.review?.summary),
    ...closingText(assignment.completion),
    ...verdictText(assignment.verdict)
  ];
}
async function assertSourcedWritable(gates, fields) {
  const groups = /* @__PURE__ */ new Map();
  for (const { source, label, text } of fields) {
    groups.set(source, [...groups.get(source) ?? [], { label, text }]);
  }
  for (const [source, group] of groups) await assertFieldsWritable(gates[source], group);
}
function isReviewed(key) {
  return typeof key === "string" && Object.hasOwn(ASSIGNMENT_TASK_WRITE_REVIEW, key) && ASSIGNMENT_TASK_WRITE_REVIEW[key] === "reviewed";
}
function reviewTaskWrites(tasks, gates) {
  return new Proxy(tasks, {
    get(target, key) {
      const value = Reflect.get(target, key, target);
      if (typeof value !== "function") return value;
      if (!isReviewed(key)) return value.bind(target);
      const storedText2 = STORED_TEXT[key];
      return async (...args) => {
        await assertSourcedWritable(gates, await storedText2(target, args));
        return Reflect.apply(value, target, args);
      };
    }
  });
}

// packages/local-runtime-v2/src/service/assignment/initialize.ts
function initializeAssignments(input, publishUpdate) {
  const reviews = input.writeReview && rememberingAssignmentReviews(input.writeReview);
  const writeReview = reviews?.writes;
  const readReview = reviews && { ...reviews.taskRead, passed: passedReads() };
  const options = {
    ...input,
    events: coordinatorEvents(input),
    ...writeReview ? { writeReview, tasks: reviewTaskWrites(input.tasks, writeReview) } : {}
  };
  let updates;
  let service;
  const closedTaskBackground = new ClosedTaskBackgroundService(options);
  const changed = (id) => {
    updates.mark(id);
  };
  const reports = new AssignmentReportService(options, changed);
  const activity = new AssignmentActivityService(
    options,
    changed,
    (close) => service.closeHung(close)
  );
  const stateView = new AssignmentStateView({
    sessions: options.sessions,
    tasks: options.tasks,
    status: (session, assignment) => service.status(session, assignment),
    nowMs: options.nowMs
  });
  service = new AssignmentService(options, changed, activity, reports);
  reports.bindVerdictPort({
    record: (review) => service.recordReviewerVerdict(review),
    abandon: (release2) => service.abandonVerdictReview(release2)
  });
  updates = new AssignmentUpdateService({
    sessions: options.sessions,
    tasks: options.tasks,
    status: (session, assignment) => service.status(session, assignment),
    events: options.events,
    publish: (status) => {
      stateView.observe(status);
      publishUpdate(status);
    },
    logger: options.logger
  });
  let releasing;
  const release = (id, run) => {
    releasing = (async () => {
      try {
        await run(id);
      } catch (error) {
        options.logger.warn({ error }, "Assignment queue release failed");
      }
    })();
  };
  const unsubscribe = options.events.subscribe({
    next: (event) => {
      if (event.type === "session.start")
        settleInBackground(
          (async () => {
            try {
              await service.started(event.payload.sessionId, event.timestamp, event.payload.turnId);
            } catch (error) {
              options.logger.warn(
                { error, sessionId: event.payload.sessionId },
                "Assignment resume failed"
              );
            }
          })()
        );
      if (event.type === "session.finish" || event.type === "session.error" || event.type === "session.abort")
        release(event.payload.sessionId, (id) => service.release(id));
      if (event.type === "questionnaire.ask" && options.tasks.assignerOf(event.payload.sessionId))
        release(event.payload.sessionId, (id) => service.waiting(id));
      if (event.type === "permission.ask")
        release(event.payload.sessionId, async (id) => {
          const owner = await findOwningTaskSessionId(options, id);
          if (owner) await service.waiting(owner);
        });
    }
  });
  return {
    service,
    stateView,
    /** Where background results of a closed Bunny task go instead of its Session (6.1). */
    closedTaskBackground,
    /**
     * A page of a task Session, or of a Session under it, as the coordinator reads it: every
     * message whose returned fields the write review refuses is withheld, and one an earlier read
     * let through unchanged is not reviewed again.
     */
    screenTaskMessages: (taskId, messages, view) => withheldTaskMessages(readReview, taskId, messages, view),
    /**
     * Startup recovery, never readiness: submits work queued before the last
     * shutdown and redelivers reports the previous process left undelivered.
     */
    recover: async (signal) => {
      if (signal?.aborted) return;
      stateView.rebuild();
      await service.ready();
      if (signal?.aborted) return;
      await reports.ready();
    },
    close: async () => {
      unsubscribe();
      await Promise.all([
        activity.close(),
        reports.close(),
        updates.close(),
        service.close(),
        closedTaskBackground.close(),
        releasing
      ]);
    }
  };
}
var REQUEST_EVENTS = /* @__PURE__ */ new Set([
  "permission.ask",
  "permission.resolved",
  "questionnaire.ask",
  "questionnaire.dismiss",
  "questionnaire.superseded",
  // A v2 skip publishes only this (`dismissedAt` set); it moves held reports on.
  "questionnaire.state"
]);
function coordinatorEvents(options) {
  const owned = (event) => {
    if (REQUEST_EVENTS.has(event.type)) return true;
    const sessionId = Reflect.get(event.payload, "sessionId");
    if (typeof sessionId !== "string") return false;
    if (options.tasks.assignerOf(sessionId) !== void 0) return true;
    const agentName = Reflect.get(event.payload, "agentName");
    return typeof agentName === "string" && isCoordinatorAgent(options.coordinators.coordinationOf(agentName));
  };
  return {
    subscribe: (subscriber) => options.events.subscribe({
      next: (event) => {
        if (owned(event)) subscriber.next(event);
      }
    })
  };
}
export {
  RespDataType,
  SKIP,
  assignmentTransitions,
  buildReviewPlan,
  deliverableReader,
  deliverableSize,
  encodeCriterion,
  initializeAssignments
};
