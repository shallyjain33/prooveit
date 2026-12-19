import { useState } from "react";
import { Crosshair, Radar } from "lucide-react";
import { SearchView } from "@/views/SearchView";
import { JobView } from "@/views/JobView";
import { TaskView, type Worklog } from "@/views/TaskView";
import { CardView } from "@/views/CardView";
import { StandView } from "@/views/StandView";
import type { Job, WorkSample } from "@/types";
import { cn } from "@/lib/utils";

type View = { name: "search" } | { name: "job"; jobId: number } | { name: "task"; jobId: number } | { name: "card" } | { name: "stand" };

export default function App() {
  const [view, setView] = useState<View>({ name: "search" });
  const [job, setJob] = useState<Job | null>(null);
  const [sample, setSample] = useState<WorkSample | null>(null);
  const [log, setLog] = useState<Worklog | null>(null);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 md:px-6">
          <button
            onClick={() => setView({ name: "search" })}
            className="flex items-baseline gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-display text-lg font-bold tracking-tight">
              PROVE<span className="text-primary">/</span>IT
            </span>
            <span className="font-mono-data hidden text-[11px] uppercase tracking-wider text-muted-foreground sm:inline">
              test the job, not the JD
            </span>
          </button>

          <nav className="flex items-center gap-1" aria-label="main">
            <NavButton
              active={view.name !== "stand"}
              onClick={() => setView({ name: "search" })}
              icon={<Crosshair className="h-3.5 w-3.5" />}
              label="prove it"
            />
            <NavButton
              active={view.name === "stand"}
              onClick={() => setView({ name: "stand" })}
              icon={<Radar className="h-3.5 w-3.5" />}
              label="where i stand"
            />
          </nav>

          <span className="font-mono-data hidden items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground md:flex">
            <span className="h-1.5 w-1.5 animate-pulse bg-ok" aria-hidden />
            hirist MCP · live
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 md:px-6">
        {view.name === "search" && (
          <SearchView
            onSelect={(jobId) => {
              setJob(null);
              setView({ name: "job", jobId });
            }}
          />
        )}
        {view.name === "job" && (
          <JobView
            jobId={view.jobId}
            onBack={() => setView({ name: "search" })}
            onStart={(j) => {
              setJob(j);
              setView({ name: "task", jobId: j.id });
            }}
          />
        )}
        {view.name === "task" && (
          <TaskView
            jobId={view.jobId}
            onBack={() => setView(job ? { name: "job", jobId: job.id } : { name: "search" })}
            onFinish={(s, l) => {
              setSample(s);
              setLog(l);
              setView({ name: "card" });
            }}
          />
        )}
        {view.name === "card" && sample && log && (
          <CardView
            sample={sample}
            log={log}
            onBack={() => setView({ name: "task", jobId: sample.job_id })}
            onReset={() => {
              localStorage.removeItem(`proveit:worklog:${sample.job_id}`);
              setLog(null);
              setView({ name: "task", jobId: sample.job_id });
            }}
          />
        )}
        {view.name === "stand" && <StandView onOpenJob={(id) => { setJob(null); setView({ name: "job", jobId: id }); }} />}
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-4 md:px-6">
          <p className="font-mono-data text-[11px] text-muted-foreground">
            built on the hirist MCP · jobs, profiles & outcomes are real (names fictional) · read-only
          </p>
          <p className="font-mono-data text-[11px] text-muted-foreground">techground · 2026</p>
        </div>
      </footer>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "font-mono-data inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {icon}
      {label}
    </button>
  );
}
