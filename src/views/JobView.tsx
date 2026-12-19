import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import type { Job, MarketInsights } from "@/types";
import { ErrorBlock, LoadingBlock, MonoTag, SectionTitle, SignalBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export function JobView({ jobId, onBack, onStart }: { jobId: number; onBack: () => void; onStart: (job: Job) => void }) {
  const [data, setData] = useState<{ job: Job; insights: MarketInsights[] } | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    api.job(jobId).then(setData).catch(setError);
  }, [jobId]);

  if (error) return <ErrorBlock error={error} />;
  if (!data) return <LoadingBlock text="fetching job + market data…" />;

  const { job, insights } = data;
  const funnel = job.application_funnel || {};
  const funnelTotal = Object.values(funnel).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <button
        onClick={onBack}
        className="font-mono-data inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> back to results
      </button>

      <header className="border-b border-border pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold leading-tight md:text-3xl">{job.title}</h1>
            <p className="mt-2 text-muted-foreground">
              {job.company} · {job.cities.join(", ")} · {job.functional_area}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <SignalBadge level={job.status === "active" ? "good" : "no"}>{job.status}</SignalBadge>
              {job.salary_disclosed ? (
                <MonoTag>
                  ₹{job.min_salary_lpa}–{job.max_salary_lpa} LPA
                </MonoTag>
              ) : (
                <MonoTag className="border-destructive/50 text-signal">salary undisclosed</MonoTag>
              )}
              <MonoTag>{job.work_mode}</MonoTag>
              <MonoTag>
                {job.min_experience_yrs}–{job.max_experience_yrs} yrs
              </MonoTag>
            </div>
          </div>
          <Button size="lg" onClick={() => onStart(job)} className="font-display">
            Generate my work sample
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {job.skills.map((s) => (
            <MonoTag key={s}>{s}</MonoTag>
          ))}
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-8">
          <section>
            <SectionTitle index="01" title="The actual job description" />
            <Accordion type="single" collapsible defaultValue="jd" className="mt-3 border border-border bg-card">
              <AccordionItem value="jd" className="border-0">
                <AccordionTrigger className="px-4 py-3 font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground hover:no-underline">
                  read the full JD ({job.description.length.toLocaleString()} chars)
                </AccordionTrigger>
                <AccordionContent>
                  <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap px-4 pb-4 font-sans text-sm leading-relaxed text-foreground/90">
                    {job.description}
                  </pre>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </section>

          <section>
            <SectionTitle index="02" title="Application funnel — the room you're walking into" />
            <div className="mt-3 border border-border bg-card p-4">
              {funnelTotal === 0 ? (
                <p className="text-sm text-muted-foreground">No applications yet. First mover advantage.</p>
              ) : (
                <div className="space-y-2.5">
                  {Object.entries(funnel)
                    .sort((a, b) => b[1] - a[1])
                    .map(([status, count]) => (
                      <div key={status} className="flex items-center gap-3">
                        <span className="font-mono-data w-24 shrink-0 text-[11px] uppercase tracking-wider">{status}</span>
                        <div className="h-2 flex-1 bg-secondary">
                          <div
                            className={
                              status === "Rejected" ? "h-full bg-signal" : status === "Shortlisted" ? "h-full bg-ok" : "h-full bg-foreground/60"
                            }
                            style={{ width: `${(count / funnelTotal) * 100}%` }}
                          />
                        </div>
                        <span className="font-mono-data w-10 text-right text-xs">{count}</span>
                      </div>
                    ))}
                  <p className="pt-2 font-mono-data text-[11px] text-muted-foreground">
                    {funnelTotal} total ·{" "}
                    {funnel.Rejected ? `${Math.round((funnel.Rejected / funnelTotal) * 100)}% rejected` : "no rejections yet"}
                    {funnel.Shortlisted ? ` · ${funnel.Shortlisted} shortlisted` : ""}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section>
            <SectionTitle index="03" title="Market context for this stack" />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {insights.map((ins) => (
                <div key={ins.skill} className="border border-border bg-card p-4">
                  <p className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">{ins.skill}</p>
                  <p className="font-display mt-2 text-xl font-semibold">
                    {ins.demand.active_jobs.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">active jobs</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    market pay ₹{ins.demand.avg_min_salary_lpa}–{ins.demand.avg_max_salary_lpa}L · {ins.supply.candidates.toLocaleString()} candidates ·{" "}
                    {ins.supply.candidates_per_active_job.toFixed(1)} candidates/job
                  </p>
                  <p className="mt-2 text-sm">
                    {ins.supply.candidates_per_active_job < 1 ? (
                      <span className="text-ok">Seller's market — scarce supply.</span>
                    ) : ins.supply.candidates_per_active_job > 5 ? (
                      <span className="text-signal">Crowded — you'll need to stand out.</span>
                    ) : (
                      <span className="text-warn">Balanced market.</span>
                    )}
                  </p>
                </div>
              ))}
              {insights.length === 0 && <p className="text-sm text-muted-foreground">No market data for this stack.</p>}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <section className="border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <SectionTitle index="04" title="JD honesty check" />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Salary, stack and red flags — scored when you generate the work sample, so you know what you're walking into before round
              one.
            </p>
            <Button variant="outline" className="mt-4 w-full" onClick={() => onStart(job)}>
              run the check →
            </Button>
          </section>

          <section className="border border-border bg-foreground p-5 text-primary-foreground">
            <p className="font-mono-data text-[11px] uppercase tracking-wider opacity-70">why a work sample</p>
            <p className="mt-2 text-sm leading-relaxed">
              {job.applications_count} people applied. Most sent a résumé that says "passionate". You'll send proof: a task derived from
              this exact JD, done your way, with your notes.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
