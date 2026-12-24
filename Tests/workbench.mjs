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
  await post("send", { text: "记住：标题不超过十个字", space: "book" });
  await wait(() => !s.thinking);
  assert.match(s.messages.at(-1).text, /已记住/);
  const conversation = s.conversation;
  await post("newChat");
  assert.equal(s.messages.length, 0);
  await post("send", { text: "查看记忆" });
  await wait(() => !s.thinking);
  assert.doesNotMatch(s.messages.at(-1).text, /十个字/);
  const [hit] = await search("标题不超过十个字");
  assert.equal(hit.conversation, conversation);
  await post("locate", { id: hit.id });
  assert.equal(s.focusMessage, hit.id);
  assert.ok(s.messages.find((m) => m.id === hit.id));
  console.log("PASS global search and restore message across conversations");
  await post("switchChat", { id: conversation });
  await post("send", { text: "查看记忆", space: "book" });
  await wait(() => !s.thinking);
  assert.match(s.messages.at(-1).text, /标题不超过十个字/);
  await end();
  await start({ offline: true });
  assert.equal(s.history.length, 2);
  assert.equal(s.conversation, conversation);
  assert.equal(s.spaces[0].pinned, true);
  assert.equal(s.messages.at(-1).space, "book");
  await post("send", { text: "忘记 m-01", space: "book" });
  await wait(() => !s.thinking);
  assert.match(s.messages.at(-1).text, /已忘记/);
  console.log(
    "PASS history, scoped memory, pin, status, references and restart",
  );
} finally {
  await end();
}
