import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { copyFile, lstat, mkdir, open, realpath } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  constants,
  mkdirSync,
  copyFileSync,
  realpathSync,
  statSync,
} from "node:fs";
export function importFile(home, id, file) {
  const source = realpathSync(file);
  if (!statSync(source).isFile()) throw Error("请添加文件。");
  const directory = join(home, "spaces", id, "references", randomUUID());
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const destination = join(directory, basename(source));
  copyFileSync(
    source,
    destination,
    constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE,
  );
  return destination;
}
const actions = new Map([
  ["starFiles", ["starred", true]],
  ["unstarFiles", ["starred", false]],
  ["retainFiles", ["retained", true]],
  ["releaseFiles", ["retained", false]],
  ["hideFiles", ["hiddenFiles", true]],
  ["unhideFiles", ["hiddenFiles", false]],
]);
export function changeFiles(home, space, tasks, kind, paths) {
  if (!space || !Array.isArray(paths)) throw Error("找不到对应的资料。");
  if (kind === "addFiles") {
    const files = [...new Set(paths)].map((path) =>
      importFile(home, space.id, path),
    );
    space.files.push(...files);
    space.time = Date.now();
    space.fileTimes ??= {};
    for (const file of files) space.fileTimes[file] = space.time;
    return;
  }
  if (!actions.has(kind)) throw Error("未知的文件操作。");
  const allowed = new Set(space.files);
  for (const task of tasks.filter((t) => t.space === space.id)) {
    for (const version of [task, ...(task.versions || [])]) {
      for (const path of [...version.files, ...(version.evidence || [])])
        allowed.add(path);
    }
  }
  if (!paths.every((p) => allowed.has(p))) throw Error("请刷新资料列表。");
  const [field, add] = actions.get(kind);
  const items = new Set(space[field]);
  for (const path of paths)
    if (add) items.add(path);
    else items.delete(path);
  space[field] = [...items];
}

export function visibleReferences(space) {
  const hidden = new Set(space?.hiddenFiles);
  return (space?.files ?? []).filter((path) => !hidden.has(path));
}

export async function freezeDelivery(destination, cwd, files) {
  if (!files.length) return [];
  if (
    (await realpath(cwd)) !== cwd ||
    (await realpath(destination)) !== destination
  )
    throw Error("请选择真实的项目和交付目录。");
  const root = join(destination, "files");
  await mkdir(root, { mode: 0o700 });

  const frozen = [];
  for (const file of files) {
    const name = relative(cwd, file);
    if (
      !isAbsolute(file) ||
      !name ||
      name.split(sep).includes("..") ||
      resolve(cwd, name) !== file ||
      (await realpath(file)) !== file
    )
      throw Error("交付文件必须位于当前项目内。");
    const target = join(root, name);
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    if ((await realpath(dirname(target))) !== dirname(target))
      throw Error("交付目录已变化。");
    const current = await lstat(file, { bigint: true });
    if (!current.isFile()) throw Error("交付物必须是普通文件。");
    const source = await open(
      file,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    try {
      const before = await source.stat({ bigint: true });
      if (
        current.ino !== before.ino ||
        current.dev !== before.dev ||
        (await realpath(file)) !== file
      )
        throw Error("交付文件已变更。");
      // Copy the checked descriptor so a replaced path cannot redirect the read.
      await copyFile(
        "/dev/fd/" + source.fd,
        target,
        constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE,
      );
      const after = await source.stat({ bigint: true });
      const snapshot = await lstat(target, { bigint: true });
      if (
        before.ctimeNs !== after.ctimeNs ||
        !snapshot.isFile() ||
        snapshot.size !== before.size
      )
        throw Error("交付文件在保存时发生变化。");
      frozen.push(target);
    } finally {
      await source.close();
    }
  }
  return frozen;
}
