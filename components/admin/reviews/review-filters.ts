import type { AdminReviewFilters } from "@/redux/api/reviewsApi";
import type { AdminReviewList } from "@/types";

export type ReviewTab = "unreplied" | "published" | "hidden";

export const REVIEW_TABS: { value: ReviewTab | undefined; label: string; countKey: keyof AdminReviewList["counts"] }[] = [
  { value: undefined, label: "All", countKey: "all" },
  { value: "unreplied", label: "Needs reply", countKey: "unreplied" },
  { value: "published", label: "Published", countKey: "published" },
  { value: "hidden", label: "Hidden", countKey: "hidden" },
];

export const RATING_OPTIONS = [5, 4, 3, 2, 1] as const;

export interface ReviewUrlState {
  tab: ReviewTab | undefined;
  rating: number | undefined;
  q: string | undefined;
}

/** URL → UI state; anything unrecognised is ignored. */
export function readReviewUrlState(params: URLSearchParams): ReviewUrlState {
  const tab = params.get("tab");
  const rating = Number(params.get("rating"));
  return {
    tab: tab === "unreplied" || tab === "published" || tab === "hidden" ? tab : undefined,
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
    q: params.get("q")?.trim().slice(0, 80) || undefined,
  };
}

/** UI state → API filters. */
export function toApiFilters({ tab, rating, q }: ReviewUrlState): AdminReviewFilters {
  return {
    status: tab === "published" || tab === "hidden" ? tab : undefined,
    replied: tab === "unreplied" ? "no" : undefined,
    rating,
    q,
  };
}
