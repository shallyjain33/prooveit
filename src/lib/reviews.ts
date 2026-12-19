import type { Review } from "@/types/extra";

// Work-sample results, one entry per position (job), kept in this browser.
export const REVIEWS_KEY = "proveit:reviews";

export interface SavedReview {
  jobId: number;
  title: string;
  company: string;
  review: Review;
  finishedAt: string;
}

export function loadReviews(): SavedReview[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(REVIEWS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Keeps one entry per job: a re-submit replaces the earlier score for that position.
export function saveReview(entry: SavedReview) {
  try {
    const rest = loadReviews().filter((r) => r.jobId !== entry.jobId);
    localStorage.setItem(REVIEWS_KEY, JSON.stringify([entry, ...rest]));
  } catch {
    /* storage unavailable: the score still shows on the card for this session */
  }
}
