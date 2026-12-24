// packages/agent-modules/context-manager/src/count-tokens-body.ts
var CJK_RE = /[\u{3000}-\u{303F}\u{3040}-\u{30FF}\u{3400}-\u{4DBF}\u{4E00}-\u{9FFF}\u{F900}-\u{FAFF}\u{FF00}-\u{FFEF}\u{AC00}-\u{D7AF}\u{20000}-\u{2FA1F}]/u;
function estimateCharsToTokensCjkAware(text) {
  if (!text) return 0;
  let cjk = 0;
  let other = 0;
  for (const ch of text) {
    if (CJK_RE.test(ch)) cjk += 1;
    else other += 1;
  }
  return cjk + Math.ceil(other / 4);
}

// packages/local-runtime-v2/src/service/session-system/messages/search-index/tokenizer.ts
var TOKENIZER_FORMAT = "v2";
var PROBE_TEXT = "我在南京市工作";
var TOKEN_RUN = /[\p{L}\p{N}\p{M}]+/gu;
var CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
var HAN_WORD = /^\p{Script=Han}{2,}$/u;
function isCjkCharacter(character) {
  return CJK.test(character);
}
function createIntlSegmenter() {
  if (typeof Intl.Segmenter !== "function") return void 0;
  return new Intl.Segmenter("zh", { granularity: "word" });
}
function createSearchTokenizer(createSegmenter = createIntlSegmenter, icuVersion = process.versions.icu ?? "unknown") {
  const segmenter = probeSegmenter(createSegmenter);
  const words = segmenter ? `icu-${icuVersion}` : "none";
  return {
    version: `${TOKENIZER_FORMAT};words=${words};chars=1`,
    segmentsWords: segmenter !== void 0,
    words: (text) => segmenter ? wordTokens(segmenter, text) : [],
    chars: charTokens
  };
}
var defaultTokenizer;
function defaultSearchTokenizer() {
  defaultTokenizer ??= createSearchTokenizer();
  return defaultTokenizer;
}
function probeSegmenter(create) {
  try {
    const segmenter = create();
    if (!segmenter) return void 0;
    for (const { segment } of segmenter.segment(PROBE_TEXT)) {
      if (HAN_WORD.test(segment)) return segmenter;
    }
  } catch {
  }
  return void 0;
}
function wordTokens(segmenter, text) {
  const tokens = [];
  for (const { segment, index, isWordLike } of segmenter.segment(text)) {
    if (isWordLike === false) continue;
    for (const match of segment.matchAll(TOKEN_RUN)) {
      const start = index + (match.index ?? 0);
      tokens.push({ text: match[0].toLowerCase(), start, end: start + match[0].length });
    }
  }
  return tokens;
}
function charTokens(text) {
  const tokens = [];
  for (const match of text.matchAll(TOKEN_RUN)) {
    splitRun(match[0], match.index ?? 0, tokens);
  }
  return tokens;
}
function splitRun(run, offset, tokens) {
  let pending = -1;
  let position = 0;
  const flush = (end) => {
    if (pending < 0) return;
    tokens.push({
      text: run.slice(pending, end).toLowerCase(),
      start: offset + pending,
      end: offset + end
    });
    pending = -1;
  };
  for (const character of run) {
    if (isCjkCharacter(character)) {
      flush(position);
      tokens.push({
        text: character,
        start: offset + position,
        end: offset + position + character.length
      });
    } else if (pending < 0) {
      pending = position;
    }
    position += character.length;
  }
  flush(position);
}

// packages/shared/src/bunny-task-report.ts
var TASK_REPORT_OPEN = "<task-report>";
var TASK_REPORT_CLOSE = "</task-report>";
var TASK_REPORT_FIELDS = {
  task: "任务：",
  sessionId: "会话 ID：",
  link: "任务链接：",
  initiator: "发起：",
  status: "状态：",
  userWords: "用户原话：",
  /**
   * Reports written before the report was thinned carried the task description here; new
   * reports leave it in the task session. Kept so the search index can still read old ones.
   */
  goal: "任务说明：",
  criteria: "完成标准：",
  finalReply: "最终回复：",
  files: "交付的文件：",
  deliverables: "交付物：",
  evidence: "证据：",
  unlabeled: "未标角色："
};
var TASK_REPORT_PATTERN = new RegExp(`${TASK_REPORT_OPEN}([\\s\\S]*?)${TASK_REPORT_CLOSE}`, "gu");
var SESSION_ID_IN_TEXT = new RegExp(`${TASK_REPORT_FIELDS.sessionId}([^）)\\s]+)`, "u");
var SESSION_FIELD = `，${TASK_REPORT_FIELDS.sessionId}`;
var LOCATION_CLOSE = "）";
var HEADER_ID = new RegExp(`${SESSION_FIELD}([^${LOCATION_CLOSE}\\s]+)${LOCATION_CLOSE}(?=\\r?\\n|$)`, "u");

// packages/local-runtime-v2/src/service/coordinator-text/contracts.ts
var BUNNY_MEMORY_TAG = "bunny-memory";
var REPORT_TITLE = new RegExp(`^${TASK_REPORT_FIELDS.task}(.+?)（`, "mu");
var REPORT_STATUS = new RegExp(`^${TASK_REPORT_FIELDS.status}(.+)$`, "mu");
var LEGACY_TASK_REPORT_GOAL_FIELD = "目标：";
var GOAL_FIELDS = [TASK_REPORT_FIELDS.goal, LEGACY_TASK_REPORT_GOAL_FIELD];

// packages/local-runtime-v2/src/service/coordinator-text/initialize.ts
function bunnyMemoryBlock(updated, lines) {
  return [`<${BUNNY_MEMORY_TAG} updated="${updated}">`, ...lines, `</${BUNNY_MEMORY_TAG}>`].join(
    "\n"
  );
}

// packages/local-runtime-v2/src/service/coordinator-text/state-block.ts
function recallPointerLine(pointer) {
  return `- [${pointer.messageId}] ${pointer.time} ${pointer.snippet}`;
}
function memoryInjectionLine(entry) {
  return `- ${entry.content}${entry.example ? ` 例：${entry.example}` : ""}（${entry.basis}${entry.repeated ? "，多次" : ""}）`;
}
function memoryInjectionGroup(type, lines) {
  return `${type}
${lines.join("\n")}`;
}
var MEMORY_INJECTION_TAIL = "这里只有已经确认的条目；还没确认的条目、细节和出处在 memory/memory.md 和 memory/daily/YYYY/MM/DD.md，需要时用 grep 和 read 查。";

