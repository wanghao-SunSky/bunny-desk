// In the pinned minimax-code tree, pnpm@9.12.0 install --frozen-lockfile --ignore-scripts.
// From Bunny Desk, node scripts/bundle-official.mjs /path/to/minimax-code [output-dir].
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire, isBuiltin } from "node:module";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  readdirSync,
  existsSync,
  statSync,
} from "node:fs";

const commit = "83d6ef829e74471eef2ab0adfac9fad361c71967";
if (!process.argv[2])
  throw new Error("Expected a minimax-code checkout at " + commit);
const root = path.resolve(process.argv[2]);
const hash = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
const lockHash = hash(path.join(root, "pnpm-lock.yaml"));
if (
  lockHash !==
    "54b85578c04933f70201745e22d796fdc7ed8154e3500ed587b4bc30453c1a4a" ||
  (existsSync(path.join(root, ".git")) &&
    execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim() !== commit)
)
  throw new Error("Expected MiniMax-AI/minimax-code at " + commit);
const publicManifest = path.join(root, "release/public-source.json");
if (
  hash(publicManifest) !==
  "b9d433652d509a92a1f6fb88436c7672f933fa1999f74371e6d6d49ec9b929c9"
)
  throw new Error("Unexpected upstream publication manifest");
const published = new Set(
  JSON.parse(readFileSync(publicManifest, "utf8")).files,
);
const assets = new Set([""]);
for (const file of published) {
  const name = file.match(
    /^packages\/(?:local-runtime\/assets|local-runtime-v2\/assets\/agents)\/(.+)$/,
  )?.[1];
  if (!name) continue;
  for (let item = name; item !== "."; item = path.dirname(item))
    assets.add(item);
}
const outdir = path.resolve(
  process.argv[3] ||
    fileURLToPath(new URL("../Runtime/upstream/bunny", import.meta.url)),
);
const requireSource = createRequire(path.join(root, "package.json"));
const { build } = requireSource("esbuild");
const helper = (name) =>
  import(pathToFileURL(path.join(root, "scripts/lib/", name + ".mjs")));
const { copyLocalRuntimeAssets } = await helper("local-runtime-assets");
const { createTuiBundleModuleLocationConfig } = await helper(
  "tui-npm-bundle-profile",
);
const { shouldCopyTuiRuntimeResource } = await helper("tui-package-privacy");
const { TUI_DISABLED_BUILTIN_SKILL_NAMES } = await helper("builtin-skills");
const { cliBuildVersion, cliExternalModules } = await helper("cli-release");
const version = cliBuildVersion(root);
if (version !== "0.8.5")
  throw new Error(
    "Check the original Bunny interfaces and update the pinned release before rebuilding.",
  );
