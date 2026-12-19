import type { Job, JobSummary, MarketInsights, WorkSample } from "@/types";
import type { Review, StandProfileInput, StandResult } from "@/types/extra";

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

async function postJSON<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${res.status}`);
  return data as T;
}

export const api = {
  searchJobs: (params: Record<string, string | number>) =>
    api.mcp<{ results: JobSummary[]; has_more: boolean; offset: number }>("search_jobs", params),
  mcp: async <T>(tool: string, args: Record<string, unknown> = {}): Promise<T> => postJSON<T>("/api/mcp", { tool, args }),
  job: (id: number) => getJSON<{ job: Job; insights: MarketInsights[] }>(`/api/job?id=${id}`),
  workSample: (id: number) => getJSON<WorkSample>(`/api/work-sample?id=${id}`),
  stand: (p: StandProfileInput) => postJSON<StandResult>("/api/stand", p),
  review: (p: { jobId: number; notes: string; link: string; checks: boolean[]; elapsed: number }) => postJSON<Review>("/api/review", p),
  config: () => getJSON<{ divyam: boolean }>("/api/config"),
};
