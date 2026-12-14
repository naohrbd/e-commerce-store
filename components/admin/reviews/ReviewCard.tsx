"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BadgeCheckIcon,
  EyeIcon,
  EyeOffIcon,
  ExternalLinkIcon,
  MessageSquareReplyIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Thumb } from "@/components/admin/Thumb";
import { ConfirmModal } from "@/components/admin/AdminStates";
import { RatingStars } from "@/components/products/RatingStars";
import { VariantLabelText } from "@/components/admin/VariantText";
import { ReplyEditor } from "@/components/admin/reviews/ReplyEditor";
import { useDeleteReviewReplyMutation, useSetReviewStatusMutation } from "@/redux/api/reviewsApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { ROLE_LABELS } from "@/lib/permissions";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminReview } from "@/types";

type Confirm = "hide" | "delete-reply" | null;

/** One review in the moderation list: content, staff-only context, reply and hide/unhide. */
export function ReviewCard({ review }: { review: AdminReview }) {
  const dispatch = useAppDispatch();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [setStatus, statusState] = useSetReviewStatusMutation();
  const [deleteReply, deleteState] = useDeleteReviewReplyMutation();

  const hidden = review.status === "hidden";
  const slug = review.product.slug || undefined;
  const headingId = `review-${review.id}-title`;
  const actionError = statusState.isError
    ? apiErrorMessage(statusState.error, "Couldn't change the review's visibility.")
    : deleteState.isError
      ? apiErrorMessage(deleteState.error, "Couldn't delete the reply.")
      : undefined;

  async function changeStatus(status: AdminReview["status"]) {
    try {
      await setStatus({ id: review.id, status, slug }).unwrap();
      dispatch(
        toastAdded({
          kind: "success",
          title: status === "hidden" ? "Review hidden" : "Review published",
          description: review.product.name,
        }),
      );
      setConfirm(null);
    } catch {
      // Toasted globally; shown inline too.
      setConfirm(null);
    }
  }

  async function removeReply() {
    try {
      await deleteReply({ id: review.id, slug }).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Reply deleted", description: review.product.name }));
    } catch {
      // Toasted globally; shown inline too.
    }
    setConfirm(null);
  }

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "grid gap-3 rounded-xl border bg-white p-4 shadow-xs",
        hidden ? "border-dashed border-zinc-300 bg-zinc-50/60" : "border-zinc-200",
      )}
    >
      {/* Product + status */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Thumb src={review.product.image?.url} alt={review.product.image?.alt ?? ""} className="size-10 shrink-0" />
          <div className="min-w-0">
            <Link
              href={`/admin/products/${review.product.id}`}
              className="block truncate text-sm font-medium text-zinc-900 hover:underline"
            >
              {review.product.name}
            </Link>
            {slug && (
              <a
                href={`/products/${slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 hover:underline"
              >
                View on store <ExternalLinkIcon className="size-3" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
        </div>
        <Badge variant={hidden ? "destructive" : "success"}>{hidden ? "Hidden" : "Published"}</Badge>
      </div>

      {/* Review content */}
      <div className={cn("grid gap-1", hidden && "opacity-75")}>
        <div className="flex flex-wrap items-center gap-2">
          <RatingStars value={review.rating} />
          <h3 id={headingId} className="text-sm font-semibold text-zinc-900">
            {review.title ?? <span className="sr-only">{`${review.rating}-star review by ${review.authorName}`}</span>}
          </h3>
        </div>
        <p className="text-sm whitespace-pre-line text-zinc-700">{review.body}</p>
        {review.variantLabel && (
          <p className="text-xs text-zinc-500">
            Variant: <VariantLabelText label={review.variantLabel} />
          </p>
        )}
      </div>

      {/* Staff-only context */}
      <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
        <div className="flex gap-1">
          <dt className="sr-only">Reviewer</dt>
          <dd className="font-medium text-zinc-700">{review.authorName}</dd>
        </div>
        {review.customer.email && (
          <div className="flex gap-1">
            <dt className="sr-only">Customer email</dt>
            <dd>
              <a href={`mailto:${review.customer.email}`} className="hover:text-zinc-900 hover:underline">
                {review.customer.email}
              </a>
            </dd>
          </div>
        )}
        {review.orderNumber && (
          <div className="flex gap-1">
            <dt>Order</dt>
            <dd>
              <Link
                href={`/admin/orders?q=${encodeURIComponent(review.orderNumber)}`}
                className="font-mono text-zinc-700 hover:underline"
              >
                {review.orderNumber}
              </Link>
            </dd>
          </div>
        )}
        <div className="flex gap-1">
          <dt className="sr-only">Posted</dt>
          <dd>
            <time dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
            {review.edited && <span title={`Edited ${formatDate(review.updatedAt)}`}> · edited</span>}
          </dd>
        </div>
        {review.verifiedPurchase && (
          <div className="flex items-center gap-1 text-emerald-700">
            <dt className="sr-only">Purchase</dt>
            <dd className="inline-flex items-center gap-1">
              <BadgeCheckIcon className="size-3.5" aria-hidden /> Verified purchase
            </dd>
          </div>
        )}
      </dl>

      {/* Reply */}
      {editing ? (
        <ReplyEditor review={review} onDone={() => setEditing(false)} />
      ) : review.reply ? (
        <div className="grid gap-1 rounded-lg border-l-2 border-zinc-300 bg-zinc-50 px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="font-medium text-zinc-800">{review.reply.authorName}</span>
            <Badge variant={review.reply.authorRole === "admin" ? "default" : "secondary"}>
              {ROLE_LABELS[review.reply.authorRole]}
            </Badge>
            <time dateTime={review.reply.updatedAt}>{formatDate(review.reply.updatedAt)}</time>
          </div>
          <p className="text-sm whitespace-pre-line text-zinc-700">{review.reply.body}</p>
        </div>
      ) : null}

      {actionError && (
        <p role="alert" className="text-xs text-destructive">
          {actionError}
        </p>
      )}

      {/* Actions */}
      {!editing && (
        <div className="flex flex-wrap justify-end gap-1.5 border-t border-zinc-100 pt-3">
          {review.reply ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <PencilIcon aria-hidden /> Edit reply
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirm("delete-reply")}>
                <Trash2Icon aria-hidden /> Delete reply
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <MessageSquareReplyIcon aria-hidden /> Reply
            </Button>
          )}
          {hidden ? (
            <Button
              variant="outline"
              size="sm"
              disabled={statusState.isLoading}
              onClick={() => void changeStatus("published")}
            >
              <EyeIcon aria-hidden /> Unhide
            </Button>
          ) : (
            <Button variant="destructive" size="sm" onClick={() => setConfirm("hide")}>
              <EyeOffIcon aria-hidden /> Hide
            </Button>
          )}
        </div>
      )}

      {confirm === "hide" && (
        <ConfirmModal
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title="Hide this review?"
          description="It will disappear from the product page and won't count toward the product's rating. You can unhide it later."
          confirmLabel="Hide review"
          destructive
          pending={statusState.isLoading}
          onConfirm={() => void changeStatus("hidden")}
        />
      )}
      {confirm === "delete-reply" && (
        <ConfirmModal
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title="Delete your reply?"
          description="The public response will be removed from the product page. The review itself stays."
          confirmLabel="Delete reply"
          destructive
          pending={deleteState.isLoading}
          onConfirm={() => void removeReply()}
        />
      )}
    </article>
  );
}