const location = createTuiBundleModuleLocationConfig();
mkdirSync(outdir, { recursive: true });
const common = {
  absWorkingDir: root,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  tsconfig: path.join(root, "tsconfig.standalone.json"),
  plugins: [
    {
      // The public compatibility layer exposes an array. A full background
      // service returns {items}. The original status reader assumes only the latter.
      name: "bunny-desk-runtime",
      setup(esbuild) {
        // Upstream batches desktop reports under one empty key. Desk has
        // multiple local conversations, so only batch work in the same one.
        esbuild.onLoad(
          { filter: /service\/assignment\/state\/origin-routing\.ts$/ },
          ({ path }) => {
            const source = readFileSync(path, "utf8");
            const before = ": '';";
            if (source.split(before).length !== 2)
              throw new Error(
                "Review desktop report routing on this upstream revision",
              );
            return {
              loader: "ts",
              contents:
                source.replace(
                  before,
                  ": desktopScopes.get(pending.item.sessionId) ?? pending.item.sessionId;",
                ) +
                "\nexport const desktopScopes = new Map<string,string>();\n",
            };
          },
        );
        // The desktop host owns its isolated profile. Never load global CLI
        // settings during error reporting or issue background network queries.
        esbuild.onLoad(
          { filter: /packages\/config\/src\/telemetry-policy\.ts$/ },
          () => ({
            loader: "ts",
            contents:
              "export const isBackgroundNetworkDisabled = () => true; export const isTelemetryChannelEnabled = () => false;",
          }),
        );
        esbuild.onLoad(
          {
            filter: /service\/assignment\/orchestration\/status\.service\.ts$/,
          },
          ({ path }) => {
            const source = readFileSync(path, "utf8");
            const before = "const { items } = await background.list({";
            const after = "return items.some(";
            if (!source.includes(before) || !source.includes(after))
              throw new Error(
                "Review background task list on this upstream revision",
              );
            return {
              loader: "ts",
              contents: source
                .replace(before, "const result = await background.list({")
                .replace(
                  after,
                  "const items = Array.isArray(result) ? result : result.items;\n  return items.some(",
                ),
            };
          },
        );
      },
    },
  ],
  // The runtime's BYOK request uses the host's fetchImpl. All bundled fallback
  // fetch calls fail locally, including optional diagnostics and remote reviews.
  banner: {
    js:
      location.banner +
      '\nconst __bunnyDeskLocalOnly = async () => { throw new Error("Bunny Desk has no remote transport"); };',
  },

  define: {
    ...location.define,
    // Stdout carries the desktop JSONL protocol, including on first-run migration.
    "console.log": "console.error",
    "console.info": "console.error",
    "console.debug": "console.error",
    fetch: "__bunnyDeskLocalOnly",
    "globalThis.fetch": "__bunnyDeskLocalOnly",
    __CLI_VERSION__: JSON.stringify(version),
    __CLI_CHANNEL__: '"source"',
    __IS_NPM_BUILD__: "true",
    __BUILD_PROFILE__: '"tui"',
    __TUI_BUILD_ENV__: '"prod"',
    __TUI_BUILD_VARIANT__: '"standard"',
    __TUI_NPM_DIST_TAG__: '"latest"',
  },
  minifyWhitespace: true,
  minifyIdentifiers: true,
  legalComments: "linked",
  external: [...cliExternalModules, "gpt-tokenizer"],
  metafile: true,
};
const result = await build({
  ...common,
  outfile: path.join(outdir, "engine.mjs"),
  stdin: {
    contents: [
      'export { createLocalRuntimeHostV2 } from "./packages/local-runtime-v2/src/runtime.ts";',
      'export { resolveConfigFromRaw } from "./packages/config/src/config.ts";',
      'export { TuiConversationAccess } from "./packages/tui/src/runtime/adapters/conversation-access.ts";',
      'export { configureLocalRuntimeLogging } from "./packages/shared/src/local-runtime-logging/index.ts";',
      'export { desktopScopes } from "./packages/local-runtime-v2/src/service/assignment/state/origin-routing.ts";',
      'export { PermissionReply } from "./packages/protocol/src/local.ts";',
    ].join("\n"),
    sourcefile: "bunny-desk-entry.ts",
    loader: "ts",
    resolveDir: root,
  },
});
const workers = await build({
  ...common,
  outdir,
  entryPoints: {
    "image-resize-worker":
      "third_party/pi-mono/packages/coding-agent/src/utils/image-resize-worker.ts",
    "browser-program-worker":
      "packages/local-runtime-v2/src/service/browser-use/program/browser-program-worker.ts",
    "quickjs-worker":
      "packages/harness/src/agent-host/runner/ptc/quickjs-worker.ts",
  },
});
for (const [source, name] of [
  ["@silvia-odwyer/photon-node/photon_rs_bg.wasm", "photon_rs_bg.wasm"],
  ["@jitl/quickjs-wasmfile-release-sync/wasm", "emscripten-module.wasm"],
])
  copyFileSync(requireSource.resolve(source), path.join(outdir, name));

copyLocalRuntimeAssets({
  repositoryRoot: root,
  outputDir: outdir,
  filter: (name) => assets.has(name) && shouldCopyTuiRuntimeResource(name),
  excludedBuiltinSkillNames: [
    ...TUI_DISABLED_BUILTIN_SKILL_NAMES,
    ...readdirSync(
      path.join(root, "packages/local-runtime/assets/skills"),
    ).filter((name) => name !== "bunny-task"),
  ],
});

const outputs = Object.values({
  ...result.metafile.outputs,
  ...workers.metafile.outputs,
});
const inputs = [
  ...new Set(outputs.flatMap((o) => Object.keys(o.inputs))),
].sort();
const upstream = inputs.filter(
  (k) =>
    !k.includes("node_modules/") && path.basename(k) !== "bunny-desk-entry.ts",
);
if (upstream.some((k) => !published.has(k)))
  throw new Error("Unexpected source outside the pinned checkout");
