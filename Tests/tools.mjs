import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  enabledToolNames,
  toolFlags,
  toolInventory,
} from "../Runtime/tools.mjs";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "bunny-tools-"));
  const previous = process.env.CODEX_HOME;
  process.env.CODEX_HOME = dir;
  t.after(() => {
    if (previous === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previous;
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { binPath: dir, configPath: join(dir, "config.toml") };
}

test("reports only executable files on absolute paths, without launching them", (t) => {
  const { binPath, configPath } = fixture(t);
  const marker = join(binPath, "executed");
  const binary = join(binPath, "claude");
  writeFileSync(binary, `#!/bin/sh\ntouch "${marker}"\n`, { mode: 0o700 });
  symlinkSync(binary, join(binPath, "agy"));
  mkdirSync(join(binPath, "gemini"));
  writeFileSync(join(binPath, "opencode"), "", { mode: 0o600 });
  const { agents, servers } = toolInventory({
    binPath: `.:relative:${binPath}`,
    configPath,
    codex: binary,
  });
  assert.deepEqual(agents, [
    { name: "codex", path: binary },
    { name: "claude", path: binary },
    { name: "agy", path: join(binPath, "agy") },
    { name: "gemini", path: null },
    { name: "opencode", path: null },
  ]);
  assert.deepEqual(servers, []);
  assert.equal(existsSync(marker), false);
});

test("reads TOML table, nested, inline and quoted entries without exposing configuration values", (t) => {
  const options = fixture(t);
  writeFileSync(
    options.configPath,
    `
model = "private-model"
prompt = """
[mcp_servers.not-a-server]
"""
mcp_servers.inline = { command = "/private/binary", enabled = false }
[mcp_servers."docs-2"]
url = "https://private.invalid"
[mcp_servers."docs-2".env]
SECRET = "private-secret"
enabled = "false"
[mcp_servers.'files_local']
enabled = true
[mcp_servers.foo.http_headers]
Authorization = "Bearer private-token"
# [mcp_servers.fake]
`,
  );
  const inventory = toolInventory(options);
  assert.deepEqual(inventory.servers, [
    { name: "docs-2", enabled: true },
    { name: "files_local", enabled: true },
    { name: "foo", enabled: true },
    { name: "inline", enabled: false },
  ]);
  assert.doesNotMatch(
    JSON.stringify(inventory),
    /private|Authorization|SECRET|not-a-server|fake/,
  );
});

test("only an explicitly selected, locally enabled server is available to a Codex worker", (t) => {
  const { configPath } = fixture(t);
  writeFileSync(
    configPath,
    `
[mcp_servers.alpha]
[mcp_servers.beta]
enabled = false
[mcp_servers.other]
`,
  );
  const blocked = [
    "mcp_servers.alpha.enabled=false",
    "mcp_servers.beta.enabled=false",
    "mcp_servers.other.enabled=false",
  ];
  const settings = {
    enabledTools: ["alpha", "alpha", "beta", "unknown", "x.enabled=true"],
  };
  assert.deepEqual(toolFlags(true, {}), ['web_search="live"', ...blocked]);
  assert.deepEqual(toolFlags(true, settings), [
    'web_search="live"',
    ...blocked.slice(1),
  ]);
  assert.deepEqual(toolFlags(false, settings), [
    'web_search="disabled"',
    ...blocked,
  ]);
  assert.deepEqual(
    toolFlags(true, { enabledTools: "alpha", workerSearch: false }),
    ['web_search="disabled"', ...blocked],
  );
  writeFileSync(
    configPath,
    "[mcp_servers.alpha]\nenabled = false\n[mcp_servers.new]",
  );
  assert.deepEqual(toolFlags(true, settings), [
    'web_search="live"',
    "mcp_servers.alpha.enabled=false",
    "mcp_servers.new.enabled=false",
  ]);
});

test("a malformed config or unsafe override key fails closed without disclosing values", (t) => {
  const options = fixture(t);
  for (const config of [
    'mcp_servers = "private-value"',
    '[mcp_servers."private.name"]',
    '[mcp_servers."private=value"]',
    '[mcp_servers."private value"]',
    '[mcp_servers."private\\nvalue"]',
    '[mcp_servers.hidden]\nenabled = "private-value"',
    '[mcp_servers.hidden]\nurl = "private-unterminated',
  ]) {
    writeFileSync(options.configPath, config);
    const inventory = toolInventory(options);
    assert.deepEqual(inventory.servers, []);
    assert.ok(inventory.error);
    assert.doesNotMatch(JSON.stringify(inventory), /private|hidden/);
    for (const worker of [true, false]) {
      assert.throws(() => toolFlags(worker, {}), { message: inventory.error });
    }
  }
});

test("stored tool choices accept only unique server identifiers", () => {
  assert.deepEqual(enabledToolNames("docs"), []);
  assert.deepEqual(
    enabledToolNames([
      "safe-1",
      "safe-1",
      "",
      "foo.bar",
      "x.enabled=true",
      " foo",
      "arg\n",
      true,
      null,
      "safe_2",
    ]),
    ["safe-1", "safe_2"],
  );
});

test("the CLI adapter supplies separate overrides and keeps coordinator tools disabled", async (t) => {
  const { configPath } = fixture(t);
  writeFileSync(configPath, "[mcp_servers.docs]\n[mcp_servers.notes]");
  const { flags } = await import("../Runtime/agent.mjs");
  const settings = { enabledTools: ["docs"], workerSearch: false };
  for (const worker of [true, false]) {
    const args = flags(worker, settings);
    assert.equal(args.length % 2, 0);
    for (let i = 0; i < args.length; i += 2) assert.equal(args[i], "-c");
    assert.ok(args.includes("features.plugins=false"));
    assert.ok(args.includes("features.apps=false"));
    assert.ok(args.includes("mcp_servers.notes.enabled=false"));
    assert.equal(args.includes("mcp_servers.docs.enabled=false"), !worker);
    assert.deepEqual(
      args.filter((arg) => arg.startsWith("web_search=")),
      ['web_search="disabled"'],
    );
    if (!worker) assert.ok(args.includes("features.shell_tool=false"));
  }
});
