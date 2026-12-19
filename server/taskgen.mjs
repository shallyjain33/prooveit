// Work-sample generation + JD honesty analysis.
// Deterministic per job_id so a demo is reproducible. Pure functions, no I/O.

// ---------- seeded rng ----------
function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// ---------- archetype classification ----------
const BUCKETS = {
  backend: {
    match: ["java", "golang", "go", "node", "spring", "microservice", "api", "backend", "postgres", "mysql", "redis", "kafka", "rest", "django", "flask", "rails", "c++", "csharp", ".net", "graphql"],
    scenario: (j, rng) => pick(rng, [
      `${j.company}'s core service handles ${pick(rng, ["order processing", "payment reconciliation", "user onboarding", "inventory sync", "notification dispatch"])}. Last night's deploy introduced a regression: a batch of requests is silently double-processing records under load.`,
      `You join a team owning ${j.company}'s busiest API. On-call just paged you: latency on the primary endpoint has doubled, and a small percentage of writes are being lost when two services race each other.`,
      `${j.company} is extending its platform with a new partner integration. The contract is defined; the implementation behind it has two bugs and no tests, and it goes to staging tomorrow.`,
    ]),
    spec: (skills, rng) => [
      `A service written in ${skills[0] || "the team's primary language"} processes incoming events. Under concurrent load the same event is handled twice — find the flaw and make processing idempotent.`,
      `One endpoint returns stale data after writes. Trace the cache/invalidation path and fix the consistency window.`,
      `A background job re-runs on every deploy, replaying ${pick(rng, ["hours", "days"])} of already-processed work. Make restarts safe.`,
    ],
    deliverables: [
      "A patch that fixes the bugs (diff or repo link)",
      "A short note: root cause, in 3 sentences",
      "One test proving the double-processing case can no longer happen",
      "What you would monitor to catch this in production",
    ],
    rubric: ["Root cause identified correctly", "Fix is minimal, not a rewrite", "Concurrency actually handled", "Test proves the failure mode", "Ops thinking (metrics/logging)"],
  },
  frontend: {
    match: ["react", "angular", "vue", "frontend", "ui", "ux", "javascript", "typescript", "css", "html", "next", "redux", "webpack", "tailwind"],
    scenario: (j, rng) => pick(rng, [
      `${j.company}'s product dashboard renders a large live table. Users report jank when filtering, and one filter combination shows data from the previous filter — a classic stale-state bug.`,
      `You inherit a settings page in ${j.company}'s app. It works, but every keystroke fires an API call, the save button sometimes sends a half-updated form, and there are no loading or error states.`,
      `${j.company} wants its checkout summary redesigned for mobile. The data shapes are fixed; the current layout breaks below 400px and the totals row overflows.`,
    ]),
    spec: () => [
      "A component renders a list driven by fetched data. Rapid filter changes show mismatched rows — fix the state/data race.",
      "An effect chain causes an infinite re-render under one prop change — diagnose from the symptom description.",
      "Add proper loading, error, and empty states to an existing screen (provided).",
    ],
    deliverables: [
      "Working component(s), runnable or in a sandbox link",
      "Before/after description of the state model",
      "One edge case you handled that wasn't in the spec",
      "What you'd do about the jank (be specific)",
    ],
    rubric: ["State model explained, not just coded", "Race/duplicate-request fixed at the cause", "Loading & error states handled", "Mobile/responsive concerns addressed", "No unnecessary dependencies added"],
  },
  data: {
    match: ["python", "sql", "pandas", "data", "analytics", "etl", "spark", "airflow", "tableau", "power bi", "statistics", "ml", "machine learning", "tensorflow", "pytorch"],
    scenario: (j, rng) => pick(rng, [
      `${j.company}'s weekly report is wrong and nobody knows why. You're given the raw exports and the reporting query. Revenue is overstated by a consistent-looking amount.`,
      `A pipeline at ${j.company} silently dropped records last week. You have input files, the transform script, and the output table. Find what disappeared and why nothing alerted.`,
      `${j.company} wants to know which ${pick(rng, ["user cohort", "channel", "product category"])} actually drives retention. You're given an events extract and one question: answer it, and defend the number.`,
    ]),
    spec: () => [
      "Two tables that should reconcile don't. Write the query (or script) that finds the mismatch and quantify it.",
      "A transform deduplicates on the wrong key, merging distinct records — identify and fix.",
      "Produce the number, plus the sanity checks you ran to trust it.",
    ],
    deliverables: [
      "Query/script that reproduces the bug or computes the answer",
      "The reconciled number(s), with working shown",
      "One data-quality check you'd add to the pipeline",
      "A one-paragraph 'how I'd present this to a PM'",
    ],
    rubric: ["Correctness of the reconciliation/number", "Join keys and grain identified correctly", "Edge cases (nulls, dupes, timezones) considered", "Sanity checks actually run", "Communication is non-technical where it matters"],
  },
  devops: {
    match: ["aws", "azure", "gcp", "docker", "kubernetes", "k8s", "terraform", "ci/cd", "jenkins", "devops", "sre", "linux", "nginx", "cloud"],
    scenario: (j, rng) => pick(rng, [
      `A deploy at ${j.company} went out and rolled back twice. You're given the pipeline config, the service manifest, and the incident timeline. Make it stop happening.`,
      `${j.company}'s staging cluster keeps running out of resources every sprint. Services have no requests/limits set and one pod is eating a node.`,
      `The on-call rotation at ${j.company} just got paged for the third time this week by the same alert: disk filling on a stateful service.`,
    ]),
    spec: () => [
      "Identify the config causing failed rollouts (readiness vs liveness, resource limits, or health-check mismatch).",
      "Write the minimal manifest/pipeline changes to make the next deploy safe.",
      "Define the alert you'd want instead of the current noise.",
    ],
    deliverables: [
      "Fixed config(s) as text or files",
      "Blameless postmortem sketch: timeline, cause, action items",
      "Resource/alert recommendations with reasoning",
      "What you'd automate next",
    ],
    rubric: ["Actual root cause in config, not vibes", "Changes are minimal and reviewable", "Safety mechanisms (probes, limits) correct", "Alerting proposal is actionable", "Postmortem is blameless and specific"],
  },
  mobile: {
    match: ["android", "ios", "kotlin", "swift", "flutter", "react native", "mobile"],
    scenario: (j) => `${j.company}'s app loses user sessions when the network flickers, and a crash report shows one screen failing in production that never fails in dev.`,
    spec: () => [
      "A screen crashes on rotation/low-memory — reproduce from the stack trace description and fix.",
      "An offline action queue duplicates requests on reconnect — make it idempotent.",
    ],
    deliverables: ["Fix with explanation", "Test or repro steps", "One robustness improvement for flaky networks"],
    rubric: ["Lifecycle/network edge cases handled", "Fix is minimal", "Crash root cause explained", "Offline behavior reasoned"],
  },
  default: {
    match: [],
    scenario: (j, rng) => pick(rng, [
      `${j.company} has a real bug report from last week with logs attached. It only happens in production. Walk it from symptoms to fix.`,
      `You're handed a small service at ${j.company} that 'works but nobody understands'. Your job: find the latent bug and make the code explain itself.`,
    ]),
    spec: () => [
      "From the provided logs/trace, form and rank three hypotheses for the failure.",
      "Pick one, verify it with a minimal experiment, and fix it.",
      "Document the failure mode so the next engineer finds it in 30 seconds.",
    ],
    deliverables: ["Root-cause note", "Minimal fix", "A regression test or guard", "Doc/comment block for the next engineer"],
    rubric: ["Hypothesis-driven debugging", "Verification before fixing", "Minimal, reviewable change", "Documentation quality"],
  },
};

