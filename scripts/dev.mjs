// Dev launcher: MCP server (8787) + Vite (3000)
import { spawn } from "node:child_process";

const procs = [
  spawn("node", ["server/index.mjs"], { stdio: "inherit", env: { ...process.env, PORT: "8787" } }),
  spawn("npx", ["vite"], { stdio: "inherit" }),
];
const kill = () => { procs.forEach((p) => p.kill("SIGTERM")); process.exit(0); };
process.on("SIGINT", kill);
process.on("SIGTERM", kill);
procs.forEach((p) => p.on("exit", (code) => { if (code) kill(); }));
