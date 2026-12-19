// AI work-sample generation via Divyam AI, cached per job id. Falls back to the template sample.
import { generateWorkSample } from "./taskgen.mjs";
import { divyamConfigured, chat, parseJSON } from "./review.mjs";

const cache = new Map();
const str = (v) => typeof v === "string" && v.trim().length > 10;
const list = (v, n) => Array.isArray(v) && v.length >= n && v.every(str);

export async function getWorkSample(job, insights) {
  const key = String(job.id);
  if (cache.has(key)) return cache.get(key);
  const base = generateWorkSample(job, insights);
  let out = { ...base, generatedBy: "template" };

  if (divyamConfigured()) {
    try {
      const content = await chat([
        {
          role: "system",
          content:
            "You design hiring work samples that test the ACTUAL job, not trivia. Read the job description and write a realistic 30-75 minute task " +
            "that a candidate can do in their own environment with no provided code: a concrete scenario at this company, 3 specific problems to fix or build " +
            "using the job's real stack and responsibilities, 4 deliverables, and 5 reviewer rubric criteria. Be specific to this JD; avoid generic filler. HARD LIMITS: the whole task must be finishable in the stated time by a competent candidate, so keep it small and focused: scenario max 3 sentences, each spec item max 2 sentences and one narrow problem, no model training, no new infrastructure, no CI/Docker unless the JD is DevOps, each deliverable under 15 words, each rubric item under 12 words. " +
            'Reply with JSON only: {"scenario":string,"spec":[3 strings],"deliverables":[4 strings],"rubric":[5 short strings],"estimatedMinutes":30|45|60|75}',
        },
        {
          role: "user",
          content: JSON.stringify({
            company: job.company, title: job.title, experience: `${job.min_experience_yrs}-${job.max_experience_yrs} yrs`,
            skills: job.skills, description: String(job.description || "").slice(0, 4000),
          }),
        },
      ]);
      const j = parseJSON(content);
      if (j && str(j.scenario) && list(j.spec, 3) && list(j.deliverables, 3) && list(j.rubric, 3)) {
        out = {
          ...base,
          scenario: j.scenario,
          spec: j.spec.slice(0, 4),
          deliverables: j.deliverables.slice(0, 5),
          rubric: j.rubric.slice(0, 6),
          estimatedMinutes: [30, 45, 60, 75].includes(j.estimatedMinutes) ? j.estimatedMinutes : base.estimatedMinutes,
          reviewerNote: `This task was written by Divyam AI from the actual JD for this role at ${job.company}. Do it in your own environment, your own way.`,
          generatedBy: "divyam",
        };
      }
    } catch (e) {
      console.error("[aigen] falling back to template:", e.message);
    }
  }
  cache.set(key, out);
  return out;
}
