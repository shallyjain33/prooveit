import type { StandAnalysis } from "./index";

export interface Review {
  source: "divyam" | "heuristic";
  sourceLabel: string;
  overall: number;
  scores: number[];
  summary: string;
  strengths: string[];
  gaps: string[];
  breakdown: { label: string; got: number; max: number }[];
}

export interface StandProfileInput {
  skills: string[];
  exp: number | "";
  city?: string;
  expectedCtc?: number | "";
  candidateId?: number | "";
}

export interface StandResult {
  profile: { name: string; skills: string[]; exp: number; city: string; expectedCtc: number | null; unknownSkills: string[] };
  cohort: { definition: string; size: number; avgExpectedCtc: number | null; yourCtcPercentile: number | null; applicants: number; shortlistRate: number; recruiterActionRate: number | null };
  score: number;
  tier: "strong" | "competitive" | "uphill";
  headline: string;
  criteria: { key: string; label: string; weight: number; score: number | null; detail: string }[];
  skillGaps: { skill: string; jobs: number; mustHave: number }[];
  peerSkills: { skill: string; peers: number; pct: number }[];
  topJobs: { id: number; title: string; company: string; coverage: number; salary: string; applications: number }[];
  own: StandAnalysis | null;
  ownVsPeers: { yourResponseRate: number; peerRecruiterActionRate: number } | null;
}
