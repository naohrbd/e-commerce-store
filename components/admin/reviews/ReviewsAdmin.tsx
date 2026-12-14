"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { AdminError, EmptyState, LoadMore } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import { ReviewCard } from "@/components/admin/reviews/ReviewCard";
import {
  RATING_OPTIONS,
  REVIEW_TABS,
  readReviewUrlState,
  toApiFilters,
  type ReviewTab,
} from "@/components/admin/reviews/review-filters";
import { useListAdminReviewsInfiniteQuery } from "@/redux/api/reviewsApi";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";

const segment =
  "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const segmentOn = "bg-zinc-900 text-white";
const segmentOff = "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900";

const EMPTY: Record<ReviewTab | "all", { title: string; body: string }> = {
  all: { title: "No reviews yet", body: "Reviews appear here once customers review delivered orders." },
  unreplied: { title: "Nothing needs a reply", body: "Every review has a reply." },
  published: { title: "No published reviews", body: "Published reviews appear on product pages." },
  hidden: { title: "No hidden reviews", body: "Reviews you hide appear here so you can unhide them later." },
};

/** Admin → Reviews: reply to customers and hide reviews that break the guidelines. */
export function ReviewsAdmin() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const state = readReviewUrlState(new URLSearchParams(searchParams.toString()));
  const filters = toApiFilters(state);

  const [search, setSearch] = useState(state.q ?? "");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);

  function setParams(updates: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Push the debounced search box into the URL (external system sync, not derived state).
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (debouncedSearch === current) return;
    const next = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) next.set("q", debouncedSearch);
    else next.delete("q");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, searchParams, router, pathname]);

  const query = useListAdminReviewsInfiniteQuery(filters);
  const reviews = query.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = query.data?.pages[0]?.counts;
  const activeTab = REVIEW_TABS.find((t) => t.value === state.tab) ?? REVIEW_TABS[0]!;
  const tabTotal = counts?.[activeTab.countKey];
  const hasFilters = Boolean(state.rating || state.q);
  const hasAnyFilter = hasFilters || Boolean(state.tab);
  const empty = EMPTY[state.tab ?? "all"];

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = REVIEW_TABS.findIndex((t) => t.value === state.tab);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const t = REVIEW_TABS[(i + step + REVIEW_TABS.length) % REVIEW_TABS.length]!;
    setParams({ tab: t.value });
    document.getElementById(`reviews-tab-${t.countKey}`)?.focus();
  };

  return (
    <div className="grid gap-5">
      <AdminPageHeader
        title="Reviews"
        description="Reply to customers and hide reviews that break the guidelines. Replies are public and appear under the review."
      />

      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Filter reviews"
          className="flex max-w-full flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-xs"
          onKeyDown={onTabKey}
        >
          {REVIEW_TABS.map((t) => {
            const selected = state.tab === t.value;
            return (
              <button
                key={t.countKey}
                id={`reviews-tab-${t.countKey}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="reviews-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setParams({ tab: t.value })}
                className={cn(segment, selected ? segmentOn : segmentOff)}
              >
                {t.label}
                {counts && <span className="tabular-nums opacity-70">{counts[t.countKey]}</span>}
              </button>
            );
          })}
        </div>

        <NativeSelect
          aria-label="Filter by star rating"
          className="w-auto bg-white"
          value={state.rating ? String(state.rating) : ""}
          onChange={(e) => setParams({ rating: e.target.value || undefined })}
        >
          <option value="">Any rating</option>
          {RATING_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r} {r === 1 ? "star" : "stars"}
            </option>
          ))}
        </NativeSelect>

        <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
          <Input
            type="search"
            aria-label="Search reviews"
            placeholder="Search product, reviewer or text"
            className="bg-white pl-9"
            value={search}
            maxLength={80}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2">
          {query.isFetching && !query.isFetchingNextPage && !query.isLoading && (
            <Spinner label="Updating results" className="text-zinc-400" />
          )}
          {hasAnyFilter && (
            <Button
              variant="ghost"
              size="lg"
              onClick={() => {
                setSearch("");
                router.replace(pathname, { scroll: false });
              }}
            >
              <XIcon aria-hidden /> Clear
            </Button>
          )}
        </div>
      </div>

      <section
        id="reviews-panel"
        role="tabpanel"
        aria-labelledby={`reviews-tab-${activeTab.countKey}`}
        className="grid gap-3"
      >
        <p className="sr-only" aria-live="polite">
          {query.isSuccess && tabTotal !== undefined && `${reviews.length} of ${tabTotal} reviews shown`}
        </p>
        {query.isLoading ? (
          <ReviewsSkeleton />
        ) : query.isError ? (
          <AdminError error={query.error} onRetry={query.refetch} />
        ) : reviews.length === 0 ? (
          hasFilters ? (
            <EmptyState title="No reviews match">Try a different search or rating.</EmptyState>
          ) : (
            <EmptyState title={empty.title}>{empty.body}</EmptyState>
          )
        ) : (
          <div className="grid gap-3">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        )}

        <LoadMore
          hasNextPage={Boolean(query.hasNextPage)}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={() => void query.fetchNextPage()}
        />
      </section>
    </div>
  );
}

function ReviewsSkeleton() {
  return (
    <div role="status" aria-label="Loading reviews" className="grid gap-3">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="grid flex-1 gap-1.5">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-64" />
        </div>
      ))}
    </div>
  );
}