// packages/local-runtime-v2/src/service/coordinator-text/memory-model.ts
function memoryFormatError(diskName, reason) {
  return `记忆文件 memory/${diskName} 格式不对：${reason}`;
}
var MEMORY_STATE_BROKEN = "Bunny 的记忆状态文件 .memory-state.json 损坏了，暂时记不住新内容。请打开 Bunny 设置 > 记忆，点“修复记忆”旁的“修复”，会按 memory/memory.md 重建，记忆内容不变。";
var META_EXAMPLE = "“  依据：用户原话 · 出处：mvs_main/msg_1 · 支持 1 次 · 状态：有效 · 首次 2026-10-20 · 更新 2026-10-20”";
var ENTRY_EXAMPLE = "“- [m-12] 回复先给结论”";
var FORGOTTEN_ENTRY_EXAMPLE = "“- [m-02] 会议纪要发到群里”";
var FORGOTTEN_SOURCE_EXAMPLE = "“  出处：mvs_main/msg_1 · 删除于 2026-10-31”";
function quote(line) {
  return `“${line.length > 40 ? `${line.slice(0, 40)}…` : line}”`;
}
function entryAt(line, id) {
  return `第 ${line} 行的记忆 [${id}] `;
}
function lineAt(line, text) {
  return `第 ${line} 行${quote(text)}`;
}
var MAIN_MEMORY_ERROR = {
  noType: (line, id, types) => `${entryAt(line, id)}上面没有分类标题。请在它上面加一行分类标题，如“## 倾向”；分类只能是 ${types}。`,
  noMeta: (line, id) => `${entryAt(line, id)}缺少“依据”行。请在这条记忆下面加一行：${META_EXAMPLE}。`,
  badBasis: (line, id) => `${entryAt(line, id)}的依据不对：“依据：”后面只能写 用户原话、用户确认 或 AI 推断。`,
  noStatus: (line, id) => `${entryAt(line, id)}缺少状态：请在依据行里写上“状态：有效”，状态只能是 有效、待整理 或 待确认。`,
  noSource: (line, id) => `${entryAt(line, id)}缺少来源：请在依据行里写上“出处：会话 ID/消息 ID”，如“出处：mvs_main/msg_1”。`,
  duplicateId: (line, id) => `${entryAt(line, id)}的编号和前面的记忆重复。每条记忆的编号要唯一，请换一个没用过的编号。`,
  noId: (line, text) => `${lineAt(line, text)}缺少编号。每条记忆以“- [m-编号] 内容”开头，如${ENTRY_EXAMPLE}，编号用没用过的数字。`,
  orphan: (line, text) => `${lineAt(line, text)}不属于任何一条记忆。每条记忆以“- [m-编号] 内容”开头；请把这一行并入某条记忆，或者删掉。`,
  secondExample: (line, text, id) => `${lineAt(line, text)}：记忆 [${id}] 已经有一行“例：”，每条记忆最多一行例子。`,
  secondMeta: (line, text, id) => `${lineAt(line, text)}：记忆 [${id}] 已经有一行“依据：”，请删掉多出来的一行。`,
  badLine: (line, text) => `${lineAt(line, text)}不是记忆的格式。一条记忆只有三种行：“- [m-编号] 内容”、可选的“例：……”和“依据：……”；请改成其中一种，或者删掉。`,
  badType: (line, text, types) => `第 ${line} 行的分类${quote(text)}不认识。分类只能是 ${types}。`
};
var FORGOTTEN_MEMORY_ERROR = {
  noSource: (line, id) => `${entryAt(line, id)}缺少“出处”行。请在它下面加一行：${FORGOTTEN_SOURCE_EXAMPLE}。`,
  badSource: (line, id) => `${entryAt(line, id)}缺少来源：请在“出处：”后面写上会话 ID/消息 ID，如“出处：mvs_main/msg_1”。`,
  badStart: (line, text) => `${lineAt(line, text)}的开头不对。每条删除的记忆以“- [m-编号] 内容”开头，如${FORGOTTEN_ENTRY_EXAMPLE}，下一行写${FORGOTTEN_SOURCE_EXAMPLE}；请改成这个格式，或者整行删掉。`,
  orphan: (line, text, title) => `${lineAt(line, text)}不属于任何一条删除的记忆。这个文件只有标题“${title}”和一条条删除的记忆，每条以“- [m-编号] 内容”开头；请把这一行并入某一条，或者删掉。`,
  badLine: (line, text) => `${lineAt(line, text)}不是这个文件的格式。一条删除的记忆只有两行：“- [m-编号] 内容”和下一行的“出处：……”；请改成其中一种，或者删掉。`,
  secondSource: (line, text, id) => `${lineAt(line, text)}：记忆 [${id}] 已经有一行“出处：”，请删掉多出来的一行。`
};
var DAILY_MEMORY_ERROR = {
  badTitle: (date) => `第 1 行应该是“# ${date}”，即这份记录的日期。`,
  badStart: (line, text) => `${lineAt(line, text)}的开头不对。每条记录以“- [d-月日-序号] 分类 · 依据 · 状态”开头，如“- [d-1021-01] 做法 · 用户原话 · 待观察”。`,
  badType: (line, id, type) => `第 ${line} 行的记录 [${id}] 分类${quote(type)}不对：分类只能是 画像、倾向、做法 或 去处。`,
  badBasis: (line, id, basis) => `第 ${line} 行的记录 [${id}] 依据${quote(basis)}不对：依据只能是 用户原话、用户确认 或 AI 推断，后面不加说明。`,
  badStatus: (line, id, status) => `第 ${line} 行的记录 [${id}] 状态${quote(status)}不对：日报的状态只能是 待观察、支持 m-xx、反对 m-xx、已晋升 m-xx 或 不再成立。“有效”“待整理”“待确认”是主记忆条目的状态，日报不用。`,
  duplicateId: (line, id) => `第 ${line} 行的记录 [${id}] 编号重复，请换一个没用过的序号。`,
  missingFields: (line, id, fields) => `第 ${line} 行的记录 [${id}] 缺少${fields.map((field) => `“${field}”`).join("、")}行。每条记录下面要有“现象：”“触发：”“期待：”“出处：”四行，每行前面空两格。`,
  noSource: (line, id) => `第 ${line} 行的记录 [${id}] 缺少来源：请在“出处：”后面写上会话 ID/消息 ID，如“出处：mvs_main/msg_1”。`
};
function memoryEntryTooLarge(input) {
  return `记忆 [${input.id}] 单条就有 ${input.tokens} token，超过主记忆的上限 ${input.limit} token，这次没有写入。请把它缩短到 ${input.limit} token 以内再写。`;
}
var MEMORY_FILE_ERROR = {
  notMemory: "这不是 Bunny 的记忆文件。记忆目录里只有 memory.md、forgotten.md 和 daily/年/月/日.md。",
  tooLarge: "文件超过 2 MB，请删掉一些内容再保存。"
};

// packages/local-runtime-v2/src/service/session-system/messages/search-index/search.ts
var HALF_LIFE_MS = 30 * 864e5;
function snippetAround(body, center, limit) {
  const characters = Array.from(body);
  const centerIndex = Array.from(body.slice(0, center)).length;
  const room = limit - 2;
  const start = Math.max(0, Math.min(centerIndex - Math.floor(room / 2), characters.length - room));
  const end = Math.min(characters.length, start + room);
  const text = characters.slice(start, end).join("").replace(/\s+/gu, " ").trim();
  return `${start > 0 ? "…" : ""}${text}${end < characters.length ? "…" : ""}`;
}
function formatMessageTime(ms) {
  const date = new Date(ms);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// desk:messages
var findTermMessages = (db, query) => db.findTermMessages(query);
var indexedMessageTime = (db) => db.beforeMs;

// packages/harness/src/agent-host/execution/turn-state-layer/state-delta-message.ts
var RECALL_POINTERS_HEADING = "可能相关的早前对话";
var RECALL_POINTERS_HEADER = `${RECALL_POINTERS_HEADING}（每条只是截断的摘录，通常不含结论；要回答、引用或复述，必须先用 conversation_read 读原文）：`;
var RECALL_POINTERS_TAG = "bunny-recall";
var RECALL_POINTERS_OPEN = `<${RECALL_POINTERS_TAG}>`;
var RECALL_POINTERS_CLOSE = `</${RECALL_POINTERS_TAG}>`;

// packages/shared/src/agent-avatar.ts
var BUNNY_AGENT_NAME = "bunny";

// packages/shared/src/local-runtime-paths.ts
import path from "node:path";
function resolveBunnyHomeDir(dataDir) {
  return path.join(resolveDataDir(dataDir), BUNNY_AGENT_NAME);
}
var BUNNY_DATABASE_RELATIVE_PATH = path.join(BUNNY_AGENT_NAME, "data", "bunny.sqlite");
function resolveDataDir(dataDir) {
  return typeof dataDir === "function" ? dataDir() : dataDir;
}

// packages/local-runtime-v2/src/service/memory-system/contracts.ts
var GLOBAL_SCOPE_KEY = "global";

// packages/local-runtime-v2/src/service/memory-system/secret-redactor.ts
var SECRET_PATTERNS = [
  /\b(?:sk|ak)-[A-Za-z0-9_-]{16,}\b/gu,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}\b/giu,
  /\b((?:api[_-]?key|access[_-]?token|password)\s*[:=]\s*)[^\s,;]+/giu
];
var REDACTION_MARK = "[REDACTED]";
function redactMemorySecrets(content) {
  let hitCount = 0;
  let redacted = content;
  for (const pattern of SECRET_PATTERNS) {
    redacted = redacted.replace(pattern, (...args) => {
      hitCount += 1;
      const prefix = typeof args[1] === "string" ? args[1] : "";
      return `${prefix}${REDACTION_MARK}`;
    });
  }
  return { content: redacted, hitCount };
}

