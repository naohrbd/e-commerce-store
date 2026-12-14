"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquareTextIcon, PencilIcon, StarIcon, Trash2Icon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Label, NativeSelect } from "@/components/ui/input";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { RatingStars } from "@/components/products/RatingStars";
import { ReviewCard } from "@/components/products/reviews/ReviewCard";
import { ReviewForm } from "@/components/products/reviews/ReviewForm";
import { useAuth } from "@/redux/features/auth/useAuth";
import {
  useDeleteMyReviewMutation,
  useGetMyReviewQuery,
  useListProductReviewsInfiniteQuery,
  type ReviewListArgs,
} from "@/redux/api/reviewsApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { cn } from "@/lib/utils";
import type { ReviewPage, ReviewSummary } from "@/types";

type Sort = NonNullable<ReviewListArgs["sort"]>;
const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Product page reviews: summary + rating filter, sortable list, and the
 * signed-in customer's "write / edit your review" panel.
 */
export function ProductReviews({
  slug,
  productName,
  initial,
}: {
  slug: string;
  productName: string;
  /** Server-rendered first page (newest, unfiltered) — shown until the client query has data. */
  initial: ReviewPage | null;
}) {
  const [sort, setSort] = useState<Sort>("newest");
  const [rating, setRating] = useState<number | undefined>(undefined);
  const isDefault = sort === "newest" && rating === undefined;

  const {
    data,
    currentData,
    isFetching,
    isError,
    isFetchNextPageError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useListProductReviewsInfiniteQuery({ slug, sort, rating });

  // Same pattern as ProductResults: render the server page until the client
  // fetch for the default args lands, so SSR HTML and hydration match.
  const serverRendered = isDefault && initial ? { pages: [initial], pageParams: [null] } : undefined;
  const usingServerData = !currentData && !data && Boolean(serverRendered);
  const shown = currentData ?? serverRendered ?? data;
  const stale = !currentData && isFetching && !usingServerData;
  const items = shown?.pages.flatMap((p) => p.items) ?? [];
  const summary: ReviewSummary | undefined = (currentData ?? data)?.pages[0]?.summary ?? initial?.summary;
  const canLoadMore = !stale && hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

  const toggleRating = (star: number) => setRating((r) => (r === star ? undefined : star));

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-12 scroll-mt-24">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-8">
        <div className="grid content-start gap-6 lg:sticky lg:top-24">
          <div className="surface grid gap-5 rounded-2xl p-5 sm:p-6">
            <h2 id="reviews-heading" className="text-lg font-semibold tracking-tight">
              Customer reviews
            </h2>
            {summary ? (
              <RatingSummary summary={summary} selected={rating} onSelect={toggleRating} />
            ) : (
              <Skeleton className="h-40 rounded-xl" />
            )}
          </div>
          <MyReviewPanel slug={slug} productName={productName} />
        </div>

        <div className="surface grid content-start gap-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
              {stale
                ? "Updating reviews…"
                : rating
                  ? `${plural(summary?.distribution[rating - 1] ?? items.length, "review")} with ${plural(rating, "star")}`
                  : summary
                    ? plural(summary.count, "review")
                    : ""}
            </p>
            <div className="flex items-center gap-2">
              {rating !== undefined && (
                <Button variant="ghost" size="sm" onClick={() => setRating(undefined)}>
                  Clear filter
                </Button>
              )}
              <Label htmlFor="reviews-sort" className="text-muted-foreground">
                Sort by
              </Label>
              <NativeSelect
                id="reviews-sort"
                className="h-9 w-auto"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          {!shown && isError && !isFetching ? (
            <div role="alert" className="grid justify-items-center gap-3 py-10 text-center">
              <p className="font-medium">We couldn&apos;t load reviews</p>
              <Button variant="outline" size="lg" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          ) : !shown ? (
            <div aria-busy="true" className="grid gap-4">
              <span className="sr-only" role="status">
                Loading reviews
              </span>
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 && !stale ? (
            <div className="grid justify-items-center gap-2 py-10 text-center">
              <MessageSquareTextIcon className="size-10 text-muted-foreground" aria-hidden />
              {rating ? (
                <>
                  <p className="font-semibold">No {plural(rating, "star")} reviews</p>
                  <Button variant="outline" size="lg" onClick={() => setRating(undefined)}>
                    Show all reviews
                  </Button>
                </>
              ) : (
                <>
                  <p className="font-semibold">No reviews yet</p>
                  <p className="max-w-xs text-sm text-muted-foreground">
                    Bought this? Share what you think once your order arrives.
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              <ul
                className={cn(
                  "grid divide-y divide-border/70 transition-opacity",
                  stale && "pointer-events-none opacity-60",
                )}
                aria-busy={stale || isFetchingNextPage}
              >
                {items.map((r) => (
                  <li key={r.id} className="py-5 first:pt-0 last:pb-0">
                    <ReviewCard review={r} />
                  </li>
                ))}
              </ul>
              <div className="flex justify-center pt-2">
                {isFetchNextPageError ? (
                  <div role="alert" className="grid justify-items-center gap-2">
                    <p className="text-sm text-muted-foreground">Couldn&apos;t load more reviews.</p>
                    <Button variant="outline" size="lg" onClick={() => void fetchNextPage()}>
                      Retry
                    </Button>
                  </div>
                ) : isFetchingNextPage ? (
                  <Spinner className="size-5 text-primary" label="Loading more reviews" />
                ) : hasNextPage || (usingServerData && initial?.nextCursor) ? (
                  <Button variant="outline" size="lg" disabled={!canLoadMore} onClick={() => void fetchNextPage()}>
                    Load more reviews
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function RatingSummary({
  summary,
  selected,
  onSelect,
}: {
  summary: ReviewSummary;
  selected: number | undefined;
  onSelect: (star: number) => void;
}) {
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4">
        <p className="text-5xl font-bold tracking-tight tabular-nums">
          {summary.count ? summary.average.toFixed(1) : "–"}
          <span className="sr-only"> out of 5</span>
        </p>
        <div className="grid gap-1">
          <RatingStars value={summary.average} size="md" />
          <p className="text-sm text-muted-foreground">
            {summary.count ? `Based on ${plural(summary.count, "review")}` : "No reviews yet"}
          </p>
        </div>
      </div>

      {summary.count > 0 && (
        <ul className="grid gap-1" aria-label="Filter reviews by rating">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = summary.distribution[star - 1];
            const pct = summary.count ? Math.round((n / summary.count) * 100) : 0;
            const active = selected === star;
            return (
              <li key={star}>
                <button
                  type="button"
                  aria-pressed={active}
                  disabled={n === 0 && !active}
                  onClick={() => onSelect(star)}
                  aria-label={`${plural(star, "star")}: ${plural(n, "review")} (${pct}%)`}
                  className={cn(
                    "grid w-full grid-cols-[2.25rem_1fr_2.5rem] items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors outline-none",
                    "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent",
                    active && "bg-primary/10 ring-1 ring-primary/40 hover:bg-primary/15",
                  )}
                >
                  <span className="inline-flex items-center gap-0.5 tabular-nums" aria-hidden>
                    {star}
                    <StarIcon className="size-3.5 fill-amber-400 text-amber-400" />
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="text-right text-xs text-muted-foreground tabular-nums" aria-hidden>
                    {n}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- write / edit

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
/** True when the page was opened at #reviews (e.g. from an order's "Write a review" link). */
function useHashIsReviews() {
  return useSyncExternalStore(
    subscribeHash,
    () => window.location.hash === "#reviews",
    () => false,
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass grid gap-3 rounded-2xl p-5" aria-live="polite">
      {children}
    </div>
  );
}

function MyReviewPanel({ slug, productName }: { slug: string; productName: string }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isAuthenticated, isResolving } = useAuth();
  const { data, isLoading, isError, error, refetch } = useGetMyReviewQuery(slug, {
    skip: isResolving || !isAuthenticated,
  });
  const [deleteReview, { isLoading: deleting }] = useDeleteMyReviewMutation();
  const hashIsReviews = useHashIsReviews();
  // null = untouched: auto-open when arriving at #reviews and able to write one.
  const [formOpen, setFormOpen] = useState<boolean | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const review = data?.review ?? null;
  const canWrite = Boolean(data?.eligible && !review);
  const open = formOpen ?? (hashIsReviews && canWrite);

  async function onDelete() {
    try {
      await deleteReview(slug).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Review deleted" }));
      setConfirmDelete(false);
      setFormOpen(false); // don't auto-open the form just because #reviews is in the URL
      router.refresh();
    } catch {
      // Toasted globally.
    }
  }

  let content: React.ReactNode;
  if (isResolving || (isAuthenticated && isLoading)) {
    content = <Skeleton className="h-16 rounded-xl" />;
  } else if (!isAuthenticated || (data && !data.eligible && data.reason === "not_signed_in")) {
    content = (
      <>
        <p className="text-sm text-muted-foreground">Bought this product? Sign in to share your experience.</p>
        <Link
          href={`/login?next=/products/${encodeURIComponent(slug)}%23reviews`}
          className={buttonVariants({ variant: "outline", size: "lg", className: "justify-self-start" })}
        >
          Sign in to review
        </Link>
      </>
    );
  } else if (isError || !data) {
    content = (
      <div role="alert" className="grid gap-2">
        <p className="text-sm text-muted-foreground">{apiErrorMessage(error, "Couldn't check whether you can review this.")}</p>
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  } else if (!data.eligible) {
    content = (
      <p className="text-sm text-muted-foreground">
        {data.reason === "not_delivered"
          ? "You can review this once your order is delivered."
          : "Only customers who bought this product can review it."}
      </p>
    );
  } else if (review) {
    content = (
      <>
        <h3 className="text-sm font-semibold">Your review</h3>
        <ReviewCard
          review={review}
          headingLevel={4}
          actions={
            <>
              <Button variant="ghost" size="icon-sm" aria-label="Edit your review" onClick={() => setFormOpen(true)}>
                <PencilIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete your review"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2Icon />
              </Button>
            </>
          }
        />
      </>
    );
  } else {
    content = (
      <>
        <p className="text-sm text-muted-foreground">You bought this — how was it?</p>
        <Button size="lg" className="justify-self-start" onClick={() => setFormOpen(true)}>
          <PencilIcon aria-hidden /> Write a review
        </Button>
      </>
    );
  }

  return (
    <PanelShell>
      {content}

      {data?.eligible && (
        <Modal
          open={open}
          onOpenChange={setFormOpen}
          title={review ? "Edit your review" : "Write a review"}
          description={productName}
        >
          <ReviewForm
            slug={slug}
            review={review}
            onCancel={() => setFormOpen(false)}
            onDone={() => {
              setFormOpen(false);
              // Product rating (header stars, JSON-LD) is server-rendered; pull the fresh value.
              router.refresh();
            }}
          />
        </Modal>
      )}

      <Modal
        open={confirmDelete}
        onOpenChange={(o) => !deleting && setConfirmDelete(o)}
        title="Delete your review?"
        description="It will be removed from this product page. You can write a new one later."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="lg" disabled={deleting} onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button variant="destructive" size="lg" disabled={deleting} onClick={() => void onDelete()}>
            {deleting ? "Deleting…" : "Delete review"}
          </Button>
        </div>
      </Modal>
    </PanelShell>
  );
}
