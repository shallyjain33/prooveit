import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { JobSummary } from "@/types";
import { Bar, ErrorBlock, LoadingBlock, MonoTag, SignalBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Filters {
  query: string;
  skills: string;
  city: string;
  experience_years: string;
  min_salary_lpa: string;
  work_mode: string;
}

const INITIAL: Filters = { query: "", skills: "", city: "", experience_years: "", min_salary_lpa: "", work_mode: "" };

export function SearchView({ onSelect }: { onSelect: (jobId: number) => void }) {
  const [draft, setDraft] = useState<Filters>(INITIAL);
  const [filters, setFilters] = useState<Filters>(INITIAL);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function run(f: Filters, off: number) {
    setLoading(true);
    setError(null);
    try {
      const args: Record<string, string | number> = { limit: 15, offset: off };
      if (f.query) args.query = f.query;
      if (f.skills) args.skills = f.skills;
      if (f.city) args.city = f.city;
      if (f.experience_years) args.experience_years = f.experience_years;
      if (f.min_salary_lpa) args.min_salary_lpa = f.min_salary_lpa;
      if (f.work_mode) args.work_mode = f.work_mode;
      const res = await api.searchJobs(args);
      setJobs((prev) => (off === 0 ? res.results : [...prev, ...res.results]));
      setHasMore(res.has_more);
      setOffset(off + res.results.length);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    run(INITIAL, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxApps = Math.max(1, ...jobs.map((j) => j.applications_count));

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="space-y-3 border border-border bg-card p-4">
          <label className="block">
            <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">search</span>
            <Input
              value={draft.query}
              onChange={(e) => setDraft({ ...draft, query: e.target.value })}
              placeholder="backend, react, data…"
              className="mt-1"
              onKeyDown={(e) => e.key === "Enter" && (setFilters(draft), run(draft, 0))}
            />
          </label>
          <label className="block">
            <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">skills (comma separated)</span>
            <Input
              value={draft.skills}
              onChange={(e) => setDraft({ ...draft, skills: e.target.value })}
              placeholder="Golang, PostgreSQL"
              className="mt-1"
            />
          </label>
          <label className="block">
            <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">city</span>
            <Input value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} placeholder="Bengaluru, Remote…" className="mt-1" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">min exp (yrs)</span>
              <Input
                type="number"
                min={0}
                value={draft.experience_years}
                onChange={(e) => setDraft({ ...draft, experience_years: e.target.value })}
                className="mt-1"
              />
            </label>
            <label className="block">
              <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">min ₹ LPA</span>
              <Input
                type="number"
                min={0}
                value={draft.min_salary_lpa}
                onChange={(e) => setDraft({ ...draft, min_salary_lpa: e.target.value })}
                className="mt-1"
              />
            </label>
          </div>
          <label className="block">
            <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">work mode</span>
            <Select value={draft.work_mode} onValueChange={(v) => setDraft({ ...draft, work_mode: v === "any" ? "" : v })}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">any</SelectItem>
                <SelectItem value="Office">Office</SelectItem>
                <SelectItem value="Remote">Remote</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <Button
            className="w-full"
            onClick={() => {
              setFilters(draft);
              run(draft, 0);
            }}
            disabled={loading}
          >
            {loading ? "searching…" : "search hirist"}
          </Button>
          {(filters.query || filters.skills || filters.city) && (
            <button
              className="font-mono-data w-full text-center text-[11px] uppercase tracking-wider text-muted-foreground underline-offset-2 hover:underline"
              onClick={() => {
                setDraft(INITIAL);
                setFilters(INITIAL);
                run(INITIAL, 0);
              }}
            >
              reset filters
            </button>
          )}
        </div>
        <p className="font-mono-data px-1 text-[11px] leading-4 text-muted-foreground">
          live data · hirist MCP <br /> pick a role, inspect the JD honestly, then prove you can do the work.
        </p>
      </aside>

      <section aria-live="polite">
        {!!error && <ErrorBlock error={error} />}
        {loading && jobs.length === 0 && <LoadingBlock />}
        {!loading && jobs.length === 0 && !error && (
          <div className="border border-dashed border-border bg-card p-10 text-center">
            <p className="font-display text-lg font-semibold">No roles match.</p>
            <p className="mt-1 text-sm text-muted-foreground">Loosen a filter or two — the market is picky, not empty.</p>
          </div>
        )}
        <ul className="divide-y divide-border border border-border bg-card">
          {jobs.map((j) => (
            <li key={j.id}>
              <button
                onClick={() => onSelect(j.id)}
                className="block w-full px-4 py-4 text-left transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="font-display text-base font-semibold leading-snug">{j.title}</h3>
                  <span className="font-mono-data text-xs text-muted-foreground">
                    {j.min_experience_yrs}–{j.max_experience_yrs} yrs · {j.work_mode}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {j.company} · {j.cities}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <SignalBadge level={j.status === "active" ? "good" : "no"}>{j.status}</SignalBadge>
                  <MonoTag>
                    ₹{j.min_salary_lpa}–{j.max_salary_lpa} LPA
                  </MonoTag>
                  <MonoTag>{j.applications_count} applicants</MonoTag>
                  {j.posted_on && <MonoTag>posted {j.posted_on}</MonoTag>}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <Bar value={j.applications_count} max={maxApps} className="max-w-[200px]" />
                  <span className="font-mono-data text-[11px] text-muted-foreground">
                    {j.skills.split(",").slice(0, 4).join(" · ")}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
        {hasMore && (
          <Button variant="outline" className="mt-4 w-full" disabled={loading} onClick={() => run(filters, offset)}>
            {loading ? "loading…" : `load more (${offset} shown)`}
          </Button>
        )}
      </section>
    </div>
  );
}
