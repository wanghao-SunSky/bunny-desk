// npm ci --ignore-scripts leaves better-sqlite3 without a native binding.
// Build only this add-on with the target Node's own headers, even under Rosetta.
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [mode = "--local", directory, binary] = process.argv.slice(2);
if (
  !["--local", "--stage", "--verify"].includes(mode) ||
  (mode !== "--local" && !(directory && binary))
)
  throw new Error(
    "Usage: node scripts/prepare-runtime.mjs [--stage|--verify Runtime /path/to/node]",
  );
const runtime =
  mode === "--local"
    ? fileURLToPath(new URL("../Runtime", import.meta.url))
    : resolve(directory);
const node = mode === "--local" ? process.execPath : resolve(binary);
const sqlite = join(runtime, "node_modules/better-sqlite3");
const binding = "build/Release/better_sqlite3.node";
const addon = join(sqlite, binding);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
if (
  !existsSync(join(sqlite, "package.json")) ||
  read(join(sqlite, "package.json")).version !==
    read(join(runtime, "package-lock.json")).packages[
      "node_modules/better-sqlite3"
    ].version
)
  throw new Error("请先执行 npm ci --prefix Runtime --ignore-scripts");

// node-gyp's Makefile does not reliably escape a checkout or app name with spaces.
const temp = mkdtempSync(
  join(/\s/.test(tmpdir()) ? "/tmp" : tmpdir(), "bunny-native-"),
);
const env = {
  HOME: temp,
  TMPDIR: temp,
  PATH: dirname(node) + ":" + process.env.PATH,
  __MAVIS_RUNTIME_DISABLE_GIT_AUTO_CONFIG: "1",
};
const targets = [node];
if (
  mode === "--local" &&
  process.platform === "darwin" &&
  process.arch === "x64"
) {
  // An unbundled Swift build prefers the standalone arm64 Node. A universal
  // add-on lets that process and the x64 CLI share the development directory.
  const native = join(homedir(), ".local/share/node-arm64/bin/node");
  if (
    existsSync(native) &&
    existsSync(join(dirname(native), "../include/node/node.h")) &&
    spawnSync(native, ["-p", "process.arch+'-'+process.versions.modules"], {
      env,
      encoding: "utf8",
    }).stdout?.trim() ===
      "arm64-" + process.versions.modules
  )
    targets.push(native);
}
const probe = (node) =>
  spawnSync(
    node,
    [
      "--no-warnings",
      "--input-type=module",
      "-e",
      `
  import assert from "node:assert/strict";
  import {join} from "node:path";
  import Database from "./node_modules/better-sqlite3/lib/index.js";
  const path = join(process.env.HOME, "probe-"+process.pid+".sqlite");
  const db = new Database(path);
  db.exec("CREATE TABLE probe(n INTEGER); INSERT INTO probe VALUES (42)");
  db.close();
  const reopened = new Database(path, {readonly: true});
  assert.equal(reopened.prepare("SELECT n FROM probe").pluck().get(), 42);
  reopened.close();
  console.log("SQLite OK · " + process.version + " · " + process.arch);
`,
    ],
    { cwd: runtime, env, encoding: "utf8", timeout: 15000 },
  );

function build(node) {
  const [arch, version] = JSON.parse(
    execFileSync(
      node,
      ["-p", "JSON.stringify([process.arch, process.versions.node])"],
      { env, encoding: "utf8" },
    ),
  );
  const root = dirname(dirname(node));
  const gyp = [
    process.env.npm_config_node_gyp,
    process.env.npm_execpath &&
      join(
        dirname(process.env.npm_execpath),
        "../node_modules/node-gyp/bin/node-gyp.js",
      ),
    ...[process.execPath, node].map((bin) =>
      join(
        dirname(bin),
        "../lib/node_modules/npm/node_modules/node-gyp/bin/node-gyp.js",
      ),
    ),
  ].find((path) => path && existsSync(path));
  if (!gyp)
    throw new Error("找不到 npm 自带的 node-gyp，请用官方 Node.js 和 npm。");
  const headers = join(root, "include/node");
  const header = join(headers, "node_version.h");
  const versions =
    existsSync(header) &&
    readFileSync(header, "utf8").matchAll(
      /^#define NODE_(MAJOR|MINOR|PATCH)_VERSION\s+(\d+)/gm,
    );
  if (
    !versions ||
    Array.from(versions, (match) => match[2]).join(".") !== version
  )
    throw new Error(
      "需要与目标 Node.js " + version + " 匹配的头文件 · " + headers,
    );
  const work = join(temp, "src-" + arch);
  mkdirSync(work);
  for (const name of ["binding.gyp", "src", "deps"])
    cpSync(join(sqlite, name), join(work, name), { recursive: true });
  const sdk = join(temp, "node-" + arch);
  symlinkSync(root, sdk, "dir");
  console.error("编译 better-sqlite3 · Node.js " + version + " · " + arch);
  execFileSync(
    node,
    [
      gyp,
      "rebuild",
      "--release",
      "--jobs=3",
      "--nodedir=" + sdk,
      "--arch=" + arch,
    ],
    {
      cwd: work,
      env: { ...process.env, PATH: dirname(node) + ":" + process.env.PATH },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const result = join(work, binding);
  if (process.platform === "darwin") {
    execFileSync("/usr/bin/lipo", [
      "-verify_arch",
      arch === "x64" ? "x86_64" : arch,
      result,
    ]);
  }
  return result;
}
function install() {
  const slices = targets.map(build);
  const result =
    slices.length === 1 ? slices[0] : join(temp, "better_sqlite3.node");
  if (slices.length > 1)
    execFileSync("/usr/bin/lipo", ["-create", ...slices, "-output", result]);
  if (process.platform === "darwin") {
    execFileSync("/usr/bin/codesign", ["--force", "--sign", "-", result]);
  }
  mkdirSync(dirname(addon), { recursive: true });
  const pending = addon + "." + process.pid;
  copyFileSync(result, pending);
  renameSync(pending, addon);
}

try {
  let tests = existsSync(addon) ? targets.map(probe) : [];
  if (!tests.length || tests.some((test) => test.status !== 0)) {
    if (mode === "--verify" && !tests.length) throw new Error("缺少 " + addon);
    if (mode !== "--verify") {
      install();
      tests = targets.map(probe);
    }
  }
  for (const test of tests) {
    if (test.status !== 0)
      throw test.error || new Error(test.stderr || "缺少 " + addon);
    console.error(test.stdout.trim());
  }
  if (mode !== "--local" && process.platform === "darwin") {
    execFileSync("/usr/bin/codesign", ["--verify", "--strict", addon]);
    const libs = execFileSync("/usr/bin/otool", ["-L", addon], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")
      .slice(1);
    if (
      !libs.length ||
      !libs.every((line) => /^\s+\/(System\/Library|usr\/lib)\//.test(line))
    )
      throw new Error("better-sqlite3 引用了非系统动态库");
  }
  if (mode === "--stage") {
    for (const item of ["deps", "src", "binding.gyp"])
      rmSync(join(sqlite, item), { recursive: true, force: true });
    for (const item of ["dist", "src", "data"])
      rmSync(join(runtime, "node_modules/gpt-tokenizer", item), {
        recursive: true,
        force: true,
      });
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