const ORDER = ["backend", "frontend", "data", "devops", "mobile"];

function classify(skills = [], title = "") {
  const hay = (skills.join(" ") + " " + title).toLowerCase();
  let best = "default", bestHits = 0;
  for (const key of ORDER) {
    const hits = BUCKETS[key].match.filter((m) => hay.includes(m)).length;
    if (hits > bestHits) { best = key; bestHits = hits; }
  }
  return { bucket: best, hits: bestHits };
}

// ---------- honesty analysis ----------
const BUZZWORDS = ["ninja", "rockstar", "guru", "superstar", "passionate", "10x", "wear many hats", "family", "hustle", "fast-paced environment", "synergy"];

function honesty(job, insightsList) {
  const findings = [];
  const desc = (job.description || "").toLowerCase();
  let score = 100;
  const sev = (pts) => { score -= pts; };

  // Salary transparency vs market
  if (!job.salary_disclosed) {
    findings.push({ level: "warn", text: "Salary not disclosed — ask for the band before round two." });
    sev(18);
  } else {
    const top = insightsList?.[0];
    if (top?.demand?.avg_max_salary_lpa) {
      const offeredMid = (job.min_salary_lpa + job.max_salary_lpa) / 2;
      const marketMid = (top.demand.avg_min_salary_lpa + top.demand.avg_max_salary_lpa) / 2;
      const diff = ((offeredMid - marketMid) / marketMid) * 100;
      if (diff >= 5) findings.push({ level: "good", text: `Offers ₹${job.min_salary_lpa}–${job.max_salary_lpa}L vs ${top.skill} market average of ₹${top.demand.avg_min_salary_lpa}–${top.demand.avg_max_salary_lpa}L — pays at/above market.` });
      else if (diff <= -10) { findings.push({ level: "warn", text: `Offers ₹${job.min_salary_lpa}–${job.max_salary_lpa}L; ${top.skill} market average is ₹${top.demand.avg_min_salary_lpa}–${top.demand.avg_max_salary_lpa}L. Below market for the stack.` }); sev(10); }
      else findings.push({ level: "good", text: `Salary band ₹${job.min_salary_lpa}–${job.max_salary_lpa}L is in line with the ${top.skill} market (₹${top.demand.avg_min_salary_lpa}–${top.demand.avg_max_salary_lpa}L).` });
    }
  }

  // Skills listed but absent from description
  const missing = (job.skills || []).map((s) => s.replace(/ \(must-have\)$/, "")).filter((s) => s.length > 3 && !desc.includes(s.toLowerCase()));
  if (missing.length >= 4) {
    findings.push({ level: "warn", text: `${missing.length} listed skills never appear in the JD text (${missing.slice(0, 3).join(", ")}…). Filter, or reality?` });
    sev(8);
  }

  // Buzzword density
  const found = BUZZWORDS.filter((b) => desc.includes(b));
  if (found.length) {
    findings.push({ level: "warn", text: `Buzzwords found: ${found.join(", ")}. Signal-to-noise check advised.` });
    sev(4 * found.length);
  }

  // Specificity
  const len = (job.description || "").length;
  if (len < 600) { findings.push({ level: "warn", text: "Very short JD — the actual day-to-day is unspecified." }); sev(10); }
  else if (len > 2500) findings.push({ level: "info", text: "Detailed JD — responsibilities are spelled out. Good sign." });

  // Experience vs salary sanity
  if (job.salary_disclosed && job.min_experience_yrs >= 6 && job.max_salary_lpa < 20) {
    findings.push({ level: "warn", text: `${job.min_experience_yrs}+ yrs experience at ≤₹${job.max_salary_lpa}L is a red flag for seniority mismatch.` });
    sev(12);
  }

  // Funnel reality
  const f = job.application_funnel || {};
  const total = Object.values(f).reduce((a, b) => a + b, 0);
  if (total > 0 && (f.Shortlisted || 0) === 0 && (f.Rejected || 0) > 10) {
    findings.push({ level: "warn", text: `Funnel: ${total} applications, ${f.Rejected} rejected, 0 shortlisted so far. They may not know what they want yet.` });
    sev(5);
  }

  return { score: Math.max(5, Math.round(score)), findings };
}