// packages/local-runtime-v2/src/service/memory-system/policies/scope-mutation.ts
var MemoryScopeMutationCoordinator = class {
  locks = /* @__PURE__ */ new Map();
  wakeSink;
  async withScopeMutation(scopeKey, operation, options) {
    while (this.locks.has(scopeKey)) {
      await this.locks.get(scopeKey);
    }
    let release;
    const barrier = new Promise((resolve2) => {
      release = resolve2;
    });
    this.locks.set(scopeKey, barrier);
    try {
      const result = await operation();
      if (options?.requestWakeOnComplete && this.wakeSink) {
        this.wakeSink();
      }
      return result;
    } finally {
      this.locks.delete(scopeKey);
      release();
    }
  }
  bindWakeSink(wake) {
    this.wakeSink = wake;
  }
};

// packages/local-runtime-v2/src/service/bunny/conversation-search/precheck.ts
var MAX_TERMS = 12;
var MAX_POINTERS = 3;
var RARE_MAX_MESSAGES = 5;
var VERY_RARE_MAX_MESSAGES = 2;
var POINTER_TOKEN_BUDGET = 400;
var POINTER_SNIPPET_CHARS = 120;
var RECALL_CUES = /之前|上次|那天|说过|定的|还记得/u;
var TASK_ID = /\b(?:tsk|mvs|ses|task)[_-][A-Za-z0-9_-]{3,}\b/giu;
var PATH = /(?:[A-Za-z]:)?(?:[\w.-]+[\\/])+[\w.-]+/gu;
var FILE_NAME = /\b[\w-]+\.[A-Za-z][A-Za-z0-9]{0,7}\b/gu;
var VERSION = /\bv?\d+(?:\.\d+){1,3}(?:-[\w.]+)?\b/giu;
var NUMBER = /\b\d{3,}\b/gu;
var IDENTIFIER = /\b[A-Za-z][A-Za-z0-9]*(?:[-_][A-Za-z0-9]+)+\b|\b[a-z]+[A-Z][A-Za-z0-9]*\b/gu;
var ASCII_WORD = /\b[A-Za-z]{4,}\b/gu;
var HAN_WORD2 = /^\p{Script=Han}{2,}$/u;
var HAN_RUN = /\p{Script=Han}{2,}/gu;
var COMMON_WORDS = /* @__PURE__ */ new Set([
  "之前",
  "上次",
  "那天",
  "说过",
  "定的",
  "还记得",
  "记得",
  "我们",
  "你们",
  "他们",
  "这个",
  "那个",
  "什么",
  "怎么",
  "怎么样",
  "为什么",
  "可以",
  "一下",
  "现在",
  "今天",
  "明天",
  "昨天",
  "还是",
  "就是",
  "已经",
  "没有",
  "因为",
  "所以",
  "但是",
  "如果",
  "然后",
  "时候",
  "一个",
  "这样",
  "那样",
  "问题",
  "东西",
  "知道",
  "觉得",
  "需要",
  "看看",
  "一起",
  "帮我",
  "那里",
  "这里"
]);
var COMMON_ASCII = /* @__PURE__ */ new Set(["this", "that", "with", "from", "have", "what", "when", "please"]);
function precheckConversation(db, input, tokenizer = defaultSearchTokenizer()) {
  let extracted = 0;
  try {
    const terms = extractTerms(input.userText, tokenizer);
    extracted = terms.length;
    return lookUp(db, input, terms, tokenizer);
  } catch {
    return {
      pointers: [],
      trace: { extractedTerms: extracted, rareTerms: 0, trusted: false, pointers: 0, failed: true }
    };
  }
}
function renderPrecheckPointers(pointers) {
  if (pointers.length === 0) return "";
  return [RECALL_POINTERS_HEADER, ...pointers.map(recallPointerLine)].join("\n");
}
function extractTerms(text, tokenizer) {
  const terms = /* @__PURE__ */ new Map();
  const add = (value, kind) => {
    const key = value.toLowerCase();
    if (!terms.has(key) && terms.size < MAX_TERMS) terms.set(key, { text: value, kind });
  };
  let rest = text;
  for (const pattern of [TASK_ID, PATH, FILE_NAME, VERSION, NUMBER, IDENTIFIER]) {
    for (const match of rest.matchAll(pattern)) add(match[0], "entity");
    rest = rest.replace(pattern, " ");
  }
  for (const match of rest.matchAll(ASCII_WORD)) {
    if (!COMMON_ASCII.has(match[0].toLowerCase())) add(match[0], "word");
  }
  for (const word of chineseWords(rest, tokenizer)) add(word, "word");
  return [...terms.values()];
}
function chineseWords(text, tokenizer) {
  const words = tokenizer.segmentsWords ? tokenizer.words(text).map((token) => token.text) : [...text.matchAll(HAN_RUN)].flatMap((match) => bigrams(match[0]));
  return words.filter((word) => HAN_WORD2.test(word) && !COMMON_WORDS.has(word));
}
function bigrams(run) {
  const characters = Array.from(run);
  return characters.slice(0, -1).map((character, index) => character + characters[index + 1]);
}
function lookUp(db, input, terms, tokenizer) {
  const front = new Set(input.frontContextMessageIds);
  const candidates = /* @__PURE__ */ new Map();
  const matches = earlierMatches(db, input, tokenizer);
  let rareTerms = 0;
  for (const term of terms) {
    const messages = matches(term);
    if (messages.length === 0 || messages.length > RARE_MAX_MESSAGES) continue;
    rareTerms += 1;
    const isVeryRare = term.kind === "entity" && messages.length <= VERY_RARE_MAX_MESSAGES;
    for (const message of messages) {
      if (front.has(message.messageId)) continue;
      const candidate = candidates.get(message.messageId) ?? { message, terms: [] };
      candidate.terms.push(isVeryRare ? { ...term, kind: "entity" } : { ...term, kind: "word" });
      candidates.set(message.messageId, candidate);
    }
  }
  const cue = RECALL_CUES.test(input.userText);
  const trusted = [...candidates.values()].filter((candidate) => isTrusted(candidate, cue)).sort(
    (left, right) => right.terms.length - left.terms.length || right.message.createdAtMs - left.message.createdAtMs
  ).slice(0, MAX_POINTERS);
  const pointers = fitPointers(trusted);
  return {
    pointers,
    trace: {
      extractedTerms: terms.length,
      rareTerms,
      trusted: trusted.length > 0,
      pointers: pointers.length
    }
  };
}
function earlierMatches(db, input, tokenizer) {
  const beforeMs = indexedMessageTime(db, input.sessionId, input.currentMessageIds ?? []);
  return (term) => findTermMessages(db, {
    sessionId: input.sessionId,
    term: term.text,
    limit: RARE_MAX_MESSAGES + 1,
    ...beforeMs === void 0 ? {} : { beforeMs },
    tokenizer
  });
}
function isTrusted(candidate, cue) {
  if (candidate.terms.some((term) => term.kind === "entity")) return true;
  return candidate.terms.length >= (cue ? 1 : 2);
}
function fitPointers(candidates) {
  for (let limit = POINTER_SNIPPET_CHARS; ; limit -= 10) {
    const pointers = pointersWithin(candidates, limit);
    if (estimateCharsToTokensCjkAware(renderPrecheckPointers(pointers)) <= POINTER_TOKEN_BUDGET || limit <= 20)
      return pointers;
  }
}
function pointersWithin(candidates, limit) {
  return candidates.map(({ message, terms }) => ({
    messageId: message.messageId,
    time: formatMessageTime(message.createdAtMs),
    snippet: oneLine(message.body, firstTermOffset(message.body, terms), limit)
  }));
}
function oneLine(body, center, limit) {
  const snippet = snippetAround(body, center, limit).replace(/\s+/gu, " ");
  const total = Array.from(body).length;
  return total > limit ? `${snippet}（原文 ${total} 字）` : snippet;
}
function firstTermOffset(body, terms) {
  const lower = body.toLowerCase();
  const offsets = terms.map((term) => lower.indexOf(term.text.toLowerCase())).filter((offset) => offset >= 0);
  return offsets.length ? Math.min(...offsets) : 0;
}

