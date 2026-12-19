// Work-sample review: scores a submission against the rubric.
// Primary: Divyam AI (OpenAI-compatible chat completions). Fallback: transparent local heuristic.
//   DIVYAM_API_URL   base URL or full /chat/completions URL
//   DIVYAM_API_KEY   bearer key
//   DIVYAM_MODEL     model name (default "auto")
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const SIGNALS = {
  "root cause": /root.?cause|because|caused by|underlying|why (it|this)/i,
  "trade-offs": /trade.?off|alternative|instead of|downside|versus|vs\.?\s|chose|decided/i,
  "tests": /\btests?\b|unit test|integration|assert|coverage|reproduc/i,
  "monitoring": /monitor|alert|metric|dashboard|log(ging|s)?\b|observab|tracing/i,
  "edge cases": /edge case|failure|retry|timeout|idempot|race|concurren|null|empty|overflow/i,
  "performance/scale": /latency|throughput|index|cache|benchmark|p9[59]|n\+1|complexity|scal/i,
  "rollout/safety": /rollback|rollout|migration|backward|feature flag|canary|deploy/i,
};

function words(s) { return (s || "").trim().split(/\s+/).filter(Boolean); }

export function heuristicReview(sample, sub) {
  const notes = sub.notes || "";
  const wc = words(notes).length;
  const text = `${notes} ${sub.link || ""}`.toLowerCase();

  const depth = clamp(wc / 180, 0, 1) * 30;

  const terms = [...sample.coreSkills, ...sample.spec.flatMap((s) => (s.match(/[A-Za-z][A-Za-z0-9+#.-]{4,}/g) || []))]
    .map((t) => t.toLowerCase());
  const uniq = [...new Set(terms)].slice(0, 25);
  const hit = uniq.filter((t) => text.includes(t)).length;
  const coverage = uniq.length ? clamp(hit / Math.min(uniq.length, 10), 0, 1) * 25 : 0;

  const present = Object.entries(SIGNALS).filter(([, re]) => re.test(notes)).map(([k]) => k);
  const eng = clamp(present.length / 5, 0, 1) * 25;

  const link = (sub.link || "").trim();
  const evidence = /github\.com|gitlab\.com|bitbucket\.org|codesandbox|replit|stackblitz|gist\./i.test(link) ? 10 : /^https?:\/\//i.test(link) ? 5 : 0;

  const done = (sub.checks || []).filter(Boolean).length;
  const deliv = sample.deliverables.length ? (done / sample.deliverables.length) * 10 : 0;

  const overall = Math.round(clamp(depth + coverage + eng + evidence + deliv, 0, 100));

  const strengths = [];
  const gaps = [];
  if (wc >= 120) strengths.push(`Substantive write-up (${wc} words).`); else gaps.push(`Notes are thin (${wc} words). Explain the root cause and your reasoning in 120+ words.`);
  if (present.length) strengths.push(`Covers: ${present.join(", ")}.`);
  const missing = Object.keys(SIGNALS).filter((k) => !present.includes(k)).slice(0, 3);
  if (missing.length) gaps.push(`Not addressed: ${missing.join(", ")}.`);
  if (evidence === 10) strengths.push("Links to a code host as evidence."); else gaps.push(evidence ? "Link isn't a recognisable code repo." : "No solution link — nothing to verify.");
  if (hit < Math.min(uniq.length, 5)) gaps.push(`Barely mentions the job's own stack (${sample.coreSkills.join(", ")}).`);

  const rel = (r) => {
    const toks = (r.toLowerCase().match(/[a-z]{5,}/g) || []);
    return toks.length ? toks.filter((t) => text.includes(t)).length / toks.length : 0;
  };
  const scores = sample.rubric.map((r) => clamp(Math.round((overall / 20) * (0.75 + 0.25 * rel(r))), 0, 5));

  return {
    source: "heuristic",
    sourceLabel: "Local heuristic (Divyam AI not configured)",
    overall,
    scores,
    summary: overall >= 70 ? "Solid, reasoned submission." : overall >= 40 ? "Partial — shows intent but lacks depth or evidence." : "Not enough substance to judge yet.",
    strengths,
    gaps,
    breakdown: [
      { label: "Write-up depth", got: Math.round(depth), max: 30 },
      { label: "Uses the job's stack & spec", got: Math.round(coverage), max: 25 },
      { label: "Engineering reasoning", got: Math.round(eng), max: 25 },
      { label: "Evidence link", got: evidence, max: 10 },
      { label: "Deliverables ticked", got: Math.round(deliv), max: 10 },
    ],
  };
}

function endpoint() {
  const u = process.env.DIVYAM_API_URL;
  if (!u) return null;
  return /chat\/completions\/?$/.test(u) ? u : u.replace(/\/+$/, "") + "/chat/completions";
}


export async function chat(messages) {
  const res = await fetch(endpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DIVYAM_API_KEY}` },
    body: JSON.stringify({ model: process.env.DIVYAM_MODEL || "auto", temperature: 0.4, messages }),
  });
  if (!res.ok) throw new Error(`Divyam AI HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).choices?.[0]?.message?.content ?? "";
}

export const divyamConfigured = () => !!(endpoint() && process.env.DIVYAM_API_KEY);

export function parseJSON(s) {
  try { return JSON.parse(s); } catch { /* try extraction */ }
  const m = s.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* ignore */ } }
  return null;
}

export async function divyamReview(sample, sub, minutes) {
  const prompt = {
    task: sample.title,
    company: sample.company,
    scenario: sample.scenario,
    what_to_fix_or_build: sample.spec,
    deliverables: sample.deliverables,
    deliverables_candidate_marked_done: sample.deliverables.filter((_, i) => sub.checks?.[i]),
    rubric: sample.rubric,
    candidate_notes: sub.notes || "",
    candidate_solution_link: sub.link || "",
    minutes_spent: minutes,
    target_minutes: sample.estimatedMinutes,
  };
  const res = await fetch(endpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DIVYAM_API_KEY}` },
    body: JSON.stringify({
      model: process.env.DIVYAM_MODEL || "auto",
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "You are a strict senior engineer reviewing a hiring work sample. Judge ONLY what the candidate actually wrote. " +
            "Ticked deliverables are self-reported and are not evidence. You cannot open the solution link, so do not credit it as proof; " +
            "note that it is unverified. Empty, generic or copy-paste notes must score low. Do not default to high scores. " +
            'Reply with JSON only: {"scores":[int 0-5 per rubric item, same order],"overall":int 0-100,"summary":string,"strengths":[string],"gaps":[string]}',
        },
        { role: "user", content: JSON.stringify(prompt) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Divyam AI HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "";
  const j = parseJSON(content);
  if (!j || typeof j.overall !== "number") throw new Error("Divyam AI returned an unparseable review");
  return {
    source: "divyam",
    sourceLabel: "Divyam AI review",
    overall: clamp(Math.round(j.overall), 0, 100),
    scores: sample.rubric.map((_, i) => clamp(Math.round(Number(j.scores?.[i] ?? 0)), 0, 5)),
    summary: String(j.summary || ""),
    strengths: (j.strengths || []).map(String).slice(0, 6),
    gaps: (j.gaps || []).map(String).slice(0, 6),
    breakdown: [],
  };
}

export async function reviewSubmission(sample, sub, minutes) {
  if (divyamConfigured()) {
    try { return await divyamReview(sample, sub, minutes); }
    catch (e) {
      const r = heuristicReview(sample, sub);
      r.sourceLabel = `Local heuristic (Divyam AI failed: ${String(e.message).slice(0, 120)})`;
      return r;
    }
  }
  return heuristicReview(sample, sub);
}
