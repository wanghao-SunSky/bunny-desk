import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  copyFileSync,
  mkdirSync,
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const run = (bin, args) =>
  spawnSync(bin, args, { timeout: 15000, encoding: "utf8" });
const executable = (path) => {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};
const check = (test, message) => {
  if (!test) throw new Error(message);
};
const info = (text) => console.error("✓ " + text);
const warn = (text) => console.error("提示  " + text);
function usableNode(binary) {
  if (!executable(binary)) return false;
  // A Node version string alone does not guarantee a working sqlite module.
  return (
    run(binary, [
      "--no-warnings",
      "-e",
      `
    const [major, minor] = process.versions.node.split(".").map(Number);
    if (!((major === 22 && minor >= 19) || (major === 24 && minor >= 2) || major === 25 || major === 26)) process.exit(1);
    new (require("node:sqlite").DatabaseSync)(":memory:").close();
  `,
    ]).status === 0
  );
}
function hasHeaders(binary) {
  const include = join(dirname(dirname(binary)), "include/node");
  return ["node.h", "node_version.h", "common.gypi", "config.gypi"].every(
    (file) => existsSync(join(include, file)),
  );
}
function systemLinked(binary) {
  const libs = run("/usr/bin/otool", ["-L", binary]);
  return (
    libs.status === 0 &&
    libs.stdout
      .trim()
      .split("\n")
      .slice(1)
      .every((line) => /^\s+\/(System\/Library|usr\/lib)\//.test(line))
  );
}
function runtime(arch) {
  const custom = process.env.NODE_RUNTIME_ROOT || process.env.NODE_ARM64_ROOT;
  const standalone = join(homedir(), ".local/share/node-arm64");
  const roots = custom
    ? [resolve(custom)]
    : [standalone, dirname(dirname(realpathSync(process.execPath)))];
  for (const dir of new Set(roots)) {
    const binary = join(dir, "bin/node");
    if (
      existsSync(join(dir, "LICENSE")) &&
      readFileSync(join(dir, "LICENSE"), "utf8").includes("Node.js") &&
      hasHeaders(binary) &&
      run(binary, ["-p", "process.arch"]).stdout?.trim() ===
        (arch === "x86_64" ? "x64" : arch) &&
      usableNode(binary) &&
      run("/usr/bin/lipo", ["-verify_arch", arch, binary]).status === 0 &&
      systemLinked(binary)
    ) {
      info("将内置 " + run(binary, ["--version"]).stdout.trim() + " · " + arch);
      return dir;
    }
  }
  const hint =
    "请将 NODE_RUNTIME_ROOT 指向匹配 " +
    arch +
    " 的官方 Node.js 22.19+ 解包目录，需要 bin/node、include/node 和 LICENSE。";
  check(!custom && process.env.BUNNY_REQUIRE_PORTABLE !== "1", hint);
  // Match Store.start() order exactly. Finder does not inherit shell startup scripts.
  const host = [
    join(standalone, "bin"),
    "/usr/local/opt/node@22/bin",
    "/opt/homebrew/opt/node@22/bin",
    "/opt/homebrew/bin",
    "/usr/local/bin",
    join(homedir(), ".local/bin"),
    "/usr/bin",
    "/bin",
    "/usr/sbin",
    "/sbin",
  ]
    .map((p) => join(p, "node"))
    .find(executable);
  check(
    host && usableNode(host) && hasHeaders(realpathSync(host)),
    "Finder 找不到可用的 Node.js。" + hint,
  );
  warn("本次构建仅供本机使用，依赖 " + host + "。发布前" + hint);
  return realpathSync(host);
}
async function diagnose(arch) {
  check(process.platform === "darwin", "请在 macOS 14 或更高版本运行。");
  check(
    parseInt(run("/usr/bin/sw_vers", ["-productVersion"]).stdout) >= 14,
    "最低系统要求为 macOS 14。",
  );
  check(
    usableNode(process.execPath),
    "请使用支持 node:sqlite 的 Node.js 22.19+ 或 24.2 至 26。",
  );
  info("本机 Node.js " + process.version + " 和 SQLite 可用");
  const swift = run("/usr/bin/swift", ["--version"]);
  const v = swift.stdout?.match(/Swift version (\d+)\.(\d+)/);
  check(
    swift.status === 0 && v && (+v[1] > 5 || (+v[1] === 5 && +v[2] >= 10)),
    "需要 Swift 5.10+，请安装最新版 Xcode 命令行工具。",
  );
  check(
    run("/usr/bin/xcrun", ["--show-sdk-path", "--sdk", "macosx"]).status === 0,
    "找不到 macOS SDK，请检查 xcode-select。",
  );
  info("Swift " + v[1] + "." + v[2] + " 和 macOS SDK 可用");
  const nodeRoot = runtime(arch);
  check(
    run("python3", ["--version"]).status === 0 &&
      run("make", ["--version"]).status === 0,
    "构建 SQLite 需要 Python 3 和 make。",
  );
  verifyEngine();
  const { codex } = await import(
    new URL("../Runtime/executable.mjs", import.meta.url)
  );
  if (codex && executable(codex))
    info("找到 Codex CLI，首次使用前请确认已登录");
  else
    warn(
      "找不到 Codex CLI。主对话需要 Codex，请把可执行文件放到 ~/.local/bin/codex 或安装 Codex.app。",
    );
  return nodeRoot;
}
function verifyEngine(destination) {
  const source = join(root, "Runtime/upstream/bunny");
  const realSource = realpathSync(source);
  const manifest = join(source, "source-files.json");
  const { version, commit, dependencies, files } = JSON.parse(
    readFileSync(manifest, "utf8"),
  );
  check(
    commit === "83d6ef829e74471eef2ab0adfac9fad361c71967",
    "Bunny 引擎版本不匹配",
  );
  for (const required of [
    "engine.mjs",
    "engine.mjs.LEGAL.txt",
    "LICENSE",
    "NOTICE",
    "THIRD_PARTY_NOTICES.md",
    "npm-THIRD-PARTY-NOTICES.txt",
    "third_party/sandbox-runtime/LICENSE",
    "third_party/pi-mono/LICENSE",
    "assets/agents/bunny/system-prompt.md",
    "assets/skills/bunny-task/SKILL.md",
    "assets/models-dev-catalog.json.gz",
    "photon_rs_bg.wasm",
    "emscripten-module.wasm",
    "image-resize-worker.js",
    "quickjs-worker.js",
    "browser-program-worker.js",
  ])
    check(Object.hasOwn(files, required), "缺少 Bunny 引擎文件 · " + required);
  const text = readFileSync(
    join(source, "npm-THIRD-PARTY-NOTICES.txt"),
    "utf8",
  );
  for (const dependency of dependencies)
    check(text.includes(dependency + "\n"), "缺少引擎依赖声明 · " + dependency);
  for (const [file, digest] of Object.entries(files)) {
    const src = resolve(source, file);
    check(
      src.startsWith(source + "/") &&
        realpathSync(src).startsWith(realSource + "/"),
      "Bunny 文件路径异常 · " + file,
    );
    check(
      createHash("sha256").update(readFileSync(src)).digest("hex") === digest,
      "Bunny 文件校验失败 · " + file,
    );
    if (destination) {
      const dest = join(destination, file);
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(src, dest);
    }
  }
  if (destination)
    copyFileSync(manifest, join(destination, "source-files.json"));
  else
    info(
      "Bunny V2 " +
        version +
        " · " +
        Object.keys(files).length +
        " 个文件 · " +
        dependencies.length +
        " 个内置 npm 依赖",
    );
}
async function probeEngine(runtimeDir) {
  const { createKernel } = await import(
    pathToFileURL(join(runtimeDir, "kernel-client.mjs"))
  );
  const unexpected = () => {
    throw new Error("打包检查不允许调用模型");
  };
  let sessionId;
  for (let run = 0; run < 2; run++) {
    const app = createKernel(join(homedir(), "verify-v2"), {
      coordinate: unexpected,
      executeTask: unexpected,
      notify: () => {},
    });
    try {
      const { root, spaces } = await app.request("ready");
      check(
        root.mainSessionId && Array.isArray(spaces),
        "Bunny 主会话初始化失败",
      );
      if (run) check(root.mainSessionId === sessionId, "Bunny 主会话恢复失败");
      sessionId = root.mainSessionId;
    } finally {
      await app.close();
    }
  }
  info("Bunny V2 子进程已启动并恢复主会话 · " + process.arch);
}
function notices(runtimeDir) {
  const json = (path) => JSON.parse(readFileSync(path, "utf8"));
  const lock = json(join(runtimeDir, "package-lock.json"));
  const lines = ["Bunny Desk · npm dependencies", ""];
  for (const [dir, record] of Object.entries(lock.packages)) {
    if (!dir || record.dev) continue;
    const module = join(runtimeDir, dir);
    const meta = json(join(module, "package.json"));
    check(
      meta.version === record.version,
      "依赖版本与锁文件不符 · " + meta.name,
    );
    const documents = readdirSync(module).filter((n) =>
      /^(?:licen[sc]e|copying|notice)(?:[.-].*)?$/i.test(n),
    );
    check(documents.length, "依赖包缺少授权文件 · " + meta.name);
    lines.push(
      meta.name +
        "@" +
        meta.version +
        " (" +
        (meta.license || record.license) +
        ")",
    );
    for (const document of documents)
      lines.push(readFileSync(join(module, document), "utf8").trim(), "");
  }
  const sqlite = readFileSync(
    join(runtimeDir, "node_modules/better-sqlite3/deps/sqlite3/sqlite3.c"),
    "utf8",
  );
  const version = sqlite.match(/version ([0-9.]+)\.  By combining/)?.[1];
  const declaration = sqlite.match(
    /The author disclaims copyright[\s\S]*?never taking more than you give\./,
  )?.[0];
  check(version && declaration, "SQLite 来源声明缺失");
  lines.push(
    "SQLite " + version,
    declaration.replaceAll(/\n\*\* ?/g, "\n"),
    "",
    "MiniMax Code Bunny V2 · bundled npm dependencies",
    readFileSync(
      join(runtimeDir, "upstream/bunny/npm-THIRD-PARTY-NOTICES.txt"),
      "utf8",
    ),
  );
  writeFileSync(
    join(dirname(runtimeDir), "npm-THIRD-PARTY-NOTICES.txt"),
    lines.join("\n"),
  );
}
try {
  const [mode, arg] = process.argv.slice(2);
  if (mode === "--notices") notices(resolve(arg));
  else if (mode === "--probe-engine") await probeEngine(resolve(arg));
  else if (mode === "--stage-engine") verifyEngine(resolve(arg));
  else {
    const native =
      run("/usr/sbin/sysctl", ["-n", "hw.optional.arm64"]).stdout?.trim() ===
      "1"
        ? "arm64"
        : "x86_64";
    const target = mode === "--build" ? arg : native;
    const location = await diagnose(target);
    if (mode === "--build") console.log(location);
    else if (!existsSync(join(root, "Runtime/node_modules")))
      info("打包时将根据锁文件安装运行时依赖");
  }
} catch (error) {
  console.error("Bunny Desk · " + error.message);
  process.exitCode = 1;
}
