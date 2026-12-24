import assert from "node:assert/strict";
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { end, post, profile, snapshot as s, start, wait } from "./harness.mjs";
import { freezeDelivery, visibleReferences } from "../Runtime/library.mjs";

const home = realpathSync(profile);
const project = join(home, "project");
mkdirSync(project);
const source = join(home, "reference.md");
writeFileSync(source, "reference");
const space = {
  id: "versions",
  name: "版本",
  goal: "报告",
  files: [source],
  project,
};
const metadata = { files: ["a", "b"], hiddenFiles: ["b"], retained: ["b"] };
assert.deepEqual(visibleReferences(metadata), ["a"]);
assert.deepEqual(metadata.files, ["a", "b"]);
assert.deepEqual(visibleReferences(), []);

function receipt(name) {
  const path = join(home, name);
  mkdirSync(path);
  return path;
}
const original = join(project, "report.txt");
const sub = join(project, "nested");
mkdirSync(sub);
const nested = join(sub, "report.txt");
writeFileSync(original, "alpha");
writeFileSync(nested, Buffer.from([0, 255, 1, 3]));
const first = receipt("first");
assert.deepEqual(await freezeDelivery(first, project, []), []);
const snapshots = await freezeDelivery(first, project, [nested, original]);
assert.deepEqual(snapshots, [
  join(first, "files/nested/report.txt"),
  join(first, "files/report.txt"),
]);
writeFileSync(original, "beta");
unlinkSync(nested);
assert.deepEqual(readFileSync(snapshots[0]), Buffer.from([0, 255, 1, 3]));
assert.equal(readFileSync(snapshots[1], "utf8"), "alpha");
await assert.rejects(freezeDelivery(first, project, [original]));
assert.equal(readFileSync(snapshots[1], "utf8"), "alpha");

const redirected = join(project, "link.txt");
const directoryLink = join(project, "redirect");
const validLink = join(project, "valid-link.txt");
symlinkSync(source, redirected);
symlinkSync(home, directoryLink);
symlinkSync(original, validLink);
for (const [i, file] of [
  source,
  "report.txt",
  project + "/../reference.md",
  redirected,
  validLink,
  join(directoryLink, "reference.md"),
  sub,
  project + "/nested/../report.txt",
].entries()) {
  await assert.rejects(freezeDelivery(receipt("unsafe-" + i), project, [file]));
}
const redirectedTarget = join(home, "target-link");
symlinkSync(receipt("target"), redirectedTarget);
await assert.rejects(freezeDelivery(redirectedTarget, project, [original]));
const redirectedParent = join(home, "target-parent-link");
symlinkSync(home, redirectedParent);
receipt("target-child");
await assert.rejects(
  freezeDelivery(join(redirectedParent, "target-child"), project, [original]),
);
const occupied = receipt("occupied");
symlinkSync(home, join(occupied, "files"));
await assert.rejects(freezeDelivery(occupied, project, [original]));
assert.equal(readFileSync(source, "utf8"), "reference");
console.log(
  "PASS isolated binary snapshots, nested names, no traversal, links or overwrites",
);

const latest = () => s.tasks.at(-1);
const currentSpace = () => s.spaces.find((item) => item.id === space.id);
const mark = (action, ...paths) =>
  post("library", { id: space.id, value: { action, paths } });
const choose = (version) =>
  version.files.find((file) => file.endsWith("/report.txt"));
async function approve() {
  const { id } = latest();
  assert.equal(latest().state, "approval");
  await post("approve", { id });
  await wait(() => ["done", "failed", "approval"].includes(latest().state));
  assert.equal(latest().state, "done", latest().progress);
  await wait(() => latest().completion === "completed" || !!s.coordinatorError);
  assert(!s.coordinatorError, s.coordinatorError);
  return choose(latest());
}
const options = { offline: true };
try {
  await start(options);
  await post("settings", {
    value: {
      ...s.settings,
      agent: "custom",
      command: process.execPath,
      directory: project,
      arguments: [
        "-e",
        `
        const fs = require("node:fs");
        const input = fs.readFileSync(0, "utf8");
        const content = input.includes("VER2") ? "VER2" : "VER1";
        fs.writeFileSync("report.txt", content);
        console.log("wrote " + content);
      `,
      ],
    },
  });
  await post("space", { value: space });
  const [ref] = currentSpace().files;
  assert.notEqual(ref, source);
  await mark("retainFiles", ref);
  await mark("hideFiles", ref);
  await post("send", { text: "/run 创建 report.txt VER1", space: space.id });
  await wait(() => !s.thinking);
  assert(!latest().instruction.includes(ref));
  const ticket = latest().approvalTicket;
  assert(ticket);
  const one = await approve();
  assert.deepEqual(latest().outputPaths, [original]);
  assert.notEqual(one, original);
  assert.equal(one, join(dirname(latest().receipt), "files", "report.txt"));
  assert.equal(readFileSync(one, "utf8"), "VER1");
  await mark("retainFiles", one);
  await end();
  await start(options);
  assert.deepEqual(currentSpace().hiddenFiles, [ref]);
  assert.deepEqual(currentSpace().retained, [ref, one]);
  assert.equal(readFileSync(ref, "utf8"), "reference");
  await mark("unhideFiles", ref);
  await post("follow", { id: latest().id, text: "更新 report.txt VER2" });
  await wait(
    () => latest().state === "approval" || s.messages.at(-1).role === "system",
  );
  assert(latest().instruction.includes(ref));
  assert(latest().approvalTicket);
  assert.notEqual(latest().approvalTicket, ticket);
  const two = await approve();
  assert.notEqual(one, two);
  assert.equal(readFileSync(original, "utf8"), "VER2");
  unlinkSync(original);
  await end();
  await start(options);
  assert.deepEqual(latest().outputPaths, [original]);
  assert.deepEqual(latest().versions[0].outputPaths, [original]);
  assert.equal(choose(latest().versions[0]), one);
  assert.equal(choose(latest()), two);
  assert.equal(readFileSync(one, "utf8"), "VER1");
  assert.equal(readFileSync(two, "utf8"), "VER2");
  assert.deepEqual(
    s.messages.filter((m) => m.role === "delivery").map(choose),
    [one, two],
  );
  await mark("releaseFiles", one);
  assert.deepEqual(currentSpace().retained, [ref]);
  assert.deepEqual(currentSpace().hiddenFiles, []);
  console.log(
    "PASS V2 approval, hidden and restored references, two delivery versions after restart and original deletion",
  );
} finally {
  await end();
}
