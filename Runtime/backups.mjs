import { createHash, randomUUID } from "node:crypto";
import {
  constants,
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";

const files = ["desk.sqlite", "coordinator", "spaces", "pasted", "bunny-v2"];
const swapNames = [...files, "desk.sqlite-wal", "desk.sqlite-shm"];
const namePattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const directory = (path) => mkdirSync(path, { recursive: true, mode: 0o700 });
const storage = (home) => join(home, "bunny-backups");
const scratch = (home) => join(home, ".bunny-exchange");
// This DB stays outside every exchange. SQLite releases the lock even if the
// process dies before its shutdown handler runs.
export function acquireProfile(home) {
  const lock = new DatabaseSync(join(home, ".bunny-writer.sqlite"));
  try {
    lock.exec("PRAGMA busy_timeout=0; BEGIN EXCLUSIVE");
  } catch (error) {
    lock.close();
    if (error.errcode !== 5 && error.errcode !== 6) throw error;
    process.stdout.write(
      JSON.stringify({
        error: "另一窗口正在使用这份资料。请先关闭它。",
        profileBusy: true,
      }) + "\n",
      () => process.exit(73),
    );
    return false;
  }
  process.once("exit", () => lock.close());
  return true;
}
export function checkProject(home, path) {
  if (!path) return path;
  const canonical = existsSync(path) ? realpathSync(path) : resolve(path);
  for (const name of [
    ...swapNames,
    ".bunny-exchange",
    "bunny-backups",
    ".bunny-code-cache",
  ]) {
    const dir = join(home, name);
    if (canonical === dir || canonical.startsWith(dir + sep))
      throw Error(
        "项目位于 Bunny 托管的资料目录，请先将项目移到外部目录并重新关联。",
      );
  }
  return canonical;
}
export function checkProjects(home, body) {
  checkProject(home, body.settings?.directory);
  for (const item of body.spaces) {
    checkProject(home, item.project);
    for (const path of item.projects || []) checkProject(home, path);
  }
}
function ensureDirectory(path) {
  if (!lstatSync(path).isDirectory() || realpathSync(path) !== path)
    throw Error("备份目录无效。");
}
function description(folder) {
  ensureDirectory(folder);
  const manifest = join(folder, "manifest.json");
  if (!lstatSync(manifest).isFile()) throw Error("备份清单无效。");
  const info = JSON.parse(readFileSync(manifest, "utf8"));
  if (
    !namePattern.test(info.id) ||
    info.version !== 1 ||
    !Number.isFinite(info.time)
  )
    throw Error("备份版本无效。");
  return info;
}
export function backups(home) {
  const dir = storage(home);
  if (!existsSync(dir)) return [];
  ensureDirectory(dir);
  return readdirSync(dir)
    .filter((id) => namePattern.test(id))
    .flatMap((id) => {
      try {
        const { time, tasks, spaces, messages, conversations, action } =
          description(join(dir, id));
        return [{ id, time, tasks, spaces, messages, conversations, action }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.time - a.time);
}
function fingerprint(root) {
  const hash = createHash("sha256");
  const buf = Buffer.alloc(65536);
  function walk(name) {
    const path = join(root, name);
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      hash.update(JSON.stringify([name, "dir"]));
      for (const f of readdirSync(path).sort()) walk(join(name, f));
    } else if (stat.isFile()) {
      hash.update(JSON.stringify([name, stat.size]));
      const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        for (let n; (n = readSync(fd, buf)) > 0; )
          hash.update(buf.subarray(0, n));
      } finally {
        closeSync(fd);
      }
    } else throw Error("备份中包含链接或特殊文件，请先核对资料。");
  }
  for (const name of files) if (existsSync(join(root, name))) walk(name);
  return hash.digest("hex");
}
function duplicate(from, into) {
  directory(into);
  for (const name of files) {
    const src = join(from, name);
    if (existsSync(src))
      cpSync(src, join(into, name), {
        recursive: true,
        verbatimSymlinks: true,
        force: false,
        errorOnExist: true,
        mode: constants.COPYFILE_FICLONE,
      });
  }
}
function verify(folder) {
  const info = description(folder);
  const dir = join(folder, "data");
  ensureDirectory(dir);
  if (
    !lstatSync(join(dir, "desk.sqlite")).isFile() ||
    fingerprint(dir) !== info.digest
  )
    throw Error("备份内容已变化，不能恢复。");
  return dir;
}
export function validateAction(home, value) {
  if (value?.confirmed !== true) throw Error("请先确认资料操作。");
  if (!["create", "reset", "restore"].includes(value.action))
    throw Error("未知备份操作。");
  if (value.action === "restore") {
    try {
      if (!namePattern.test(value.id)) throw Error();
      ensureDirectory(storage(home));
      return verify(join(storage(home), value.id));
    } catch {
      throw Error("备份损坏或不存在，保留当前资料。");
    }
  }
}
function checkDatabase(dir) {
  const db = new DatabaseSync(join(dir, "desk.sqlite"), { readOnly: true });
  try {
    const body = JSON.parse(
      db.prepare("SELECT body FROM desk WHERE id=1").get().body,
    );
    if (
      !Array.isArray(body.messages) ||
      !Array.isArray(body.tasks) ||
      !Array.isArray(body.spaces) ||
      db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok"
    )
      throw Error("资料库校验失败。");
    return body;
  } finally {
    db.close();
  }
}
// A crash during replacement must leave either the prior or the entire new profile.
// An uncommitted exchange is always rolled back before SQLite can create a new DB.
export function recoverProfile(home) {
  const stage = scratch(home);
  if (!existsSync(stage)) return;
  ensureDirectory(stage);
  if (existsSync(join(stage, "pending"))) {
    const old = join(stage, "old");
    ensureDirectory(old);
    let absent = [];
    if (existsSync(join(stage, "install"))) {
      try {
        const value = JSON.parse(readFileSync(join(stage, "install"), "utf8"));
        if (Array.isArray(value)) absent = value;
      } catch (e) {
        // A prior version could exit during this write, before the first install.
        if (!(e instanceof SyntaxError)) throw e;
      }
    }
    for (const name of swapNames) {
      const src = join(old, name),
        current = join(home, name);
      if (existsSync(src)) {
        if (existsSync(current))
          renameSync(current, join(stage, "discard-" + name));
        renameSync(src, current);
      } else if (absent.includes(name) && existsSync(current)) {
        renameSync(current, join(stage, "discard-" + name));
      }
    }
    renameSync(join(stage, "pending"), join(stage, "rolled-back"));
  }
  if (
    !readdirSync(stage).length ||
    existsSync(join(stage, "committed")) ||
    existsSync(join(stage, "rolled-back")) ||
    existsSync(join(stage, "preparing"))
  )
    rmSync(stage, { recursive: true, force: true });
}
export function exchangeProfile(home, action, restore) {
  const root = storage(home);
  directory(root);
  ensureDirectory(root);
  const id = randomUUID(),
    folder = join(root, ".preparing-" + id),
    data = join(folder, "data");
  try {
    duplicate(home, data);
    const body = checkDatabase(data);
    const record = {
      id,
      version: 1,
      time: Date.now(),
      action,
      tasks: body.tasks.length,
      spaces: body.spaces.length,
      conversations: new Set(body.messages.map((m) => m.conversation || "main"))
        .size,
      messages: body.messages.length,
      digest: fingerprint(data),
    };
    writeFileSync(join(folder, "manifest.json"), JSON.stringify(record), {
      flag: "wx",
      mode: 0o600,
    });
    verify(folder);
    renameSync(folder, join(root, id));
  } catch (e) {
    rmSync(folder, { recursive: true, force: true });
    throw e;
  }
  if (action === "create") return;
  const stage = scratch(home);
  mkdirSync(stage, { mode: 0o700 });
  writeFileSync(join(stage, "preparing"), "1");
  const old = join(stage, "old"),
    next = join(stage, "next");
  try {
    directory(old);
    directory(next);
    if (action === "restore") {
      duplicate(restore, next);
      if (fingerprint(next) !== description(join(restore, "..")).digest)
        throw Error("备份在恢复时发生变化。");
      checkProjects(home, checkDatabase(next));
    }
    renameSync(join(stage, "preparing"), join(stage, "pending"));
    const absent = [];
    for (const name of swapNames) {
      const path = join(home, name);
      if (existsSync(path)) renameSync(path, join(old, name));
      else absent.push(name);
    }
    writeFileSync(join(stage, "install.tmp"), JSON.stringify(absent), {
      flag: "wx",
      flush: true,
    });
    renameSync(join(stage, "install.tmp"), join(stage, "install"));
    for (const name of files)
      if (existsSync(join(next, name)))
        renameSync(join(next, name), join(home, name));
    renameSync(join(stage, "pending"), join(stage, "committed"));
  } finally {
    recoverProfile(home);
  }
}
