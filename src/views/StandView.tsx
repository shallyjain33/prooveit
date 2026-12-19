import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { StandResult } from "@/types/extra";
import { loadReviews, type SavedReview } from "@/lib/reviews";
import { ErrorBlock, LoadingBlock, MonoTag, ScoreDial, SectionTitle } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const KEY = "proveit:me";
type Me = { skills: string; exp: string; city: string; ctc: string; id: string };
const EMPTY: Me = { skills: "", exp: "", city: "", ctc: "", id: "" };

function load(): Me {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; }
}

export function StandView({ onOpenJob }: { onOpenJob: (id: number) => void }) {
  const [me, setMe] = useState<Me>(load);
  const [res, setRes] = useState<StandResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reviews] = useState<SavedReview[]>(loadReviews);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* ignore */ }
  }, [me]);

  async function run() {
    setLoading(true); setError(null);
    try {
      setRes(await api.stand({
        skills: me.skills.split(",").map((s) => s.trim()).filter(Boolean),
        exp: me.exp === "" ? "" : Number(me.exp),
        city: me.city.trim(),
        expectedCtc: me.ctc === "" ? "" : Number(me.ctc),
        candidateId: me.id === "" ? "" : Number(me.id),
      }));
    } catch (e) { setError(e); setRes(null); } finally { setLoading(false); }
  }

  const f = (k: keyof Me) => (e: React.ChangeEvent<HTMLInputElement>) => setMe({ ...me, [k]: e.target.value });
  const ok = (me.skills.trim() && me.exp !== "") || me.id !== "";

  return (
    <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
      <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <div className="space-y-3 border border-border bg-card p-4">
          <SectionTitle title="Your profile" />
          <Field label="skills (comma separated)"><Input value={me.skills} onChange={f("skills")} placeholder="Python, Django, AWS" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="years of exp"><Input type="number" min={0} value={me.exp} onChange={f("exp")} placeholder="5" /></Field>
            <Field label="expected CTC (LPA)"><Input type="number" min={0} value={me.ctc} onChange={f("ctc")} placeholder="22" /></Field>
          </div>
          <Field label="city (optional)"><Input value={me.city} onChange={f("city")} placeholder="Pune" /></Field>
          <Field label="hirist candidate id (optional)"><Input type="number" value={me.id} onChange={f("id")} placeholder="pulls your own applications" /></Field>
          <Button className="w-full" onClick={run} disabled={loading || !ok}>{loading ? "analysing…" : "where do I stand?"}</Button>
          <p className="font-mono-data text-[10px] leading-4 text-muted-foreground">
            You're compared only against similar candidates (same skills, ±2 yrs experience) and jobs that fit you, live from the hirist MCP. Saved in this browser only.
          </p>
        </div>
      </aside>

      <section aria-live="polite" className="space-y-6">
        <section className="border border-border bg-card p-5">
          <SectionTitle index="00" title="Work-sample scores by position" />
          {reviews.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No work samples submitted yet. Finish one from a job's task page to see its score here.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {reviews.map((r) => (
                <li key={r.jobId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <button onClick={() => onOpenJob(r.jobId)} className="min-w-0 flex-1 text-left hover:underline">
                    <span className="block truncate text-sm font-medium">{r.title}</span>
                    <span className="text-xs text-muted-foreground">{r.company} · {r.review.sourceLabel} · {new Date(r.finishedAt).toLocaleDateString()}</span>
                  </button>
                  <span className="font-mono-data text-sm">{r.review.overall}/100</span>
                  {r.review.breakdown.length > 0 && (
                    <span className="w-full font-mono-data text-[11px] text-muted-foreground">
                      {r.review.breakdown.map((b) => `${b.label} ${b.got}/${b.max}`).join(" · ")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {!res && !loading && !error && (
          <div className="flex min-h-[280px] items-center justify-center border border-dashed border-border bg-card p-10 text-center">
            <p className="max-w-sm text-sm text-muted-foreground">Tell us your skills and experience. We'll benchmark you against your real peer group and the open jobs you fit.</p>
          </div>
        )}
        {loading && <LoadingBlock text="building your peer cohort…" />}
        {!!error && <ErrorBlock error={error} />}
        {res && (
          <>
            <header className="flex flex-wrap items-center gap-6 border border-primary bg-card p-5">
              <ScoreDial score={res.score} label={res.tier} size={110} />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-bold leading-snug">{res.headline}</h2>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {res.profile.skills.map((s) => <MonoTag key={s}>{s}</MonoTag>)}
                  <MonoTag>{res.profile.exp} yrs</MonoTag>
                  {res.profile.expectedCtc != null && <MonoTag>exp ₹{res.profile.expectedCtc}L</MonoTag>}
                </div>
                {res.profile.unknownSkills.length > 0 && (
                  <p className="mt-2 text-xs text-warn">Not in hirist's skill list, ignored: {res.profile.unknownSkills.join(", ")}</p>
                )}
              </div>
            </header>

            <section className="border border-border bg-card p-5">
              <SectionTitle index="01" title="How this is judged" />
              <ul className="mt-3 space-y-4">
                {res.criteria.map((c) => (
                  <li key={c.key}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium">{c.label} <span className="font-mono-data text-[11px] text-muted-foreground">weight {c.weight}%</span></span>
                      <span className="font-mono-data text-sm">{c.score == null ? "—" : `${c.score}/100`}</span>
                    </div>
                    <div className="mt-1 h-1.5 bg-secondary"><div className="h-full bg-primary" style={{ width: `${c.score ?? 0}%` }} /></div>
                    <p className="mt-1 text-[13px] text-muted-foreground">{c.detail}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="border border-border bg-card p-5">
              <SectionTitle index="02" title="Your peer group" />
              <p className="mt-2 text-sm">{res.cohort.definition}</p>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="similar candidates" value={res.cohort.size.toLocaleString()} />
                <Stat label="peer avg expected CTC" value={res.cohort.avgExpectedCtc != null ? `₹${res.cohort.avgExpectedCtc}L` : "—"} />
                <Stat label="your CTC vs peers" value={res.cohort.yourCtcPercentile != null ? `${res.cohort.yourCtcPercentile}th pct` : "—"} />
                <Stat label="peer shortlist rate" value={`${res.cohort.shortlistRate}%`} />
              </div>
              {res.ownVsPeers && (
                <p className="mt-3 border-t border-border pt-3 text-sm">
                  Your response rate is <b>{res.ownVsPeers.yourResponseRate}%</b> vs <b>{res.ownVsPeers.peerRecruiterActionRate}%</b> of peers' applications getting any recruiter action.
                </p>
              )}
            </section>

            <div className="grid gap-6 md:grid-cols-2">
              <section className="border border-border bg-card p-5">
                <SectionTitle index="03" title="Skills to add (asked by jobs you fit)" />
                <ul className="mt-3 space-y-1.5 text-sm">
                  {res.skillGaps.map((g) => (
                    <li key={g.skill} className="flex justify-between"><span>{g.skill}</span><span className="font-mono-data text-xs text-muted-foreground">{g.jobs} jobs · {g.mustHave} must-have</span></li>
                  ))}
                </ul>
              </section>
              <section className="border border-border bg-card p-5">
                <SectionTitle index="04" title="What peers have that you don't" />
                <ul className="mt-3 space-y-1.5 text-sm">
                  {res.peerSkills.map((g) => (
                    <li key={g.skill} className="flex justify-between"><span>{g.skill}</span><span className="font-mono-data text-xs text-muted-foreground">{g.pct}% of peers</span></li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="border border-border bg-card">
              <div className="border-b border-border p-5 pb-3"><SectionTitle index="05" title="Jobs you're a strong fit for" /></div>
              <ul className="divide-y divide-border">
                {res.topJobs.length === 0 && <li className="p-5 text-sm text-muted-foreground">No strong-fit jobs found. Add skills or widen the city.</li>}
                {res.topJobs.map((j) => (
                  <li key={j.id}>
                    <button onClick={() => onOpenJob(j.id)} className="flex w-full flex-wrap items-center gap-x-4 px-5 py-3 text-left hover:bg-secondary/60">
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{j.title}</span><span className="text-xs text-muted-foreground">{j.company} · {j.salary} · {j.applications} applicants</span></span>
                      <span className="font-mono-data text-xs text-ok">{j.coverage}% must-haves</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {res.own && (
              <section className="border border-border bg-card p-5">
                <SectionTitle index="06" title="Your own applications" />
                <p className="mt-2 text-sm">{res.own.headline}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Stat label="applications" value={res.own.total} />
                  <Stat label="response rate" value={`${res.own.responseRate}%`} />
                  <Stat label="ghosted" value={res.own.ghosted} />
                  <Stat label="alive" value={res.own.progressing} />
                </div>
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="border border-border bg-background p-3">
      <p className="font-display text-xl font-bold">{value}</p>
      <p className="font-mono-data mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}