// ---------- work sample ----------
export function generateWorkSample(job, insightsList) {
  const rng = mulberry32(hash32(String(job.id)));
  const { bucket } = classify(job.skills || [], job.title || "");
  const T = BUCKETS[bucket];
  const cleanSkills = (job.skills || []).map((s) => s.replace(/ \(must-have\)$/, ""));
  const mustHaves = (job.skills || []).filter((s) => s.includes("(must-have)")).map((s) => s.replace(" (must-have)", ""));
  const core = (mustHaves.length ? mustHaves : cleanSkills).slice(0, 3);
  const lang = cleanSkills.find((s) => /^(golang|go\b|java\b|node|python|ruby|c\+\+|php|rust|scala|kotlin|javascript|typescript|c#|\.net)/i.test(s));
  const specSkills = [lang || "the team's primary stack", ...core.filter((c) => c !== lang)].slice(0, 3);

  const spec = T.spec(specSkills, rng).slice(0, 3);
  const minutes = 30 + Math.floor(rng() * 4) * 15; // 30/45/60/75
  const h = honesty(job, insightsList);

  return {
    id: `ws_${job.id}`,
    job_id: job.id,
    bucket,
    title: `Work sample: ${job.designation || job.title}`,
    company: job.company,
    scenario: T.scenario({ company: job.company, title: job.title }, rng),
    coreSkills: core,
    spec,
    deliverables: T.deliverables,
    rubric: T.rubric,
    estimatedMinutes: minutes,
    reviewerNote: `This sample was derived from the actual JD for this role at ${job.company} — the failing behavior mirrors "${core[0]}" work described in the posting. Do it in your own environment, your own way.`,
    honesty: h,
  };
}

// ---------- where you stand ----------
export function analyzeStand(candidate, applications) {
  const apps = applications || [];
  const byStatus = {};
  for (const a of apps) byStatus[a.status] = (byStatus[a.status] || 0) + 1;
  const total = apps.length;

  const now = new Date("2026-12-19");
  let ghosted = 0, stale = 0, progressing = 0;
  const appDetails = apps.map((a) => {
    const d = new Date(a.applied_on);
    const days = Math.floor((now - d) / (86400000));
    let verdict;
    if (a.status === "Rejected") verdict = { kind: "no", text: "Rejected" };
    else if (a.status === "Shortlisted" || a.status === "Called" || a.status === "Downloaded") { progressing++; verdict = { kind: "yes", text: "Active — recruiter engaged" }; }
    else if (days > 21) { ghosted++; verdict = { kind: "ghost", text: `No recruiter action in ${days} days — treat as ghosted` }; }
    else if (days > 7) { stale++; verdict = { kind: "warn", text: `${days} days without movement` }; }
    else verdict = { kind: "fresh", text: "Recently applied" };
    return { ...a, days, verdict };
  });

  const responded = (byStatus.Rejected || 0) + (byStatus.Shortlisted || 0) + (byStatus.Called || 0);
  const responseRate = total ? Math.round((responded / total) * 100) : 0;

  const headline =
    total === 0 ? "No applications in the hirist data yet."
    : ghosted === total ? `All ${total} applications have gone silent. This pipeline is a black hole.`
    : progressing > 0 ? `${progressing} application(s) are alive. Focus there; ignore the rest.`
    : responseRate < 20 ? `Only ${responseRate}% of your applications got any recruiter response.`
    : `${responseRate}% of applications reached a recruiter decision.`;

  return { total, byStatus, ghosted, stale, progressing, responseRate, headline, apps: appDetails };
}
