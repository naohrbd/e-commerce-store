"use client";

import { BadgeCheckIcon, StoreIcon } from "lucide-react";
import { UserAvatar } from "@/components/common/UserAvatar";
import { RatingStars } from "@/components/products/RatingStars";
import { LOCALE } from "@/lib/shop-config";
import { useStoreInfo } from "@/components/common/StoreInfo";
import { cn } from "@/lib/utils";
import type { Review } from "@/types";

/**
 * Fixed time zone + date only: these cards are server-rendered, and a
 * viewer-local time would differ from the server's and break hydration.
 */
const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const shortDate = (iso: string) => dateFormat.format(new Date(iso));

const ROLE_LABEL = { admin: "Admin", moderator: "Moderator" } as const;

/** One public review. All user text renders as plain text (React escapes it). */
export function ReviewCard({
  review,
  headingLevel = 3,
  className,
  actions,
}: {
  review: Review;
  headingLevel?: 3 | 4;
  className?: string;
  actions?: React.ReactNode;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  const { name: storeName } = useStoreInfo();
  return (
    <article className={cn("grid gap-3", className)}>
      <header className="flex items-start gap-3">
        <UserAvatar name={review.authorName} photoURL={review.authorPhoto} />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium">
            <span aria-hidden>{review.authorName}</span>
            {review.verifiedPurchase && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                <BadgeCheckIcon className="size-3.5" aria-hidden />
                Verified purchase
              </span>
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            <time dateTime={review.createdAt}>{shortDate(review.createdAt)}</time>
            {review.edited && <span title={`Edited ${shortDate(review.updatedAt)}`}> (edited)</span>}
            {review.variantLabel && <span> · {review.variantLabel}</span>}
          </p>
        </div>
        {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
      </header>

      <div className="grid gap-1.5">
        <RatingStars value={review.rating} />
        {review.title && <Heading className="font-semibold leading-snug break-words">{review.title}</Heading>}
        <p className="text-sm leading-relaxed break-words whitespace-pre-line text-foreground/85">{review.body}</p>
      </div>

      {review.reply && (
        <div className="ml-4 grid gap-1.5 rounded-xl border-l-2 border-primary/60 bg-primary/5 py-3 pr-3 pl-4 sm:ml-12">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-primary">
              <StoreIcon className="size-3.5" aria-hidden />
              Response from {storeName}
            </span>
            <span className="text-muted-foreground">
              {review.reply.authorName} · {ROLE_LABEL[review.reply.authorRole]} ·{" "}
              <time dateTime={review.reply.updatedAt}>{shortDate(review.reply.updatedAt)}</time>
            </span>
          </p>
          <p className="text-sm leading-relaxed break-words whitespace-pre-line text-foreground/85">{review.reply.body}</p>
        </div>
      )}
    </article>
  );
}
