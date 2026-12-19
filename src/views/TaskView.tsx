import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Pause, Play, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import type { WorkSample } from "@/types";
import type { Review } from "@/types/extra";
import { saveReview } from "@/lib/reviews";
import { ErrorBlock, LoadingBlock, MonoTag, ScoreDial, SectionTitle, SignalBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

export interface Worklog {
  checks: boolean[];
  notes: string;
  link: string;
  elapsed: number;
  finishedAt: string | null;
  review?: Review | null;
}

const loadLog = (jobId: number): Worklog => {
  try {
    return JSON.parse(localStorage.getItem(`proveit:worklog:${jobId}`) || "null") ?? { checks: [], notes: "", link: "", elapsed: 0, finishedAt: null };
  } catch {
    return { checks: [], notes: "", link: "", elapsed: 0, finishedAt: null };
  };
};

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TaskView({
  jobId,
  onBack,
  onFinish,
}: {
  jobId: number;
  onBack: () => void;
  onFinish: (sample: WorkSample, log: Worklog) => void;
}) {
  const [sample, setSample] = useState<WorkSample | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [log, setLog] = useState<Worklog>(() => loadLog(jobId));
  const [running, setRunning] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewErr, setReviewErr] = useState<unknown>(null);

  async function submit() {
    if (!sample) return;
    setReviewing(true); setReviewErr(null);
    try {
      const review = await api.review({ jobId, notes: log.notes, link: log.link, checks: log.checks, elapsed: log.elapsed });
      const finishedAt = new Date().toISOString();
      saveReview({ jobId, title: sample.title, company: sample.company, review, finishedAt });
      onFinish(sample, { ...log, review, finishedAt });
    } catch (e) { setReviewErr(e); } finally { setReviewing(false); }
  }

  useEffect(() => {
    api.workSample(jobId).then(setSample).catch(setError);
  }, [jobId]);

  useEffect(() => {
    localStorage.setItem(`proveit:worklog:${jobId}`, JSON.stringify(log));
  }, [log, jobId]);

  // timer
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLog((l) => ({ ...l, elapsed: l.elapsed + 1 })), 1000);
    return () => clearInterval(t);
  }, [running]);

  const doneCount = log.checks.filter(Boolean).length;
  const progress = sample ? Math.round((doneCount / sample.deliverables.length) * 100) : 0;
  const startedRef = useRef(false);
  useEffect(() => {
    if (sample && !startedRef.current) {
      startedRef.current = true;
    }
  }, [sample]);

  const honesty = sample?.honesty;
  const hColor = (level: string) => (level === "good" ? "yes" : level === "warn" ? "warn" : "info");

  const memoSample = useMemo(() => sample, [sample]);

  if (error) return <ErrorBlock error={error} />;
  if (!memoSample) return <LoadingBlock text="deriving work sample from the actual JD…" />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="font-mono-data inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> back to job
        </button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setLog({ ...log, elapsed: 0 })} aria-label="Reset timer">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <button
            onClick={() => setRunning(!running)}
            className="inline-flex items-center gap-2 border border-primary bg-primary px-3 py-1.5 text-primary-foreground transition-opacity hover:opacity-85"
            aria-label={running ? "Pause timer" : "Start timer"}
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="font-mono-data text-sm tabular-nums">{fmt(log.elapsed)}</span>
          </button>
          <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">
            target {memoSample.estimatedMinutes} min
          </span>
        </div>
      </div>

      <header>
        <p className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">
          work sample · derived from job #{memoSample.job_id} at {memoSample.company}
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold leading-tight md:text-3xl">{memoSample.title}</h1>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {memoSample.coreSkills.map((s) => (
            <MonoTag key={s}>{s}</MonoTag>
          ))}
          <MonoTag>{memoSample.bucket} task</MonoTag>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section className="border border-border bg-card p-5">
            <SectionTitle index="01" title="Scenario" />
            <p className="mt-3 text-[15px] leading-relaxed">{memoSample.scenario}</p>
          </section>

          <section className="border border-border bg-card p-5">
            <SectionTitle index="02" title="What to fix / build" />
            <ol className="mt-3 space-y-3">
              {memoSample.spec.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="font-mono-data mt-0.5 shrink-0 text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[15px] leading-relaxed">{s}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground">{memoSample.reviewerNote}</p>
          </section>

          <section className="border border-border bg-card p-5">
            <div className="flex items-baseline justify-between">
              <SectionTitle index="03" title="Deliverables" />
              <span className="font-mono-data text-xs text-muted-foreground">
                {doneCount}/{memoSample.deliverables.length} · {progress}%
              </span>
            </div>
            <div className="mt-3 h-1 bg-secondary">
              <div className="h-full bg-primary transition-all duration-200" style={{ width: `${progress}%` }} />
            </div>
            <ul className="mt-4 space-y-2">
              {memoSample.deliverables.map((d, i) => (
                <li key={i}>
                  <label className="group flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={!!log.checks[i]}
                      onChange={(e) => {
                        const checks = [...log.checks];
                        checks[i] = e.target.checked;
                        setLog({ ...log, checks });
                      }}
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                        log.checks[i] ? "bg-primary text-primary-foreground" : "bg-card group-hover:border-primary"
                      }`}
                      aria-hidden
                    >
                      {log.checks[i] && <Check className="h-3 w-3" />}
                    </span>
                    <span className={`text-[15px] ${log.checks[i] ? "text-muted-foreground line-through" : ""}`}>{d}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-border bg-card p-5">
            <SectionTitle index="04" title="Your notes & solution" />
            <p className="mt-2 text-sm text-muted-foreground">
              Work in your own environment. Paste a repo/sandbox link and your root-cause notes — they become part of your work sample
              card.
            </p>
            <Textarea
              value={log.notes}
              onChange={(e) => setLog({ ...log, notes: e.target.value })}
              placeholder="Root cause, trade-offs, what you'd monitor…"
              className="mt-3 min-h-[120px]"
            />
            <Input
              value={log.link}
              onChange={(e) => setLog({ ...log, link: e.target.value })}
              placeholder="https://github.com/you/repo or sandbox link"
              className="mt-3 font-mono-data text-sm"
            />
          </section>

          <Button
            size="lg"
            className="font-display w-full"
            disabled={doneCount < memoSample.deliverables.length || reviewing}
            onClick={submit}
            title={doneCount < memoSample.deliverables.length ? "finish the deliverables checklist first" : ""}
          >
            {doneCount < memoSample.deliverables.length
              ? `finish deliverables to build your card (${memoSample.deliverables.length - doneCount} left)`
              : reviewing ? "reviewing your work…" : "submit for AI review & build my card"}
          </Button>
          {!!reviewErr && <ErrorBlock error={reviewErr} />}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <section className="border border-border bg-card p-5">
            <SectionTitle title="JD honesty" />
            <div className="mt-4 flex justify-center">
              <ScoreDial score={honesty?.score ?? 0} label="transparency" size={110} />
            </div>
            <ul className="mt-4 space-y-2.5">
              {honesty?.findings.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <SignalBadge level={hColor(f.level)}>{f.level}</SignalBadge>
                  <span className="text-[13px] leading-snug text-foreground/85">{f.text}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-border bg-foreground p-5 text-primary-foreground">
            <p className="font-mono-data text-[11px] uppercase tracking-wider opacity-70">how you'll be read</p>
            <ul className="mt-3 space-y-2">
              {memoSample.rubric.map((r, i) => (
                <li key={i} className="flex gap-2.5 text-sm leading-snug">
                  <span className="font-mono-data opacity-50">{String(i + 1).padStart(2, "0")}</span>
                  {r}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
