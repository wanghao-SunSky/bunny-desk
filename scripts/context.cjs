// Run from the MiniMax-AI/minimax-code checkout pinned in Runtime/upstream/SOURCE.
// Keep the original precheck and its budgets. Only the two Drizzle reads use the
// desk's append-only message list instead of the desktop app's FTS tables.
const esbuild = require("esbuild");
const { join } = require("node:path");
const service = "./packages/local-runtime-v2/src/service";
const search = service + "/session-system/messages/search-index";
esbuild.build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      export { precheckConversation } from "${service}/bunny/conversation-search/precheck.ts";
      export { BunnyMemoryFileStore } from "${service}/bunny/memory/file-store.ts";
      export { parseMemory } from "${service}/bunny/memory/format.ts";
      export { redactMemorySecrets } from "${service}/memory-system/secret-redactor.ts";
      export { estimateCharsToTokensCjkAware } from "@mavis/context-manager";
    `,
  },
  bundle: true,
  platform: "node",
  format: "esm",
  charset: "utf8",
  tsconfig: "tsconfig.standalone.json",
  packages: "external",
  outfile: join(__dirname, "../Runtime/upstream/context.js"),
  plugins: [
    {
      name: "desk-message-reads",
      setup(build) {
        build.onResolve({ filter: /session-system\/index\.js$/ }, (args) => {
          if (args.importer.endsWith("/conversation-search/precheck.ts"))
            return { path: "messages", namespace: "desk" };
        });
        build.onLoad({ filter: /.*/, namespace: "desk" }, () => ({
          resolveDir: process.cwd(),
          contents: `
          export { defaultSearchTokenizer } from "${search}/tokenizer.ts";
          export { formatMessageTime, snippetAround } from "${search}/search.ts";
          export const findTermMessages = (db, query) => db.findTermMessages(query);
          export const indexedMessageTime = (db) => db.beforeMs;
        `,
        }));
        build.onResolve({ filter: /.*/ }, async (args) => {
          if (args.pluginData) return;
          const resolved = await build.resolve(args.path, {
            importer: args.importer,
            resolveDir: args.resolveDir,
            kind: args.kind,
            pluginData: true,
          });
          return { ...resolved, sideEffects: false };
        });
      },
    },
  ],
});
