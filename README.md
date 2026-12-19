# PROVE/IT — test the job, not the JD

Built for hirist Techground (19 Dec 2026) on the **hirist MCP**. Directions covered:
**04 — test me on the actual job** (core), **05 — honest from the start** (JD honesty scoring),
**03 — where I stand** (application outcome intel), **02 — stand out** (the work sample card).

## What it does

1. **Search real hirist jobs** (`search_jobs`) with skill/city/experience/salary filters.
2. **Inspect before you apply**: full JD, live application funnel (`get_job`), and market context
   for the must-have skills (`skill_market_insights`).
3. **Generate a work sample derived from the actual JD** — a 30–75 min task in the job's real
   domain (backend/frontend/data/devops/mobile), with deliverables and a reviewer rubric.
   Deterministic per job id: same job → same task, so demos are reproducible.
4. **JD honesty check**: transparency score (0–100) with findings — salary vs market band,
   skills listed but absent from the JD text, buzzword density, JD specificity,
   seniority-vs-pay mismatch, funnel red flags.
5. **Work sample card**: checklist + timer + notes + solution link, self-review rubric sliders,
   readiness & honesty dials, copyable markdown/JSON to attach anywhere.
6. **Where I stand**: pick any of the 1L candidates — every application pulled (`list_applications`),
   each with a blunt verdict: active / rejected / ghosted (no recruiter action in 21+ days),
   response rate, status breakdown.

## Run

```bash
npm install
npm run dev      # MCP proxy server :8787 + Vite :3000
# or production:
npm run build && npm start   # serves dist/ on :8787
```

Set `HIRIST_KEY` (hirist MCP) and optionally `DIVYAM_API_URL`, `DIVYAM_API_KEY`, `DIVYAM_MODEL` (see `.env.example`). On networks that re-sign TLS, run Node with `NODE_OPTIONS=--use-system-ca`.
Everything is read-only.

## Stack

- Frontend: React 19 + TypeScript + Vite + Tailwind + shadcn/ui
- Backend: zero-dependency Node HTTP server (`server/index.mjs`) — MCP proxy (SSE→JSON),
  task generation & honesty analysis (`server/taskgen.mjs`), candidate standings
- Data: hirist MCP only. No other database. Work logs persist in `localStorage`.
- PWA: installable, offline shell via service worker.

## Repo layout

```
server/     MCP client + API + static serving
src/views/  SearchView · JobView · TaskView · CardView · StandView
public/     manifest + icons
```
