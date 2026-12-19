export interface JobSummary {
  id: number;
  title: string;
  company_id: number;
  company: string;
  min_experience_yrs: number;
  max_experience_yrs: number;
  min_salary_lpa: number;
  max_salary_lpa: number;
  work_mode: string;
  status: string;
  posted_on: string;
  applications_count: number;
  cities: string;
  skills: string;
}

export interface Job {
  id: number;
  company_id: number;
  title: string;
  designation: string;
  description: string;
  functional_area: string;
  min_experience_yrs: number;
  max_experience_yrs: number;
  min_salary_lpa: number;
  max_salary_lpa: number;
  salary_disclosed: number;
  work_mode: string;
  status: string;
  posted_at: string;
  applications_count: number;
  company: string;
  skills: string[];
  cities: string[];
  application_funnel: Record<string, number>;
}

export interface MarketInsights {
  skill: string;
  demand: {
    total_jobs: number;
    active_jobs: number;
    avg_min_salary_lpa: number;
    avg_max_salary_lpa: number;
    applications: number;
    monthly_postings: { month: string; jobs: number }[];
  };
  supply: {
    candidates: number;
    avg_experience_yrs: number;
    expected_ctc_lpa: { p25: number; median: number; p75: number; p90: number };
    candidates_per_active_job: number;
  };
  top_hiring_companies: { company_id: number; company: string; jobs: number }[];
  frequently_paired_skills: { skill: string; jobs: number }[];
}

export interface HonestyFinding {
  level: "good" | "warn" | "info";
  text: string;
}

export interface WorkSample {
  id: string;
  job_id: number;
  bucket: string;
  title: string;
  company: string;
  scenario: string;
  coreSkills: string[];
  spec: string[];
  deliverables: string[];
  rubric: string[];
  estimatedMinutes: number;
  reviewerNote: string;
  honesty: { score: number; findings: HonestyFinding[] };
}

export interface CandidateSummary {
  id: number;
  name: string;
  headline: string;
  total_experience_yrs: number;
  current_company: string;
  current_city: string;
  current_ctc_lpa: number;
  expected_ctc_lpa: number;
  notice_period: string;
  skills: string;
}

export interface StandAnalysis {
  total: number;
  byStatus: Record<string, number>;
  ghosted: number;
  stale: number;
  progressing: number;
  responseRate: number;
  headline: string;
  apps: {
    application_id: number;
    job_id: number;
    job_title?: string;
    company?: string;
    status: string;
    applied_on: string;
    days: number;
    verdict: { kind: string; text: string };
  }[];
}

export interface CandidateProfile {
  id: number;
  name: string;
  headline: string;
  total_experience_yrs: number;
  current_company: string;
  current_city: string;
  current_ctc_lpa: number;
  expected_ctc_lpa: number;
  notice_period: string;
  skills: string[];
  work_history?: { company: string; designation: string; duration?: string }[];
  education?: { degree: string; institute?: string }[];
}