// packages/local-runtime-v2/src/service/bunny/memory/file-store.ts
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

// packages/local-runtime-v2/src/service/bunny/memory/disk-layout.ts
var MAIN_MEMORY_DISK_NAME = "memory.md";
var ARCHIVE_DISK_NAME = "archived.md";
var BUNNY_MAIN_MEMORY_PATH = `memory/${MAIN_MEMORY_DISK_NAME}`;
var DISK_DAILY = /^daily\/(\d{4})\/(\d{2})\/(\d{2})\.md$/u;
var LOGICAL_DAILY = /^daily\/(\d{4})-(\d{2})-(\d{2})\.md$/u;
function memoryDiskName(logical) {
  if (logical === "MEMORY.md") return MAIN_MEMORY_DISK_NAME;
  const daily = LOGICAL_DAILY.exec(logical);
  if (daily) return `daily/${daily[1]}/${daily[2]}/${daily[3]}.md`;
  return logical;
}
function memoryLogicalName(disk) {
  if (disk === MAIN_MEMORY_DISK_NAME) return "MEMORY.md";
  if (disk === "forgotten.md") return disk;
  const daily = DISK_DAILY.exec(disk);
  return daily ? `daily/${daily[1]}-${daily[2]}-${daily[3]}.md` : void 0;
}
function isDailyDirectory(disk) {
  return disk === "daily" || /^daily\/\d{4}(?:\/\d{2})?$/u.test(disk);
}

// packages/local-runtime-v2/src/service/bunny/memory/format.ts
import { countTokens } from "gpt-tokenizer/encoding/o200k_base";

// packages/local-runtime-v2/src/service/bunny/memory/contracts.ts
var MEMORY_TYPES = ["画像", "倾向", "做法", "去处"];

