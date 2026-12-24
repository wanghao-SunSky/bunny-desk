import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildContext, memoryForTurn } from "../Runtime/context.mjs";

const state = {
  spaces: [
    { id: "local", name: "产品方案", goal: "组织产品文档", time: 1 },
    { id: "other", name: "绝密项目", goal: "绝密事项", time: 2 },
  ],
  tasks: [
    { space: "other", title: "绝密委托", state: "done", result: "绝密结果" },
    {
      space: "local",
      title: "写作",
      state: "done",
      result: "整理成表格",
      progress: "完成",
    },
  ],
  messages: [],
};
function add(text, space = "local", role = "user") {
  const time = state.messages.length + 1;
  state.messages.push({ id: String(time), text, time, space, role });
}
add("上次 cedar-731 报价是六十万元，按三年算。");
add("蓝鹊活动的主题是春风。");
add("绝密项目也关联了 cedar-731", "other");
for (let i = 0; i < 50; i++) add("日常进度记录 " + i);
add("上次报价更新为绝密数字", "other");
add("绝密未分组历史", "");
add("跨事项的绝密请求");
state.messages.at(-1).relatedSpaces = ["local", "other"];
add("记住：绝密旧记忆");
add("m-01 绝密旧记忆", "local", "assistant");
state.messages.at(-1).memoryReply = true;
add("上次 cedar-731 报价是多少？");
const current = state.messages.at(-1);
add("本轮之后的内容");
state.messages.at(-1).time = current.time;
const input = {
  space: "local",
  key: current.id,
  time: current.time,
  text: current.text,
  files: ["input.xlsx"],
};
const context = buildContext(state, input);
assert.equal(context.selectedSpace, "产品方案");
assert.deepEqual(context.files, ["input.xlsx"]);
assert.equal(context.request, input.text);
assert.match(JSON.stringify(context.recall), /六十万元/);
assert.match(JSON.stringify(context.spaces), /整理成表格/);
assert.doesNotMatch(JSON.stringify(context), /绝密|本轮之后/);
assert.equal(JSON.stringify(context).split(input.text).length, 2);
const chinese = buildContext(state, {
  ...input,
  text: "之前蓝鹊活动的主题是什么？",
});
assert.match(JSON.stringify(chinese.recall), /春风/);
assert.deepEqual(
  buildContext(state, { ...input, text: "今天怎么样" }).recall,
  [],
);
console.log(
  "PASS scoped history, Chinese and identifier recall, same-millisecond exclusion",
);

const longRecent = {
  messages: [
    {
      id: "one",
      role: "user",
      space: "local",
      time: 1,
      text:
        "前文".repeat(1000) +
        "cedar-731 预算改成了二十万元。" +
        "后文".repeat(1000),
    },
  ],
  spaces: [],
  tasks: [],
};
assert.match(
  JSON.stringify(buildContext(longRecent, input).recall),
  /二十万元/,
);
const busy = {
  ...state,
  tasks: [
    { space: "local", title: "等待审阅", state: "approval" },
    ...Array.from({ length: 4 }, (_, n) => ({
      space: "local",
      title: "报告" + n,
      state: "done",
    })),
  ],
};
assert.match(JSON.stringify(buildContext(busy, input).spaces), /等待审阅/);
console.log("PASS long-message middle and older active work");
const dir = await mkdtemp(join(tmpdir(), "desk-memory-"));
try {
  let count = 0;
  const turn = (text, space = "local", signal) =>
    memoryForTurn(
      dir,
      { text, space, key: "turn-" + ++count, files: [] },
      signal,
    );
  assert.equal((await turn("你还记住什么？")).reply, undefined);
  assert.match((await turn("记住：周报用三段")).reply, /m-01/);
  assert.match((await turn("记住：周报用三段")).reply, /m-01/);
  assert.match((await turn("查看记忆")).reply, /m-01.*周报用三段/);
  assert.doesNotMatch((await turn("查看记忆")).reply, /m-02/);
  assert.match((await turn("写一份周报")).memory, /周报用三段/);
  const reloaded = await import("../Runtime/context.mjs?restart");
  const persisted = await reloaded.memoryForTurn(dir, {
    space: "local",
    text: "以后都按原来格式",
    key: "reloaded",
  });
  assert.match(persisted.memory, /周报用三段/);
  assert.doesNotMatch((await turn("写一份周报", "")).memory, /周报用三段/);
  assert.doesNotMatch((await turn("写一份周报", "other")).memory, /周报用三段/);
  assert.match((await turn("更新记忆 m-01 周报用两段")).reply, /m-01/);
  assert.match((await turn("写一份周报")).memory, /周报用两段/);
  assert.doesNotMatch((await turn("写一份周报")).memory, /周报用三段/);
  assert.match((await turn("忘记 m-01")).reply, /m-01/);
  assert.doesNotMatch((await turn("写一份周报")).memory, /周报/);
  assert.match((await turn("记住：周报用两段")).reply, /遗忘|忘记/);
  assert.match((await turn("记住：password=" + "123456")).reply, /密码|密钥/);
  assert.doesNotMatch((await turn("查看记忆")).reply, /123456/);
  await assert.rejects(turn("记住：任务已取消", "local", AbortSignal.abort()), {
    name: "AbortError",
  });
  assert.doesNotMatch((await turn("查看记忆")).reply, /任务已取消/);
  console.log(
    "PASS Bunny memory add, dedup, list, scoped injection, update, forget, secret and cancellation guards",
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}

const bulk = { messages: [...state.messages], spaces: [], tasks: [] };
for (let i = 0; i < 25_000; i++) {
  bulk.messages.push({
    role: "assistant",
    space: "local",
    id: "bulk-" + i,
    time: 100 + i,
    text: "今日记录。".repeat(40) + i,
  });
}
const probe = { ...input, key: "new", time: 100_000 };
for (const stage of ["first", "repeat"]) {
  const at = performance.now();
  const ctx = buildContext(bulk, probe);
  console.log(
    stage,
    bulk.messages.length,
    "messages",
    Math.round(performance.now() - at),
    "ms",
  );
  assert.match(JSON.stringify(ctx.recall), /六十万元/);
}
const noisy = {
  spaces: Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    name: "事项" + i,
    goal: "好".repeat(500),
  })),
  tasks: Array.from({ length: 500 }, (_, i) => ({
    space: String(i % 100),
    state: "done",
    title: "标题",
    progress: "状态",
    result: "甲".repeat(7000),
  })),
  messages: Array.from({ length: 500 }, (_, i) => ({
    role: "user",
    time: i,
    id: String(i),
    text: "测试长文本".repeat(500),
  })),
};
const size = JSON.stringify(
  buildContext(noisy, { ...probe, space: "" }),
).length;
assert.ok(size < 12_000, "oversized history " + size);
console.log("PASS long-history recall and bounded context", size);
