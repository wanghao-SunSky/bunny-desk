import { spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
    if (major < 22 || (major === 22 && minor < 13)) process.exit(1);
    new (require("node:sqlite").DatabaseSync)(":memory:").close();
  `,
    ]).status === 0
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
    " 的官方 Node.js 22.13+ 解包目录，需要 bin/node 和 LICENSE。";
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
  check(host && usableNode(host), "Finder 找不到可用的 Node.js。" + hint);
  warn("本次构建仅供本机使用，依赖 " + host + "。发布前" + hint);
  return "";
}
async function diagnose(arch) {
  check(process.platform === "darwin", "请在 macOS 14 或更高版本运行。");
  check(
    parseInt(run("/usr/bin/sw_vers", ["-productVersion"]).stdout) >= 14,
    "最低系统要求为 macOS 14。",
  );
  check(
    usableNode(process.execPath),
    "请使用支持 node:sqlite 的 Node.js 22.13 或更新版本。",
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
  const { codex } = await import(
    new URL("../Runtime/agent.mjs", import.meta.url)
  );
  if (codex && executable(codex))
    info("找到 Codex CLI，首次使用前请确认已登录");
  else
    warn(
      "找不到 Codex CLI。主对话需要 Codex，请把可执行文件放到 ~/.local/bin/codex 或安装 Codex.app。",
    );
  return nodeRoot;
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
  writeFileSync(
    join(dirname(runtimeDir), "npm-THIRD-PARTY-NOTICES.txt"),
    lines.join("\n"),
  );
}
try {
  const [mode, arg] = process.argv.slice(2);
  if (mode === "--notices") notices(resolve(arg));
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
