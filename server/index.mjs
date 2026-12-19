import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mcpCall } from "./mcp.mjs";
import { generateWorkSample } from "./taskgen.mjs";
import { computeStand } from "./stand.mjs";
import { reviewSubmission, divyamConfigured } from "./review.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// deployed (dist/server/) → ../public = dist/public ; local dev (server/) → ../dist/public
const DIST = [path.resolve(__dirname, "../public"), path.resolve(__dirname, "public"), path.resolve(__dirname, "../dist/public")].find(
  (p) => existsSync(path.join(p, "index.html"))
);
const PORT = process.env.PORT || 3000;

const json = (res, code, body) => {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

async function readBody(req) {
  let data = "";
  for await (const chunk of req) data += chunk;
  try { return JSON.parse(data || "{}"); } catch { return {}; }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    // ---- API ----
    if (url.pathname === "/api/mcp" && req.method === "POST") {
      const { tool, args } = await readBody(req);
      if (!tool) return json(res, 400, { error: "tool required" });
      const result = await mcpCall(tool, args || {});
      return json(res, 200, result);
    }

    if (url.pathname === "/api/job" && req.method === "GET") {
      const jobId = url.searchParams.get("id");
      const job = await mcpCall("get_job", { job_id: Number(jobId) });
      // market context for up to 3 must-have skills (in parallel)
      const mustHaves = (job.skills || []).filter((s) => s.includes("(must-have)")).map((s) => s.replace(" (must-have)", "")).slice(0, 3);
      const names = mustHaves.length ? mustHaves : (job.skills || []).slice(0, 3);
      const insights = await Promise.all(names.map(async (skill) => {
        try { return await mcpCall("skill_market_insights", { skill }); } catch { return null; }
      }));
      return json(res, 200, { job, insights: insights.filter(Boolean) });
    }

    if (url.pathname === "/api/work-sample" && req.method === "GET") {
      const jobId = url.searchParams.get("id");
      const { job, insights } = await fetchJobBundle(jobId);
      const sample = generateWorkSample(job, insights);
      return json(res, 200, sample);
    }

    if (url.pathname === "/api/stand" && req.method === "POST") {
      const body = await readBody(req);
      try { return json(res, 200, await computeStand(body)); }
      catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }

    if (url.pathname === "/api/config" && req.method === "GET") {
      return json(res, 200, { divyam: divyamConfigured() });
    }

    if (url.pathname === "/api/review" && req.method === "POST") {
      const { jobId, notes, link, checks, elapsed } = await readBody(req);
      if (!jobId) return json(res, 400, { error: "jobId required" });
      const { job, insights } = await fetchJobBundle(jobId);
      const sample = generateWorkSample(job, insights);
      const review = await reviewSubmission(sample, { notes, link, checks }, Math.max(1, Math.round((elapsed || 0) / 60)));
      return json(res, 200, review);
    }

    // ---- static ----
    if (req.method === "GET") {
      let p = decodeURIComponent(url.pathname);
      if (p === "/") p = "/index.html";
      const file = path.join(DIST, p);
      const safe = path.normalize(file).startsWith(DIST);
      if (safe && existsSync(file)) {
        try {
          const content = await readFile(file);
          const ext = path.extname(file);
          const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".ico": "image/x-icon" }[ext] || "application/octet-stream";
          res.writeHead(200, { "Content-Type": mime });
          return res.end(content);
        } catch { /* fall through to SPA */ }
      }
      // SPA fallback
      const html = await readFile(path.join(DIST, "index.html"));
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(html);
    }
    json(res, 404, { error: "not found" });
  } catch (err) {
    console.error(err);
    json(res, 500, { error: String(err.message || err) });
  }
});

async function fetchJobBundle(jobId) {
  const job = await mcpCall("get_job", { job_id: Number(jobId) });
  const mustHaves = (job.skills || []).filter((s) => s.includes("(must-have)")).map((s) => s.replace(" (must-have)", "")).slice(0, 3);
  const names = mustHaves.length ? mustHaves : (job.skills || []).slice(0, 3);
  const insights = (await Promise.all(names.map(async (skill) => {
    try { return await mcpCall("skill_market_insights", { skill }); } catch { return null; }
  }))).filter(Boolean);
  return { job, insights };
}

if (!DIST) {
  console.error("[prove-it] build output not found — run `npm run build` first");
  process.exit(1);
}

server.listen(PORT, () => console.log(`[prove-it] server on http://localhost:${PORT}`));
