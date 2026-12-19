import { useMemo, useState } from "react";
import { ArrowLeft, Check, Copy, Download } from "lucide-react";
import type { WorkSample } from "@/types";
import { MonoTag, ScoreDial, SectionTitle, SignalBadge } from "@/components/bits";
import type { Worklog } from "./TaskView";
import { Button } from "@/components/ui/button";

export function CardView({
  sample,
  log,
  onBack,
  onReset,
}: {
  sample: WorkSample;
  log: Worklog;
  onBack: () => void;
  onReset: () => void;
}) {
  const review = log.review ?? null;
  const [scores, setScores] = useState<number[]>(() => review?.scores ?? sample.rubric.map(() => 0));
  const [copied, setCopied] = useState<"md" | "json" | null>(null);

  const readiness = review ? review.overall : 0;
  const minutes = Math.max(1, Math.round(log.elapsed / 60));
  const checked = sample.deliverables.filter((_, i) => log.checks[i]);

  const markdown = useMemo(() => {
    const lines = [
      `# Work Sample — ${sample.title}`,
      ``,
      `- Company: ${sample.company} (hirist job #${sample.job_id})`,
      `- Task: ${sample.scenario}`,
      `- Core skills: ${sample.coreSkills.join(", ")}`,
      `- Time taken: ${minutes} min (target ${sample.estimatedMinutes})`,
      `- Work sample score: ${review ? `${review.overall}/100 (${review.sourceLabel})` : "not reviewed"}`,
      `- JD transparency score: ${sample.honesty.score}/100`,
      ``,
      `## What I delivered`,
      ...checked.map((d) => `- [x] ${d}`),
      log.link ? `- Solution: ${log.link}` : null,
      ``,
      `## Self-review (${sample.rubric.length} axes)`,
      ...sample.rubric.map((r, i) => `- ${r}: ${scores[i]}/5`),
      ``,
      `## Notes`,
      log.notes || "(none)",
    ].filter((l) => l !== null);
    return lines.join("\n");
  }, [sample, minutes, readiness, checked, log, scores]);

  async function copy(text: string, kind: "md" | "json") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(kind);
    setTimeout(() => setCopied(null), 1500);
  }

  function download() {
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `work-sample-${sample.job_id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="font-mono-data inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> back to task
        </button>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => copy(markdown, "md")}>
            {copied === "md" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} copy markdown
          </Button>
          <Button variant="outline" size="sm" onClick={() => copy(JSON.stringify({ sample, log, scores }, null, 2), "json")}>
            {copied === "json" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} copy JSON
          </Button>
          <Button size="sm" onClick={download}>
            <Download className="h-3.5 w-3.5" /> download .md
          </Button>
        </div>
      </div>

      <div className="border border-foreground bg-card">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-foreground p-5">
          <div>
            <p className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">work sample card</p>
            <h1 className="font-display mt-1 text-2xl font-bold leading-tight">{sample.title}</h1>
            <p className="mt-1 text-muted-foreground">
              {sample.company} · hirist job #{sample.job_id}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {sample.coreSkills.map((s) => (
                <MonoTag key={s}>{s}</MonoTag>
              ))}
              <MonoTag>
                {minutes} min vs {sample.estimatedMinutes} target
              </MonoTag>
            </div>
          </div>
          <div className="flex gap-6">
            <ScoreDial score={readiness} label="work score" size={104} />
            <ScoreDial score={sample.honesty.score} label="jd transparency" size={104} />
          </div>
        </header>

        <div className="grid gap-0 lg:grid-cols-2">
          <section className="border-b border-foreground p-5 lg:border-b-0 lg:border-r">
            <SectionTitle index="01" title="The task" />
            <p className="mt-3 text-[15px] leading-relaxed">{sample.scenario}</p>
            <SectionTitle index="02" title="Delivered" />
            <ul className="mt-3 space-y-1.5">
              {checked.map((d, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                  {d}
                </li>
              ))}
            </ul>
            {log.link && (
              <p className="mt-3 break-all font-mono-data text-xs text-primary">
                <a href={log.link} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  {log.link}
                </a>
              </p>
            )}
            {log.notes && (
              <div className="mt-3 border-t border-border pt-3">
                <SectionTitle index="03" title="Notes" />
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{log.notes}</p>
              </div>
            )}
          </section>

          {review && (
            <section className="p-5">
              <SectionTitle index="04" title={`Review — ${review.sourceLabel}`} />
              <p className="mt-2 text-sm">{review.summary}</p>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <ul className="space-y-1.5 text-[13px]">{review.strengths.map((t, i) => <li key={i} className="text-ok">+ {t}</li>)}</ul>
                <ul className="space-y-1.5 text-[13px]">{review.gaps.map((t, i) => <li key={i} className="text-warn">− {t}</li>)}</ul>
              </div>
              {review.breakdown.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-border pt-3">
                  {review.breakdown.map((b) => (
                    <li key={b.label} className="flex justify-between text-xs"><span>{b.label}</span><span className="font-mono-data">{b.got}/{b.max}</span></li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="p-5">
            <SectionTitle index="05" title="Rubric scores" />
            <p className="mt-2 text-sm text-muted-foreground">Scored by the reviewer, not self-rated.</p>
            <ul className="mt-4 space-y-4">
              {sample.rubric.map((r, i) => (
                <li key={i}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm">{r}</span>
                    <span className="font-mono-data text-xs text-muted-foreground">
                      {scores[i]}/5
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={1}
                    value={scores[i]}
                    onChange={(e) => setScores(scores.map((s, j) => (j === i ? Number(e.target.value) : s)))}
                    disabled
                    className="mt-1.5 w-full accent-[hsl(var(--primary))]"
                    aria-label={r}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="border-t border-foreground p-5">
          <SectionTitle index="06" title="JD honesty findings" />
          <ul className="mt-3 grid gap-2 lg:grid-cols-2">
            {sample.honesty.findings.map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <SignalBadge level={f.level === "good" ? "yes" : f.level === "warn" ? "warn" : "info"}>{f.level}</SignalBadge>
                <span className="text-[13px] leading-snug">{f.text}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button variant="outline" onClick={onReset}>
              reset this work sample
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}
