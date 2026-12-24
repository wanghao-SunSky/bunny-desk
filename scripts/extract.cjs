// Run from the pinned MiniMax-AI/minimax-code checkout listed in Runtime/upstream/SOURCE.
const esbuild = require("esbuild");
esbuild.build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      export { initializeAssignments } from "./packages/local-runtime-v2/src/service/assignment/initialize.ts";
      export { assignmentTransitions, SKIP } from "./packages/local-runtime-v2/src/service/session-system/assignment-tasks/repo/transitions.ts";
      export { encodeCriterion, deliverableReader, deliverableSize } from "./packages/local-runtime-v2/src/service/assignment/review-checks/done-checks.ts";
      export { buildReviewPlan } from "./packages/local-runtime-v2/src/service/assignment/review-checks/review-plan.ts";
      export { RespDataType } from "@mavis/agent-core/protocol/agent-message";
    `,
  },
  bundle: true,
  platform: "node",
  format: "esm",
  tsconfig: "tsconfig.standalone.json",
  packages: "external",
  outfile: __dirname + "/../Runtime/upstream/assignments.js",
  plugins: [
    {
      name: "shake",
      setup(b) {
        b.onResolve({ filter: /.*/ }, async (args) => {
          if (args.pluginData) return;
          const r = await b.resolve(args.path, {
            importer: args.importer,
            resolveDir: args.resolveDir,
            kind: args.kind,
            pluginData: true,
          });
          return { ...r, sideEffects: false };
        });
      },
    },
  ],
});
