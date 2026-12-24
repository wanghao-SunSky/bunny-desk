import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readdir, realpath, stat, open, readFile } from "node:fs/promises";
import {
  basename,
  extname,
  join,
  relative,
  resolve,
  isAbsolute,
} from "node:path";
import {
  buildReviewPlan,
  deliverableReader,
  deliverableSize,
  encodeCriterion,
} from "./upstream/assignments.js";

const inspect = promisify(execFile);
const extensions =
  /\.(txt|md|csv|tsv|xlsx?|docx?|pptx?|html?|pdf|json|png|jpe?g|webp|svg|zip)$/i;
const office = {
  ".xlsx": "xl/workbook.xml",
  ".docx": "word/document.xml",
  ".pptx": "ppt/presentation.xml",
};

function scoped(name) {
  return (
    name &&
    !isAbsolute(name) &&
    !name.split("/").some((part) => part.startsWith(".")) &&
    !name.includes("\0")
  );
}

export function expectedFiles(desc) {
  const requested = new Set(
    (Array.isArray(desc.deliverables) ? desc.deliverables : [])
      .filter((n) => typeof n === "string")
      .map((n) => n.trim().replace(/^\.\//, ""))
      .filter(scoped),
  );
  const formats = [];
  // Direct dispatch has no planner. Infer targets only in explicit output clauses.
  if (!requested.size) {
    for (const clause of desc.goal.split(/[，,。；;\n]/u)) {
      const action = clause.match(
        /(?:生成|输出|新建|创建|制作|写入|保存|导出|另存|复制为|拷贝为|修改|更新|产出|交付|\b(?:create|write|export|save|generate|produce|update|edit)\b)/i,
      );
      if (
        !action ||
        /(?:不|无需|不要|禁止|请勿|不必|不用|do not|don't|never)\s*$/i.test(
          clause.slice(0, action.index),
        )
      )
        continue;
      const after = clause
        .slice(action.index + action[0].length)
        .replace(/^(?:到|为|成|至|出|一个名为|一份名为|名为)\s*/, "")
        .split(/(?:保存为|输出为|另存为|复制为|命名为|名为|\bas\b|\bto\b)/i)
        .at(-1);
      const names = [
        ...after.matchAll(
          /(?:^|[\s\x60"'“‘《、：:])((?:\.\/)?[\p{L}\p{N}_+./-]+\.(?:txt|md|csv|tsv|xlsx?|docx?|pptx?|html?|pdf|json|png|jpe?g|webp|svg|zip))(?=$|[^a-z0-9])/giu,
        ),
      ];
      for (const [, name] of names) {
        const clean = name.replace(/^\.\//, "");
        if (scoped(clean)) requested.add(clean);
      }
      if (!names.length) {
        if (/Excel|xlsx/i.test(after)) formats.push([".xlsx", ".xls"]);
        if (/PDF/i.test(after)) formats.push([".pdf"]);
        if (/Word\s*文档|docx/i.test(after)) formats.push([".docx", ".doc"]);
        if (/PPT|PowerPoint/i.test(after)) formats.push([".pptx", ".ppt"]);
        if (/CSV\s*(?:文件|表格)/i.test(after)) formats.push([".csv"]);
      }
    }
  }
  return { names: [...requested].slice(0, 60), formats };
}

export function criteriaFor(expected) {
  return [
    ...expected.names.map((file) =>
      encodeCriterion("交付 " + file, { kind: "file_exists", file }),
    ),
    ...expected.formats.map(
      (formats) => "交付 " + formats.join(" 或 ") + " 文件",
    ),
  ];
}

async function fingerprint(dir, file) {
  try {
    const path = resolve(dir, file);
    if (!scoped(relative(dir, path)) || (await realpath(path)) !== path) return;
    const f = await stat(path);
    if (f.isFile())
      return [path, [f.ino, f.ctimeMs, f.mtimeMs, f.size].join(":")];
  } catch {}
}

async function scan(dir, names) {
  const targets = new Set(names);
  const folders = new Set([
    "",
    ...names.map((name) => name.slice(0, Math.max(0, name.lastIndexOf("/")))),
  ]);
  for (const folder of folders) {
    try {
      const base = resolve(dir, folder);
      if ((await realpath(base)) !== base) continue;
      const entries = await readdir(base, { withFileTypes: true });
      for (const e of entries.slice(0, 2000)) {
        if (e.isFile() && !e.name.startsWith(".") && extensions.test(e.name))
          targets.add(join(folder, e.name));
      }
    } catch {}
  }
  const pairs = await Promise.all(
    [...targets].map((name) => fingerprint(dir, name)),
  );
  return new Map(pairs.filter(Boolean));
}

export async function watchDeliveries(dir, expected) {
  const before = await scan(dir, expected.names);
  const signalled = new Set();
  return {
    onFile: (file) => signalled.add(file),
    current: async () => {
      const after = await scan(dir, [
        ...expected.names,
        ...[...signalled]
          .map((f) => relative(dir, resolve(dir, f)))
          .filter(scoped),
      ]);
      return [...after]
        .filter(([path, stamp]) => before.get(path) !== stamp)
        .map(([path]) => path)
        .slice(0, 60);
    },
  };
}

async function validFormat(path) {
  const ext = extname(path).toLowerCase();
  try {
    const f = await stat(path);
    if (!f.isFile() || !f.size) return false;
    if (office[ext] || ext === ".zip") {
      const { stdout } = await inspect("/usr/bin/unzip", ["-Z1", path], {
        timeout: 4000,
        maxBuffer: 4_194_304,
      });
      const entries = new Set(stdout.split("\n"));
      return (
        ext === ".zip" ||
        (entries.has("[Content_Types].xml") && entries.has(office[ext]))
      );
    }
    if (ext === ".json" && f.size <= 16_777_216) {
      JSON.parse(await readFile(path, "utf8"));
    }
    if (
      [".pdf", ".xls", ".doc", ".ppt", ".png", ".jpg", ".jpeg"].includes(ext)
    ) {
      const handle = await open(path, "r");
      try {
        const { buffer } = await handle.read(Buffer.alloc(8), 0, 8, 0);
        const signature =
          {
            ".pdf": "255044462d",
            ".png": "89504e470d0a1a0a",
            ".jpeg": "ffd8ff",
            ".jpg": "ffd8ff",
          }[ext] || "d0cf11e0a1b11ae1";
        return buffer.toString("hex").startsWith(signature);
      } finally {
        await handle.close();
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function verifyDelivery(dir, expected, criteria, files) {
  // A file can disappear or become a symlink between the original attempt
  // and a confirmed correction. Only real, in-project files count.
  files = (await Promise.all(files.map((f) => fingerprint(dir, f))))
    .filter(Boolean)
    .map(([path]) => path);
  const plan = await buildReviewPlan({
    criteria,
    files,
    read: deliverableReader(dir),
    size: deliverableSize(dir),
  });
  const missing = new Set();
  for (const c of plan.checks) {
    if (!c.passed && !(c.unchecked && expected.names.includes(c.check.file)))
      missing.add(c.detail);
  }
  const required = new Set();
  for (const file of expected.names) {
    const target = resolve(dir, file);
    if (files.includes(target)) required.add(target);
    else missing.add("未生成或更新 " + file);
  }
  for (const formats of expected.formats) {
    const found = files.filter((f) =>
      formats.includes(extname(f).toLowerCase()),
    );
    if (!found.length) missing.add("缺少 " + formats.join(" 或 ") + " 文件");
    else for (const f of found) required.add(f);
  }
  for (const path of required) {
    if (!(await validFormat(path)))
      missing.add(basename(path) + " 为空或格式无效");
  }
  return {
    tier: plan.tier,
    bytes: plan.totalBytes,
    checked: required.size,
    files,
    issues: [...missing].join("，"),
  };
}
