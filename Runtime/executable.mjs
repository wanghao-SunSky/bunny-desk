import { homedir } from "node:os";
import { join, isAbsolute } from "node:path";
import { existsSync } from "node:fs";

export const codex =
  process.env.BUNNY_CODEX_PATH ||
  [
    ...(process.env.PATH || "")
      .split(":")
      .filter((p) => p.startsWith("/"))
      .map((p) => join(p, "codex")),
    join(homedir(), ".local/bin/codex"),
    "/opt/homebrew/bin/codex",
    "/usr/local/bin/codex",
    "/Applications/Codex.app/Contents/Resources/codex",
  ].find((p) => p && isAbsolute(p) && existsSync(p));
