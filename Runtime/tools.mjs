import { accessSync, constants, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { parse } from "smol-toml";

const programs = ["codex", "claude", "agy", "gemini", "opencode"];
const toolName = /^[a-zA-Z0-9_-]+$/;

export function enabledToolNames(value) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter((name) => typeof name === "string" && toolName.test(name)),
    ),
  ];
}

function readServers(
  configPath = join(
    process.env.CODEX_HOME || join(homedir(), ".codex"),
    "config.toml",
  ),
) {
  let config;
  try {
    config = parse(readFileSync(configPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { servers: [] };
    return {
      servers: [],
      error: "无法读取 Codex 工具配置，请检查 config.toml。",
    };
  }
  const entries = config.mcp_servers ?? {};
  const table = (v) =>
    v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date);
  const invalid = {
    servers: [],
    error: "请检查 config.toml 中的 MCP 服务名和启用状态。",
  };
  if (!table(entries)) return invalid;
  const servers = [];
  for (const name of Object.keys(entries).sort()) {
    const server = entries[name];
    if (
      !toolName.test(name) ||
      !table(server) ||
      (server.enabled !== undefined && typeof server.enabled !== "boolean")
    )
      return invalid;
    servers.push({ name, enabled: server.enabled !== false });
  }
  return { servers };
}

function executable(path) {
  if (!path || !isAbsolute(path)) return false;
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function toolInventory({ binPath, configPath, codex } = {}) {
  const folders = (binPath ?? process.env.PATH ?? "")
    .split(delimiter)
    .filter(isAbsolute);
  if (binPath === undefined) {
    folders.push(
      join(homedir(), ".local/bin"),
      join(homedir(), ".opencode/bin"),
      "/opt/homebrew/bin",
      "/usr/local/bin",
      "/Applications/Codex.app/Contents/Resources",
    );
    codex ??= process.env.BUNNY_CODEX_PATH;
  }
  const agents = programs.map((name) => {
    const paths =
      name === "codex" && codex ? [codex] : folders.map((p) => join(p, name));
    return { name, path: paths.find(executable) ?? null };
  });
  return { agents, ...readServers(configPath) };
}

export function toolFlags(worker, settings = {}) {
  const inventory = readServers();
  if (inventory.error) throw Error(inventory.error);
  const allowed = new Set(
    worker === true ? enabledToolNames(settings.enabledTools) : [],
  );
  const search = worker === true && settings.workerSearch !== false;
  const flags = [search ? 'web_search="live"' : 'web_search="disabled"'];
  for (const { name, enabled } of inventory.servers) {
    if (!enabled || !allowed.has(name))
      flags.push(`mcp_servers.${name}.enabled=false`);
  }
  return flags;
}