const imports = [
  ...new Set(
    outputs
      .flatMap((o) => o.imports.map((i) => i.path))
      .filter((k) => !isBuiltin(k)),
  ),
].sort();
// ws runs without its two optional native accelerators on modern Node.js.
for (const name of imports) {
  if (
    ![
      "bufferutil",
      "utf-8-validate",
      "better-sqlite3",
      "gpt-tokenizer/encoding/o200k_base",
    ].includes(name)
  )
    throw new Error("Untracked runtime dependency: " + name);
}
const notices = [
  "LICENSE",
  "NOTICE",
  "LICENSE-STATUS.md",
  "THIRD_PARTY_NOTICES.md",
  "third_party/pi-mono/LICENSE",
  "third_party/pi-mono/MINIMAX_CHANGES.md",
  "third_party/sandbox-runtime/LICENSE",
  "third_party/sandbox-runtime/README.md",
  "third_party/sandbox-runtime/upstream.json",
  "packages/tui/THIRD_PARTY_NOTICES.md",
  "packages/agent-core/THIRD_PARTY_NOTICES.md",
  "packages/local-runtime-v2/THIRD_PARTY_NOTICES.md",
];
for (const relative of notices) {
  const dest = path.join(outdir, relative);
  mkdirSync(path.dirname(dest), { recursive: true });
  copyFileSync(path.join(root, relative), dest);
}

// Two npm tarballs omit the license published in their repositories.
// Keep the tagged originals in the tree so rebuilding requires no network.
const pinnedLicenses = ["saxes-6.0.0", "drizzle-orm-0.45.2"];
mkdirSync(path.join(outdir, "licenses"), { recursive: true });
for (const name of pinnedLicenses) {
  const file = "licenses/" + name + ".txt";
  const source = fileURLToPath(
    new URL("../Runtime/upstream/bunny/" + file, import.meta.url),
  );
  const dest = path.join(outdir, file);
  if (source !== dest) copyFileSync(source, dest);
}

function licenseText(dir, meta) {
  const read = (file) => readFileSync(path.join(dir, file), "utf8").trim();
  const documents = readdirSync(dir)
    .filter((name) => /^(?:licen[sc]e|copying|notice)/i.test(name))
    .sort()
    .map(read);
  const key = meta.name + "-" + meta.version;
  if (pinnedLicenses.includes(key))
    documents.push(
      readFileSync(path.join(outdir, "licenses", key + ".txt"), "utf8").trim(),
    );
  if (["isarray-1.0.0", "data-uri-to-buffer-4.0.1"].includes(key))
    documents.push(
      read("README.md")
        .split(/\n(?:## )?License\n/)
        .at(-1)
        .trim()
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">"),
    );
  if (key === "pako-1.0.11")
    documents.push(read("lib/zlib/inflate.js").split("\n\n")[1]);
  if (!documents.length || documents.some((text) => !text))
    throw new Error("Missing bundled npm notice for " + key);
  return documents.join("\n\n");
}

const packages = new Map();
const dirs = new Set(
  inputs
    .map((name) => name.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1])
    .filter(Boolean),
);
for (const name of [...dirs].sort()) {
  const dir = path.join(root, name);
  const meta = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  const key = meta.name + "@" + meta.version + " (" + meta.license + ")";
  const text = licenseText(dir, meta);
  if (packages.has(key) && packages.get(key) !== text)
    throw new Error("Conflicting notices for " + key);
  packages.set(key, text);
}
const dependencies = [...packages.keys()].sort();
writeFileSync(
  path.join(outdir, "npm-THIRD-PARTY-NOTICES.txt"),
  dependencies.map((key) => key + "\n" + packages.get(key)).join("\n\n") + "\n",
);

// Use an allowlist for packaging. Ignore stray files in the build directory.
const files = [
  ...notices,
  ...pinnedLicenses.map((name) => "licenses/" + name + ".txt"),
  ...Object.keys({
    ...result.metafile.outputs,
    ...workers.metafile.outputs,
  }).map((k) => path.basename(k)),
  "photon_rs_bg.wasm",
  "emscripten-module.wasm",
  "npm-THIRD-PARTY-NOTICES.txt",
  ...readdirSync(path.join(outdir, "assets"), { recursive: true })
    .map((k) => "assets/" + k)
    .filter((k) => statSync(path.join(outdir, k)).isFile()),
].sort();
const checksums = Object.fromEntries(
  files.map((name) => [name, hash(path.join(outdir, name))]),
);
writeFileSync(
  path.join(outdir, "source-files.json"),
  JSON.stringify(
    {
      version,
      commit,
      lockHash,
      esbuild: requireSource("esbuild").version,
      upstream,
      imports,
      dependencies,
      files: checksums,
    },
    null,
    2,
  ) + "\n",
);
console.log({
  version,
  commit,
  files: files.length,
  upstreamModules: upstream.length,
  npmDependencies: dependencies.length,
  imports,
});
