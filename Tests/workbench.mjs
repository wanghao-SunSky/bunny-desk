import assert from "node:assert/strict";
import {
  start,
  end,
  search,
  post,
  wait,
  snapshot as s,
  profile,
} from "./harness.mjs";
import { writeFileSync, readFileSync, unlinkSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const file = join(profile, "reference.md");
writeFileSync(file, "# Reference\n");
const second = join(profile, "secondary");
mkdirSync(second);
const space = {
  projects: [profile, second],
  id: "book",
  name: "图书",
  goal: "完成笔记",
  project: profile,
  files: [file],
};
try {
  await start({ offline: true });
  await post("space", { value: space });
  assert.equal(s.spaces[0].projects.length, 2);
  assert.notEqual(file, s.spaces[0].files[0]);
  unlinkSync(file);
  assert.equal(readFileSync(s.spaces[0].files[0], "utf8"), "# Reference\n");
  space.files = s.spaces[0].files;
  console.log("PASS multiple projects and independent reference copy");
  await post("pin", { id: space.id, value: true });
  await post("spaceStatus", { id: space.id, value: "待办" });
  await post("space", { value: { ...space, goal: "补齐新版本笔记" } });
  assert.equal(s.spaces[0].pinned, true);
  assert.equal(s.spaces[0].status, "待办");
  assert.equal(s.spaces[0].files.length, 1);
  const memory = (id, value = { action: "list" }) =>
    post("memory", { id, value });
  await memory("book", {
    action: "add",
    type: "倾向",
    content: "标题不超过十个字",
  });
  assert.equal(s.memory[0].content, "标题不超过十个字");
  const conversation = s.conversation;
  const add = async (text, space) => {
    await post("send", { text, space });
    await post("cancelPlan", { id: s.planning.id });
    await wait(() => !s.thinking);
  };
  await add("标题不超过十个字", "book");
  await post("newChat");
  assert.equal(s.messages.length, 0);
  await add("第二段聊天");
  await memory("");
  assert.equal(s.memory.length, 0);
  const [hit] = await search("标题不超过十个字");
  assert.equal(hit.conversation, conversation);
  await post("locate", { id: hit.id });
  assert.equal(s.focusMessage, hit.id);
  assert.ok(s.messages.find((m) => m.id === hit.id));
  console.log("PASS global search and restore message across conversations");
  await post("switchChat", { id: conversation });
  await memory("book");
  assert.equal(s.memory[0].content, "标题不超过十个字");
  const paths = s.spaces[0].files;
  for (const action of ["starFiles", "retainFiles", "hideFiles"])
    await post("library", { id: "book", value: { action, paths } });
  await end();
  await start({ offline: true });
  assert.equal(s.history.length, 2);
  assert.equal(s.conversation, conversation);
  assert.equal(s.spaces[0].pinned, true);
  assert.deepEqual(s.spaces[0].starred, paths);
  assert.deepEqual(s.spaces[0].hiddenFiles, paths);
  assert.deepEqual(s.spaces[0].retained, paths);
  for (const action of ["unstarFiles", "releaseFiles", "unhideFiles"])
    await post("library", { id: "book", value: { action, paths } });
  assert.equal(readFileSync(paths[0], "utf8"), "# Reference\n");
  assert.equal(s.messages.at(-1).space, "book");
  await memory("book", { action: "forget", entry_id: "m-01" });
  assert.equal(s.memory.length, 0);
  console.log(
    "PASS history, scoped memory, pin, status, references and restart",
  );
} finally {
  await end();
}
