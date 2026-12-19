// Platform contract: `node dist/boot.js` must be a self-contained server entry
// (the deploy zip carries dist/ + package.json only, no node_modules).
// Our server is dependency-free, so copying the sources is enough.
import { mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distServer = path.join(root, "dist/server");
mkdirSync(distServer, { recursive: true });
for (const f of ["index.mjs", "mcp.mjs", "taskgen.mjs", "stand.mjs", "review.mjs", "aigen.mjs"]) {
  copyFileSync(path.join(root, "server", f), path.join(distServer, f));
}
writeFileSync(
  path.join(root, "dist/boot.js"),
  `import "./server/index.mjs";\n`
);
console.log("[postbuild] dist/boot.js + dist/server ready");