// packages/local-runtime-v2/src/service/bunny/memory/format.ts
var MAX_MEMORY_TOKENS = 5e3;
var EMPTY_MEMORY = "# Bunny 记得的事\n";
var EMPTY_FORGOTTEN = "# 用户删除的记忆\n";
var isMemoryFile = (name) => name === "MEMORY.md" || name === "forgotten.md" || /^daily\/\d{4}-\d{2}-\d{2}\.md$/u.test(name);
var dateKey = (ms) => {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
var sourcesIn = (text) => [
  ...new Set(text.match(/mvs_[\w-]+\/[\w-]+/gu) ?? [])
];
var oneLine2 = (text) => text.replace(/[\r\n]+/gu, " ").trim();
var TYPE_LIST = MEMORY_TYPES.map((value) => `## ${value}`).join("、");
function memoryTokens(text) {
  return countTokens(text, { disallowedSpecial: /* @__PURE__ */ new Set() });
}
var overMemoryLimit = (text) => memoryTokens(text) > MAX_MEMORY_TOKENS;
var entryTokens = (entry) => memoryTokens(serializeMemory([entry]));
function oldestFirst(entries) {
  const date = (a, b) => Number(a.updated > b.updated) - Number(a.updated < b.updated);
  return [...entries].sort((a, b) => date(a, b) || Number(a.id.slice(2)) - Number(b.id.slice(2)));
}
function fitMemory(entries) {
  const evicted = [];
  const queue = oldestFirst(entries);
  let kept = [...entries];
  while (kept.length && overMemoryLimit(serializeMemory(kept))) {
    const oldest = queue.shift();
    evicted.push(oldest);
    kept = kept.filter((entry) => entry !== oldest);
  }
  return { kept, evicted };
}
function parseMemory(text) {
  if (!text.trim()) return [];
  const entries = [];
  let type;
  let current;
  let currentLine = 0;
  const flush = () => {
    if (!current) return;
    const id = current.id;
    const meta = current.meta;
    if (!type) throw new Error(MAIN_MEMORY_ERROR.noType(currentLine, id, TYPE_LIST));
    if (!meta) throw new Error(MAIN_MEMORY_ERROR.noMeta(currentLine, id));
    const basis = meta.match(/^依据：(用户原话|用户确认|AI 推断)/u)?.[1];
    if (!basis) throw new Error(MAIN_MEMORY_ERROR.badBasis(currentLine, id));
    const status = meta.match(/状态：(有效|待整理|待确认)/u)?.[1];
    if (!status) throw new Error(MAIN_MEMORY_ERROR.noStatus(currentLine, id));
    const sources = sourcesIn(meta);
    if (!sources.length) throw new Error(MAIN_MEMORY_ERROR.noSource(currentLine, id));
    if (entries.some((entry) => entry.id === id))
      throw new Error(MAIN_MEMORY_ERROR.duplicateId(currentLine, id));
    entries.push({
      ...current,
      type,
      basis,
      status,
      sources,
      first: meta.match(/首次 ([\d-]+)/u)?.[1] ?? "",
      updated: meta.match(/更新 ([\d-]+)/u)?.[1] ?? ""
    });
    current = void 0;
  };
  const continuation = (line, number) => {
    if (line.startsWith("- ")) throw new Error(MAIN_MEMORY_ERROR.noId(number, line));
    if (!current) throw new Error(MAIN_MEMORY_ERROR.orphan(number, line));
    if (line.startsWith("例：")) {
      if (current.example !== void 0)
        throw new Error(MAIN_MEMORY_ERROR.secondExample(number, line, current.id));
      current.example = line.slice(2);
    } else if (line.startsWith("依据：")) {
      if (current.meta !== void 0)
        throw new Error(MAIN_MEMORY_ERROR.secondMeta(number, line, current.id));
      current.meta = line;
    } else {
      throw new Error(MAIN_MEMORY_ERROR.badLine(number, line));
    }
  };
  for (const [index, raw] of text.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    const number = index + 1;
    if (!line || line === EMPTY_MEMORY.trim()) continue;
    if (line.startsWith("## ")) {
      flush();
      type = MEMORY_TYPES.find((value) => line === `## ${value}`);
      if (!type) throw new Error(MAIN_MEMORY_ERROR.badType(number, line, TYPE_LIST));
    } else if (/^- \[m-\d+\] .+/u.test(line)) {
      flush();
      const match = line.match(/^- \[(m-\d+)\] (.+)$/u);
      current = { id: match[1], content: match[2] };
      currentLine = number;
    } else continuation(line, number);
  }
  flush();
  return entries;
}
function serializeMemory(entries) {
  return EMPTY_MEMORY + MEMORY_TYPES.map((type) => {
    const group = entries.filter((entry) => entry.type === type);
    if (!group.length) return "";
    const records = group.map(
      (entry) => [
        `- [${entry.id}] ${oneLine2(entry.content)}
`,
        entry.example ? `  例：${oneLine2(entry.example)}
` : "",
        `  依据：${entry.basis} · 出处：${entry.sources.join("；")} · 支持 ${entry.sources.length} 次 · 状态：${entry.status} · 首次 ${entry.first} · 更新 ${entry.updated}
`
      ].join("")
    ).join("");
    return `
## ${type}
${records}`;
  }).join("");
}
var EMPTY_ARCHIVE = "# 超出上限移出的记忆\n";
function appendArchive(archive, entries, atMs) {
  const at = new Date(atMs);
  const time = `${dateKey(atMs)} ${[at.getHours(), at.getMinutes(), at.getSeconds()].map((value) => String(value).padStart(2, "0")).join(":")}`;
  const records = entries.map((entry) => {
    const lines = serializeMemory([entry]).split("\n");
    const own = lines.slice(lines.findIndex((line) => line.startsWith("- [")));
    return `${own.join("\n").trimEnd()}
  分类：${entry.type} · 移出于 ${time}
`;
  });
  return `${(archive || EMPTY_ARCHIVE).trimEnd()}

${records.join("")}`;
}
function archivedEntryNumbers(archive) {
  return [...archive.matchAll(/^- \[m-(\d+)\] /gmu)].map((match) => Number(match[1]));
}
var BunnyMemoryFormatError = class extends Error {
  constructor(file, cause) {
    super(
      memoryFormatError(
        memoryDiskName(file),
        cause instanceof Error ? cause.message : String(cause)
      ),
      { cause }
    );
    this.file = file;
    this.name = "BunnyMemoryFormatError";
  }
  file;
};
function validateFiles(files) {
  for (const [name, text] of Object.entries(files)) {
    try {
      if (!isMemoryFile(name)) throw new Error(MEMORY_FILE_ERROR.notMemory);
      if (Buffer.byteLength(text) > 2 * 1024 * 1024) throw new Error(MEMORY_FILE_ERROR.tooLarge);
      if (name === "MEMORY.md") parseMemory(text);
      if (name === "forgotten.md") parseForgotten(text);
      if (name.startsWith("daily/")) validateDaily(name, text);
    } catch (error) {
      throw new BunnyMemoryFormatError(name, error);
    }
  }
}
function parseForgotten(text) {
  const rules = [];
  let current;
  const flush = () => {
    if (!current) return;
    if (current.source === void 0)
      throw new Error(FORGOTTEN_MEMORY_ERROR.noSource(current.line, current.id));
    const sources = sourcesIn(current.source);
    if (!sources.length)
      throw new Error(FORGOTTEN_MEMORY_ERROR.badSource(current.line, current.id));
    rules.push({
      id: current.id,
      content: current.content,
      sources,
      deletedOn: current.source.match(/删除于 (\d{4}-\d{2}-\d{2})/u)?.[1] ?? ""
    });
    current = void 0;
  };
  for (const [index, raw] of text.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    if (!line || line === EMPTY_FORGOTTEN.trim()) continue;
    const number = index + 1;
    const entry = line.match(/^- \[(m-\d+)\] (.+)$/u);
    if (entry) {
      flush();
      current = { id: entry[1], content: entry[2], line: number };
    } else if (line.startsWith("- "))
      throw new Error(FORGOTTEN_MEMORY_ERROR.badStart(number, line));
    else if (!current)
      throw new Error(FORGOTTEN_MEMORY_ERROR.orphan(number, line, EMPTY_FORGOTTEN.trim()));
    else if (!line.startsWith("出处："))
      throw new Error(FORGOTTEN_MEMORY_ERROR.badLine(number, line));
    else if (current.source !== void 0)
      throw new Error(FORGOTTEN_MEMORY_ERROR.secondSource(number, line, current.id));
    else current.source = line;
  }
  flush();
  return rules;
}
function serializeForgotten(rules) {
  if (!rules.length) return EMPTY_FORGOTTEN;
  const entries = rules.map(
    (rule) => `- [${rule.id}] ${oneLine2(rule.content)}
  出处：${rule.sources.join("；")}${rule.deletedOn ? ` · 删除于 ${rule.deletedOn}` : ""}
`
  );
  return `${EMPTY_FORGOTTEN}
${entries.join("")}`;
}
var DAILY_HEADER = /^- \[(d-\d{4}-\d+)\] (画像|倾向|做法|去处) · (用户原话|用户确认|AI ?推断) · (待观察|(?:支持|反对|已晋升) m-\d+|不再成立)/u;
var DAILY_FIELDS = ["现象：", "触发：", "期待：", "出处："];
function dailyHeaderError(line, header) {
  const parts = /^- \[(d-\d{4}-\d+)\] (.*)$/u.exec(header);
  if (!parts) return DAILY_MEMORY_ERROR.badStart(line, header);
  const id = parts[1];
  const [type = "", basis = "", status = ""] = parts[2].split(" · ");
  if (!MEMORY_TYPES.includes(type))
    return DAILY_MEMORY_ERROR.badType(line, id, type);
  if (!/^(?:用户原话|用户确认|AI ?推断)$/u.test(basis))
    return DAILY_MEMORY_ERROR.badBasis(line, id, basis);
  if (!/^(?:待观察|(?:支持|反对|已晋升) m-\d+|不再成立)/u.test(status))
    return DAILY_MEMORY_ERROR.badStatus(line, id, status);
  return DAILY_MEMORY_ERROR.badStart(line, header);
}
function validateDaily(name, text) {
  const date = name.slice(6, -3);
  if (!text.startsWith(`# ${date}
`)) throw new Error(DAILY_MEMORY_ERROR.badTitle(date));
  const ids = /* @__PURE__ */ new Set();
  let offset = 0;
  for (const [index, block] of text.split(/(?=^- \[d-)/mu).entries()) {
    const line = text.slice(0, offset).split("\n").length;
    offset += block.length;
    if (index === 0) continue;
    const record = block.split("\n## 整理记录")[0];
    const id = record.match(DAILY_HEADER)?.[1];
    if (!id) throw new Error(dailyHeaderError(line, record.split("\n")[0]));
    if (ids.has(id)) throw new Error(DAILY_MEMORY_ERROR.duplicateId(line, id));
    const missing = DAILY_FIELDS.filter((field) => !record.includes(`  ${field}`));
    if (missing.length) throw new Error(DAILY_MEMORY_ERROR.missingFields(line, id, missing));
    if (!sourcesIn(record).length) throw new Error(DAILY_MEMORY_ERROR.noSource(line, id));
    ids.add(id);
  }
}
function appendDaily(files, date, record) {
  const name = `daily/${date}.md`;
  const current = files[name] ?? `# ${date}

## 记录
`;
  const index = current.indexOf("\n## 整理记录");
  files[name] = index < 0 ? `${current.trimEnd()}
${record}
` : `${current.slice(0, index).trimEnd()}
${record}
${current.slice(index)}`;
}
function memoryInjection(all) {
  let entries = all.filter((entry) => entry.status === "有效");
  const queue = oldestFirst(entries);
  let block = renderInjection(entries);
  while (block && overMemoryLimit(block)) {
    const oldest = queue.shift();
    entries = entries.filter((entry) => entry !== oldest);
    block = renderInjection(entries);
  }
  return block;
}
function renderInjection(entries) {
  if (!entries.length) return "";
  const groups = [];
  for (const type of ["做法", "画像", "倾向", "去处"]) {
    const lines = entries.filter((value) => value.type === type).map(
      (entry) => memoryInjectionLine({
        content: entry.content,
        ...entry.example ? { example: entry.example } : {},
        basis: entry.basis,
        repeated: entry.sources.length > 1
      })
    );
    if (lines.length) groups.push(memoryInjectionGroup(type, lines));
  }
  const content = groups.join("\n").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
  const updated = entries.map((entry) => entry.updated).sort().at(-1)?.replace(/[^\d-]/gu, "") ?? "";
  return bunnyMemoryBlock(updated, [content, MEMORY_INJECTION_TAIL]);
}

// packages/local-runtime-v2/src/service/bunny/memory/validation.ts
var BunnyMemoryRuleError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "BunnyMemoryRuleError";
  }
};
var BunnyMemoryEntryTooLargeError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "BunnyMemoryEntryTooLargeError";
  }
};
var BunnyMemoryChangedError = class extends Error {
  constructor() {
    super("Bunny memory changed during processing");
    this.name = "BunnyMemoryChangedError";
  }
};
var BunnyMemoryStateError = class extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = "BunnyMemoryStateError";
  }
};
function assertEntriesFit(before, after) {
  for (const entry of after) {
    const old = before.find((value) => value.id === entry.id);
    if (old && JSON.stringify(old) === JSON.stringify(entry)) continue;
    const tokens = entryTokens(entry);
    if (tokens > MAX_MEMORY_TOKENS)
      throw new BunnyMemoryEntryTooLargeError(
        memoryEntryTooLarge({ id: entry.id, tokens, limit: MAX_MEMORY_TOKENS })
      );
  }
}

