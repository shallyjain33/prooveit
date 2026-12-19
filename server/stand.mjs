// "Where I stand": benchmark ONE person (the user) against a cohort of similar candidates
// and the open jobs that fit their profile. Everything comes from the hirist MCP.
import { mcpCall } from "./mcp.mjs";
import { analyzeStand } from "./taskgen.mjs";

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const lit = (s) => `'${String(s).replace(/['\\;]/g, "")}'`;
const SAFE = /^[A-Za-z0-9 +#.\-/&()]{1,40}$/;
const sql = async (q) => (await mcpCall("run_sql", { sql: q })).rows || [];
const num = (v) => (v == null ? 0 : Number(v));

async function canonicalSkills(raw) {
  const wanted = [...new Set(raw.map((s) => s.trim()).filter((s) => SAFE.test(s)))].slice(0, 12);
  if (!wanted.length) return { skills: [], unknown: [] };
  const rows = await sql(`SELECT DISTINCT skill FROM job_skills WHERE LOWER(skill) IN (${wanted.map((s) => lit(s.toLowerCase())).join(",")})`);
  const byLower = new Map(rows.map((r) => [r.skill.toLowerCase(), r.skill]));
  const skills = wanted.map((w) => byLower.get(w.toLowerCase())).filter(Boolean);
  const unknown = wanted.filter((w) => !byLower.has(w.toLowerCase()));
  return { skills, unknown };
}

export async function computeStand(input) {
  let profile = {
    name: input.name || "You",
    skills: input.skills || [],
    exp: Number(input.exp),
    city: input.city || "",
    expectedCtc: input.expectedCtc === "" || input.expectedCtc == null ? null : Number(input.expectedCtc),
    candidateId: input.candidateId ? Number(input.candidateId) : null,
  };

  // Optional: pull my real hirist profile + my applications
  let own = null;
  if (profile.candidateId) {
    const cand = await mcpCall("get_candidate", { candidate_id: profile.candidateId, applications_limit: 100 });
    if (!profile.skills.length) profile.skills = cand.skills || [];
    if (!Number.isFinite(profile.exp)) profile.exp = Number(cand.total_experience_yrs);
    if (!profile.city) profile.city = cand.current_city || "";
    if (profile.expectedCtc == null) profile.expectedCtc = cand.expected_ctc_lpa ?? null;
    if (!input.name) profile.name = cand.name;
    try {
      const apps = await mcpCall("list_applications", { candidate_id: profile.candidateId, limit: 50 });
      own = analyzeStand(cand, apps.results || apps);
    } catch { /* optional */ }
  }

  if (!Number.isFinite(profile.exp)) throw new Error("Years of experience is required.");
  const { skills, unknown } = await canonicalSkills(profile.skills);
  if (!skills.length) throw new Error(`None of your skills matched hirist's skill list${unknown.length ? ` (${unknown.join(", ")})` : ""}. Try names like Python, React, Java, AWS.`);

  const S = skills.map(lit).join(",");
  const X = profile.exp;
  const minOverlap = Math.min(2, skills.length);
  const lo = Math.max(0, X - 2), hi = X + 2;

  const peersCTE = `WITH peers AS (
    SELECT c.id, c.expected_ctc_lpa ctc, COUNT(*) overlap
    FROM candidates c JOIN candidate_skills s ON s.candidate_id=c.id AND s.skill IN (${S})
    WHERE c.total_experience_yrs BETWEEN ${lo} AND ${hi}
    ${profile.candidateId ? `AND c.id <> ${profile.candidateId}` : ""}
    GROUP BY c.id, c.expected_ctc_lpa HAVING overlap >= ${minOverlap})`;
  const x = profile.expectedCtc;

  const cityClause = profile.city && SAFE.test(profile.city)
    ? `AND j.id IN (SELECT jl.job_id FROM job_locations jl JOIN cities ci ON ci.id=jl.city_id WHERE ci.name=${lit(profile.city)})`
    : "";
  const jobsQ = (withCity) => `SELECT j.id, j.title, co.name company, j.min_salary_lpa lo, j.max_salary_lpa hi, j.salary_disclosed sd,
      j.applications_count apps, SUM(js.is_mandatory) mand, SUM(js.is_mandatory AND js.skill IN (${S})) mand_hit,
      SUM(js.skill IN (${S})) hit, COUNT(*) total
    FROM jobs j JOIN job_skills js ON js.job_id=j.id LEFT JOIN companies co ON co.id=j.company_id
    WHERE j.status='active' AND j.min_experience_yrs<=${X} AND j.max_experience_yrs>=${X}
      AND j.id IN (SELECT job_id FROM job_skills WHERE skill IN (${S}))
      ${withCity ? cityClause : ""}
    GROUP BY j.id, j.title, co.name, j.min_salary_lpa, j.max_salary_lpa, j.salary_disclosed, j.applications_count
    ORDER BY hit DESC, j.posted_at DESC LIMIT 400`;

  const [cohortR, outcomeR, gapR, jobsLocal] = await Promise.all([
    sql(`${peersCTE} SELECT COUNT(*) n, AVG(ctc) avg_ctc, ${x != null ? `SUM(ctc < ${x})` : "0"} below, ${x != null ? `SUM(ctc = ${x})` : "0"} equal FROM peers`).catch(() => []),
    sql(`${peersCTE} SELECT COUNT(DISTINCT a.candidate_id) applicants, COUNT(*) apps,
        COUNT(DISTINCT CASE WHEN a.status IN ('Shortlisted','Downloaded') THEN a.candidate_id END) got_shortlist,
        SUM(a.status IN ('Shortlisted','Downloaded')) sl, SUM(a.status='Rejected') rj,
        SUM(a.status IN ('Viewed','Downloaded','Shortlisted','Rejected')) seen
      FROM applications a JOIN peers p ON p.id=a.candidate_id`).catch(() => []),
    sql(`${peersCTE} SELECT s.skill, COUNT(*) n FROM candidate_skills s JOIN peers p ON p.id=s.candidate_id
      WHERE s.skill NOT IN (${S}) GROUP BY s.skill ORDER BY n DESC LIMIT 6`).catch(() => []),
    sql(jobsQ(true)).catch(() => []),
  ]);

  let jobs = jobsLocal;
  let cityNote = profile.city && cityClause ? `in ${profile.city}` : "in any city";
  if (cityClause && jobs.length < 5) { jobs = await sql(jobsQ(false)).catch(() => []); cityNote = `in any city (fewer than 5 matches in ${profile.city})`; }

  const cohort = cohortR[0] || {};
  const outcome = outcomeR[0] || {};
  const n = num(cohort.n);

  // ---- market fit ----
  const cov = (j) => (num(j.mand) > 0 ? num(j.mand_hit) / num(j.mand) : num(j.hit) / Math.max(1, num(j.total)));
  const strong = jobs.filter((j) => cov(j) >= 0.6);
  const disclosed = jobs.filter((j) => num(j.sd) === 1 && x != null);
  const payOk = disclosed.filter((j) => num(j.hi) >= x);

  // Skills the jobs ask for that I don't have
  let wanted = [];
  if (jobs.length) {
    const ids = jobs.slice(0, 150).map((j) => num(j.id)).join(",");
    wanted = await sql(`SELECT skill, SUM(is_mandatory) must, COUNT(*) n FROM job_skills WHERE job_id IN (${ids}) AND skill NOT IN (${S})
      GROUP BY skill ORDER BY n DESC LIMIT 6`).catch(() => []);
  }

  // ---- criteria (each 0-100, weighted) ----
  const c1 = jobs.length ? Math.round((strong.length / jobs.length) * 100) : 0;
  const c2 = disclosed.length ? Math.round((payOk.length / disclosed.length) * 100) : null;
  const ratio = strong.length ? n / strong.length : n ? 99 : 0;
  const c3 = Math.round(100 / (1 + ratio / 8));
  const shortlistRate = num(outcome.apps) ? num(outcome.sl) / num(outcome.apps) : 0;
  const peerShare = num(outcome.applicants) ? num(outcome.got_shortlist) / num(outcome.applicants) : 0;
  const c4 = Math.round(clamp(peerShare * 100, 0, 100));

  const criteria = [
    { key: "fit", label: "Skill fit with open jobs", weight: 35, score: c1,
      detail: `${strong.length} of the ${jobs.length}${jobs.length >= 400 ? " closest-matching" : ""} active jobs ${cityNote} (for your experience level) have ≥60% of their must-have skills covered by yours.` },
    { key: "pay", label: "Salary realism", weight: 25, score: c2,
      detail: c2 == null ? "Add your expected CTC to check this." : `${payOk.length} of ${disclosed.length} matching jobs with a disclosed salary pay up to or above ₹${x}L.` },
    { key: "crowd", label: "Crowd (cohort vs strong-fit jobs)", weight: 20, score: c3,
      detail: `${n.toLocaleString()} similar candidates compete for ${strong.length} strong-fit jobs (${strong.length ? ratio.toFixed(1) : "—"} candidates per job).` },
    { key: "traction", label: "What similar candidates get", weight: 20, score: c4,
      detail: num(outcome.applicants)
        ? `${Math.round(peerShare * 100)}% of similar candidates who applied got at least one shortlist; ${(shortlistRate * 100).toFixed(1)}% of their applications were shortlisted.`
        : "No application data for similar candidates." },
  ];
  const active = criteria.filter((c) => c.score != null);
  const wsum = active.reduce((a, c) => a + c.weight, 0);
  const score = wsum ? Math.round(active.reduce((a, c) => a + c.score * c.weight, 0) / wsum) : 0;

  const tier = score >= 70 ? "strong" : score >= 45 ? "competitive" : "uphill";
  const ctcPct = x != null && n ? Math.round(((num(cohort.below) + num(cohort.equal) / 2) / n) * 100) : null;

  return {
    profile: { ...profile, skills, unknownSkills: unknown },
    cohort: {
      definition: `Candidates with ${X - lo === 2 ? `${lo}–${hi}` : `${lo}–${hi}`} years of experience who share at least ${minOverlap} of your ${skills.length} skills (${skills.join(", ")}).`,
      size: n,
      avgExpectedCtc: cohort.avg_ctc != null ? Math.round(Number(cohort.avg_ctc) * 10) / 10 : null,
      yourCtcPercentile: ctcPct,
      applicants: num(outcome.applicants),
      shortlistRate: Math.round(shortlistRate * 1000) / 10,
      recruiterActionRate: num(outcome.apps) ? Math.round((num(outcome.seen) / num(outcome.apps)) * 1000) / 10 : null,
    },
    score,
    tier,
    headline:
      tier === "strong" ? `You're well placed: ${strong.length} strong-fit jobs and a manageable crowd.`
      : tier === "competitive" ? `You're competitive, but not a standout — ${n.toLocaleString()} similar candidates are chasing the same roles.`
      : `Uphill right now: ${strong.length ? "the crowd is large relative to fitting jobs" : "few open jobs fit your skills at your experience"}.`,
    criteria,
    skillGaps: wanted.map((w) => ({ skill: w.skill, jobs: num(w.n), mustHave: num(w.must) })),
    peerSkills: gapR.map((g) => ({ skill: g.skill, peers: num(g.n), pct: n ? Math.round((num(g.n) / n) * 100) : 0 })),
    topJobs: [...strong].sort((a, b) => cov(b) - cov(a) || num(a.apps) - num(b.apps)).slice(0, 6).map((j) => ({
      id: num(j.id), title: j.title, company: j.company, coverage: Math.round(cov(j) * 100),
      salary: num(j.sd) === 1 ? `₹${j.lo}–${j.hi}L` : "undisclosed", applications: num(j.apps),
    })),
    own,
    ownVsPeers: own && num(outcome.apps) ? {
      yourResponseRate: own.responseRate,
      peerRecruiterActionRate: Math.round((num(outcome.seen) / num(outcome.apps)) * 100),
    } : null,
  };
}
