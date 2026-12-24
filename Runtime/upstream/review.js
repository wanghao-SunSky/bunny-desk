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
function matchDeliverable(file, delivered) {
  const name = file.trim().replace(/\\/g, "/");
  const exact = delivered.find((path) => path.replace(/\\/g, "/") === name);
  if (exact) return exact;
  const suffix = delivered.filter((path) => path.replace(/\\/g, "/").endsWith(`/${name}`));
  if (suffix.length === 1) return suffix[0];
  const named = delivered.filter((path) => basename(path) === basename(name));
  return named.length === 1 ? named[0] : void 0;
}
function errorCode(error) {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : void 0;
}
function deliverableReader(workspaceDir) {
  return async (path) => {
    const file = isAbsolute(path) ? path : resolve(workspaceDir, path);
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
  return async (path) => {
    try {
      const info = await stat(isAbsolute(path) ? path : resolve(workspaceDir, path));
      return info.isFile() ? info.size : void 0;
    } catch {
      return void 0;
    }
  };
}
function megabytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function uncheckedDetail(file, path, result) {
  if (path === void 0) return `\u4EA4\u4ED8\u6587\u4EF6\u91CC\u6CA1\u6709 ${file}\uFF0C\u65E0\u6CD5\u673A\u5668\u68C0\u67E5`;
  if (!result) return `\u4EA4\u4ED8\u6587\u4EF6 ${path} \u5DF2\u4E0D\u5728\u78C1\u76D8\u4E0A\uFF0C\u65E0\u6CD5\u673A\u5668\u68C0\u67E5`;
  if (result.unreadable === "too_large")
    return `\u4EA4\u4ED8\u6587\u4EF6 ${path} \u6709 ${megabytes(result.bytes ?? 0)}\uFF0C\u8D85\u8FC7\u673A\u5668\u68C0\u67E5\u4E0A\u9650 ${megabytes(MAX_CHECK_BYTES)}\uFF0C\u672A\u505A\u673A\u5668\u68C0\u67E5`;
  return `\u8BFB\u53D6\u4EA4\u4ED8\u6587\u4EF6 ${path} \u5931\u8D25\uFF08${result.error ?? "\u672A\u77E5\u9519\u8BEF"}\uFF09\uFF0C\u65E0\u6CD5\u673A\u5668\u68C0\u67E5`;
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
async function runDoneChecks(criteria, delivered, read) {
  const results = [];
  for (const raw of criteria) {
    const { text, check } = parseCriterion(raw);
    if (!check) continue;
    const path = matchDeliverable(check.file, delivered);
    const content = path === void 0 ? void 0 : await read(path);
    if (check.kind === "file_exists" && content !== void 0) {
      results.push({ criterion: text, check, passed: true, detail: "" });
      continue;
    }
    if (typeof content !== "string") {
      const detail2 = uncheckedDetail(check.file, path, content);
      results.push({ criterion: text, check, passed: false, unchecked: true, detail: detail2 });
      continue;
    }
    const detail = outcome(check, content);
    results.push({ criterion: text, check, passed: detail === "", detail });
  }
  return results;
}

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
  const read = input.read;
  const size = input.size ?? (async (path) => {
    const content = await read(path);
    return typeof content === "string" ? Buffer.byteLength(content, "utf8") : content?.bytes;
  });
  let totalBytes = 0;
  for (const path of files) totalBytes += await size(path) ?? 0;
  const checks = await runDoneChecks(input.criteria, delivered, read);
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
export {
  buildReviewPlan,
  deliverableReader,
  deliverableSize,
  encodeCriterion
};