// packages/local-runtime-v2/src/service/bunny/memory/file-store.ts
var initialState = () => ({
  baseline: EMPTY_MEMORY,
  highWater: 0,
  lastLintMs: 0,
  manualEdits: ""
});
var STATE_FILE = ".memory-state.json";
function parseState(text) {
  const value = JSON.parse(text);
  if (typeof value !== "object" || value === null) throw new Error("Invalid memory state shape");
  const state = value;
  const valid = typeof state.baseline === "string" && typeof state.manualEdits === "string" && Number.isSafeInteger(state.highWater) && Number.isSafeInteger(state.lastLintMs) && ["undefined", "string"].includes(typeof state.idleJobId);
  if (!valid) throw new Error("Invalid memory state shape");
  return value;
}
function usedEntryNumber(main, forgotten, archive) {
  let rules;
  try {
    rules = parseForgotten(forgotten);
  } catch {
    rules = [...forgotten.matchAll(/^[ \t]*- \[(m-\d+)\] /gmu)].map((match) => ({ id: match[1] }));
  }
  return Math.max(
    0,
    ...[...parseMemory(main), ...rules].map((entry) => Number(entry.id.slice(2))),
    ...archivedEntryNumbers(archive)
  );
}
var fileDigest = (files) => createHash("sha256").update(JSON.stringify(Object.entries(files).sort())).digest("hex");
function validateRemember(input, hasEntry) {
  if (!input.content?.trim() || !hasEntry && !input.type || !input.basis)
    throw new Error("content, type (add), and basis are required");
}
async function assertNotSymlink(path2) {
  if ((await lstat(path2)).isSymbolicLink()) throw new Error("Memory symlink rejected");
}
var isForgotten = (content, forgotten) => parseForgotten(forgotten).some((rule) => oneLine2(rule.content) === oneLine2(content));
function assertNotForgotten(content, forgotten) {
  if (isForgotten(content, forgotten))
    throw new Error("Remove the forgotten rule before remembering this content again");
}
function withoutForgottenRules(forgotten, restored) {
  return serializeForgotten(
    parseForgotten(forgotten).filter((rule) => !restored.has(oneLine2(rule.content)))
  );
}
function bunnyMemoryRoot(dataDir) {
  return join(resolveBunnyHomeDir(dataDir), "memory");
}
var BunnyMemoryFileStore = class {
  constructor(dataDir, nowMs = Date.now, warn = () => void 0) {
    this.dataDir = dataDir;
    this.nowMs = nowMs;
    this.warn = warn;
    this.root = bunnyMemoryRoot(dataDir);
  }
  dataDir;
  nowMs;
  warn;
  root;
  lock = new MemoryScopeMutationCoordinator();
  withLock(run) {
    return this.lock.withScopeMutation(GLOBAL_SCOPE_KEY, run);
  }
  async initialize() {
    await mkdir(dirname(this.root), { recursive: true });
    await assertNotSymlink(dirname(this.root));
    try {
      await assertNotSymlink(this.root);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      try {
        await rename(`${this.root}.previous`, this.root);
      } catch (recovery) {
        if (recovery.code !== "ENOENT") throw recovery;
      }
    }
    await mkdir(this.root, { recursive: true });
    await assertNotSymlink(this.root);
    await mkdir(join(this.root, "daily"), { recursive: true });
    if ((await lstat(join(this.root, "daily"))).isSymbolicLink())
      throw new Error("Memory symlink rejected");
    await this.createMissingFiles();
  }
  /** Creates the empty main memory and forget list when they are missing. */
  async createMissingFiles() {
    const initial = { "forgotten.md": EMPTY_FORGOTTEN, [MAIN_MEMORY_DISK_NAME]: EMPTY_MEMORY };
    for (const [name, content] of Object.entries(initial)) {
      try {
        await writeFile(join(this.root, name), content, { flag: "wx" });
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
    }
  }
  /** Memory files by logical name. */
  async read() {
    await this.initialize();
    const files = {};
    for (const disk of await this.memoryDiskFiles(""))
      files[memoryLogicalName(disk)] = await readFile(join(this.root, disk), "utf8");
    validateFiles(files);
    return files;
  }
  /** Disk paths of memory files below `prefix`, descending only into daily directories. */
  async memoryDiskFiles(prefix) {
    if ((await lstat(join(this.root, prefix))).isSymbolicLink())
      throw new Error("Memory symlink rejected");
    const found = [];
    for (const entry of await readdir(join(this.root, prefix), { withFileTypes: true })) {
      const name = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) throw new Error("Memory symlink rejected");
      if (entry.isDirectory() && isDailyDirectory(name))
        found.push(...await this.memoryDiskFiles(name));
      else if (entry.isFile() && memoryLogicalName(name)) found.push(name);
    }
    return found;
  }
  async state() {
    let text;
    try {
      text = await readFile(join(resolveBunnyHomeDir(this.dataDir), STATE_FILE), "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return initialState();
      throw error;
    }
    try {
      return parseState(text);
    } catch (error) {
      throw new BunnyMemoryStateError(MEMORY_STATE_BROKEN, error);
    }
  }
  /**
   * Settings-save repair of a damaged state file: the damaged bytes are kept in
   * `memory-invalid/`, and the state restarts from the memory on disk. A valid
   * MEMORY.md becomes the baseline, so the save that follows is still labeled
   * against it; otherwise the saved MEMORY.md is. IDs stay unique because the
   * high-water mark covers every ID in use, including forget rules.
   */
  async repairDamagedState(saving) {
    try {
      await this.state();
      return;
    } catch (error) {
      if (!(error instanceof BunnyMemoryStateError)) throw error;
    }
    const path2 = join(resolveBunnyHomeDir(this.dataDir), STATE_FILE);
    const dir = join(dirname(this.root), "memory-invalid");
    await mkdir(dir, { recursive: true });
    await assertNotSymlink(dir);
    await assertNotSymlink(path2);
    await writeFile(join(dir, `${this.nowMs()}-${STATE_FILE}`), await readFile(path2));
    let files;
    try {
      files = await this.read();
    } catch (error) {
      if (!(error instanceof BunnyMemoryFormatError)) throw error;
    }
    const baseline = files?.["MEMORY.md"] ?? (saving.name === "MEMORY.md" ? saving.content : EMPTY_MEMORY);
    const forgotten = files?.["forgotten.md"] ?? await this.readForgottenText();
    const highWater = usedEntryNumber(baseline, forgotten, await this.readArchive());
    await this.saveState({ ...initialState(), baseline, highWater });
  }
  /** Entries the limit moved out of the main memory, as text; empty before the first eviction. */
  async readArchive() {
    const path2 = join(this.root, ARCHIVE_DISK_NAME);
    try {
      await assertNotSymlink(path2);
      return await readFile(path2, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return "";
      throw error;
    }
  }
  /** The raw forget rules of an otherwise invalid memory, for the ID high-water mark only. */
  async readForgottenText() {
    try {
      return await readFile(join(this.root, "forgotten.md"), "utf8");
    } catch {
      return "";
    }
  }
  async saveState(state) {
    const path2 = join(resolveBunnyHomeDir(this.dataDir), STATE_FILE);
    const temp = `${path2}.${randomUUID()}`;
    await writeFile(temp, JSON.stringify(state));
    await rename(temp, path2);
  }
  async reconcile(origin = "direct") {
    const files = await this.read();
    const observedDigest = fileDigest(files);
    const state = await this.state();
    if (files["MEMORY.md"] === state.baseline) return files;
    const before = parseMemory(state.baseline);
    const parsed = parseMemory(files["MEMORY.md"]);
    const { entries, restored } = this.absorbEdits(
      { before, parsed, forgotten: files["forgotten.md"] },
      state,
      origin
    );
    const deleted = before.filter(
      (old) => !parsed.some((current) => current.id === old.id || current.content === old.content)
    );
    if (deleted.length) files["forgotten.md"] = this.withForgotten(files["forgotten.md"], deleted);
    if (restored.size)
      files["forgotten.md"] = withoutForgottenRules(files["forgotten.md"], restored);
    files["MEMORY.md"] = serializeMemory(entries);
    await this.publish(files, observedDigest, state);
    return files;
  }
  /** Keeps unchanged entries, drops direct resurrections and labels every edit by origin. */
  absorbEdits(edit, state, origin) {
    const { before, parsed, forgotten } = edit;
    const restored = /* @__PURE__ */ new Set();
    let lastNumber = Math.max(state.highWater, ...parsed.map((entry) => Number(entry.id.slice(2))));
    const entries = [];
    for (const entry of parsed) {
      const previous = before.find((old) => old.id === entry.id);
      if (previous?.content === entry.content && previous.example === entry.example) {
        entries.push(entry);
        continue;
      }
      if (isForgotten(entry.content, forgotten)) {
        if (origin !== "settings") continue;
        restored.add(oneLine2(entry.content));
      }
      if (!previous && Number(entry.id.slice(2)) <= state.highWater)
        entry.id = `m-${String(++lastNumber).padStart(2, "0")}`;
      this.labelEdit(entry, state, origin);
      entries.push(entry);
    }
    return { entries, restored };
  }
  labelEdit(entry, state, origin) {
    entry.updated = dateKey(this.nowMs());
    if (origin === "settings") {
      entry.basis = "用户确认";
      state.manualEdits += `
${JSON.stringify(entry)}`;
    } else {
      entry.basis = "AI 推断";
      entry.status = "待确认";
    }
  }
  /**
   * Publishes checked files. A main memory over the limit loses its oldest entries first, after
   * the writer's own checks passed (spec 3.2): they go to the archive with the time they left,
   * and `files` holds the published main memory afterwards.
   */
  async publish(files, expectedDigest, state) {
    validateFiles(files);
    const nextState = state ?? await this.state();
    const previousIds = new Set(parseMemory(nextState.baseline).map((entry) => entry.id));
    const written = parseMemory(files["MEMORY.md"]);
    if (written.some(
      (entry) => !previousIds.has(entry.id) && Number(entry.id.slice(2)) <= nextState.highWater
    ))
      throw new BunnyMemoryRuleError("Memory IDs cannot be reused");
    if (fileDigest(await this.read()) !== expectedDigest) throw new BunnyMemoryChangedError();
    const fitted = fitWritten(files["MEMORY.md"], written);
    files["MEMORY.md"] = fitted.text;
    const archive = await this.readArchive();
    const next = `${this.root}.next-${randomUUID()}`;
    const backup = `${this.root}.previous`;
    let published = false;
    await mkdir(join(next, "daily"), { recursive: true });
    try {
      for (const [name, text] of Object.entries(files)) {
        const path2 = join(next, memoryDiskName(name));
        await mkdir(dirname(path2), { recursive: true });
        await writeFile(path2, text);
      }
      await this.writeArchive(next, archive, fitted.evicted);
      if (fileDigest(await this.read()) !== expectedDigest) throw new BunnyMemoryChangedError();
      await rm(backup, { recursive: true, force: true });
      await rename(this.root, backup);
      try {
        await rename(next, this.root);
        published = true;
      } catch (error) {
        await rename(backup, this.root);
        throw error;
      }
      nextState.baseline = files["MEMORY.md"] ?? EMPTY_MEMORY;
      nextState.highWater = Math.max(
        nextState.highWater,
        ...written.map((entry) => Number(entry.id.slice(2)))
      );
      await this.saveState(nextState);
    } finally {
      await rm(next, { recursive: true, force: true });
      if (published) await rm(backup, { recursive: true, force: true });
    }
  }
  /** The archive is not a memory file: it is carried over, and grows only by evictions. */
  async writeArchive(dir, archive, evicted) {
    if (!archive && !evicted.length) return;
    await writeFile(
      join(dir, ARCHIVE_DISK_NAME),
      evicted.length ? appendArchive(archive, evicted, this.nowMs()) : archive
    );
  }
  /**
   * Runs a replacement of the memory directory (Bunny reset, restore from a backup) under the
   * store lock. A restored main memory over the limit is evicted like any other write; a
   * replacement that left no main memory, or an unreadable one, is left as it is.
   */
  withReplacement(run) {
    return this.withLock(async () => {
      const result = await run();
      try {
        await lstat(join(this.root, MAIN_MEMORY_DISK_NAME));
      } catch (error) {
        if (error.code === "ENOENT") return result;
        throw error;
      }
      try {
        const files = await this.reconcile();
        if (overMemoryLimit(files["MEMORY.md"])) await this.publish(files, fileDigest(files));
      } catch (error) {
        this.warn(error);
      }
      return result;
    });
  }
  /** The forget list with these main-memory entries added, deleted today. */
  withForgotten(forgotten, entries) {
    const deletedOn = dateKey(this.nowMs());
    return serializeForgotten([
      ...parseForgotten(forgotten),
      ...entries.map(({ id, content, sources }) => ({ id, content, sources, deletedOn }))
    ]);
  }
  /**
   * Prompt assembly degrades to no memory instead of failing every Bunny turn;
   * `unreadable` hears when that happened.
   */
  async renderBunnyMemory(unreadable) {
    try {
      return await this.withLock(
        async () => memoryInjection(parseMemory((await this.reconcile())["MEMORY.md"]))
      );
    } catch (error) {
      this.warn(error);
      unreadable?.(error);
      return "";
    }
  }
  /** Reconciles valid files; reports invalid content as undefined so a repair can proceed. */
  async reconcileIfValid(origin) {
    try {
      return await this.reconcile(origin);
    } catch (error) {
      if (error instanceof BunnyMemoryFormatError) return void 0;
      throw error;
    }
  }
  /** Keeps the bytes a repair replaces, outside the published memory directory. */
  async keepInvalidFile(name) {
    const disk = memoryDiskName(name);
    const path2 = join(this.root, disk);
    let text;
    try {
      await assertNotSymlink(path2);
      text = await readFile(path2, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    try {
      validateFiles({ [name]: text });
      return;
    } catch (error) {
      if (!(error instanceof BunnyMemoryFormatError)) throw error;
    }
    const dir = join(dirname(this.root), "memory-invalid");
    await mkdir(dir, { recursive: true });
    await assertNotSymlink(dir);
    await writeFile(join(dir, `${this.nowMs()}-${disk.replaceAll("/", "-")}`), text);
  }
  async remember(input, source) {
    return this.withLock(async () => {
      const files = await this.reconcile();
      const digest = fileDigest(files);
      const entries = parseMemory(files["MEMORY.md"]);
      const date = dateKey(this.nowMs());
      let entry = entries.find((value) => value.id === input.entry_id);
      if (input.action !== "add" && !entry) throw new Error("Memory entry not found");
      if (input.action === "forget") {
        files["forgotten.md"] = this.withForgotten(files["forgotten.md"], [entry]);
        entries.splice(entries.indexOf(entry), 1);
      } else {
        validateRemember(input, Boolean(entry));
        assertNotForgotten(input.content, files["forgotten.md"]);
        const duplicate = entries.find(
          (value) => value.id !== entry?.id && value.content === oneLine2(input.content)
        );
        if (duplicate) return { entry: duplicate, duplicate: true };
        if (input.action === "add") {
          const state = await this.state();
          entry = {
            id: `m-${String(state.highWater + 1).padStart(2, "0")}`,
            type: input.type,
            content: "",
            basis: input.basis,
            sources: [],
            status: "有效",
            first: date,
            updated: date
          };
          entries.push(entry);
        }
        entry.content = oneLine2(input.content);
        entry.example = input.example === void 0 ? entry.example : oneLine2(input.example);
        entry.basis = input.basis;
        entry.status = "有效";
        entry.updated = date;
        entry.sources = [.../* @__PURE__ */ new Set([...entry.sources, source])];
        const daily = files[`daily/${date}.md`] ?? "";
        const nextId = Math.max(
          0,
          ...[...daily.matchAll(/\[d-\d{4}-(\d+)\]/gu)].map((match) => Number(match[1]))
        ) + 1;
        appendDaily(
          files,
          date,
          `- [d-${date.slice(5).replace("-", "")}-${String(nextId).padStart(2, "0")}] ${entry.type} · ${entry.basis} · 支持 ${entry.id}
  现象：${oneLine2(input.quote ?? input.content)}
  触发：用户在主对话明确要求记忆或纠正。
  期待：${entry.content}
  出处：${source} · 记录于 ${date}`
        );
      }
      assertEntriesFit(parseMemory(files["MEMORY.md"]), entries);
      files["MEMORY.md"] = serializeMemory(entries);
      await this.publish(files, digest);
      return { entry };
    });
  }
  /** Workspace's existing revision check remains inside this mutation barrier. */
  async editFile(absolutePath, content, save) {
    const disk = await memoryRelativePath(this.root, absolutePath);
    const name = disk === void 0 ? void 0 : memoryLogicalName(disk);
    if (!name) return save();
    return this.withLock(async () => {
      validateFiles({ [name]: content });
      await this.repairDamagedState({ name, content });
      const files = await this.reconcileIfValid("direct");
      validateFiles(files ? { ...files, [name]: content } : { [name]: content });
      assertSavedEntriesFit(name, content, files);
      if (!files) await this.keepInvalidFile(name);
      const result = await save();
      const reconciled = await this.reconcileIfValid("settings");
      if (!reconciled) return result;
      if (typeof result === "object" && result !== null && "ok" in result && result.ok === true && "revision" in result)
        return {
          ...result,
          revision: `sha256:${createHash("sha256").update(reconciled[name]).digest("hex")}`
        };
      return result;
    });
  }
  /** Entries of the main memory, for Bunny's daily stock. */
  async entryCount() {
    return parseMemory((await this.read())["MEMORY.md"] ?? "").length;
  }
  async lintState() {
    return this.state();
  }
  async nextEntryNumber() {
    return (await this.state()).highWater + 1;
  }
  async idleJobId() {
    return (await this.state()).idleJobId;
  }
  async setIdleJobId(idleJobId) {
    await this.saveState({ ...await this.state(), idleJobId });
  }
  async markLint() {
    const state = await this.state();
    await this.saveState({ ...state, lastLintMs: this.nowMs(), manualEdits: "" });
  }
  async createWorkDir(files) {
    const work = join(dirname(this.root), `.memory-work-${randomUUID()}`);
    await mkdir(join(work, "daily"), { recursive: true });
    for (const [name, text] of Object.entries(files)) await writeFile(join(work, name), text);
    return work;
  }
};
function assertSavedEntriesFit(name, content, files) {
  if (name !== "MEMORY.md") return;
  assertEntriesFit(files ? parseMemory(files["MEMORY.md"]) : [], parseMemory(content));
}
function fitWritten(text, written) {
  if (!overMemoryLimit(text)) return { text, evicted: [] };
  const { kept, evicted } = fitMemory(written);
  return { text: serializeMemory(kept), evicted };
}
async function memoryRelativePath(root, target) {
  const [realRoot, realTarget] = await Promise.all([
    existingRealPath(root),
    existingRealPath(target)
  ]);
  const name = relative(realRoot, realTarget);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) return void 0;
  return name.split(sep).join("/");
}
async function existingRealPath(target) {
  const absolute = resolve(target);
  try {
    return await realpath(absolute);
  } catch {
    const parent = dirname(absolute);
    return parent === absolute ? absolute : join(await existingRealPath(parent), basename(absolute));
  }
}
export {
  BunnyMemoryFileStore,
  estimateCharsToTokensCjkAware,
  parseMemory,
  precheckConversation,
  redactMemorySecrets
};
