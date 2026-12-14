"use client";

import { useId } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/skeleton";
import { useReplyToReviewMutation } from "@/redux/api/reviewsApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { reviewReplySchema } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { AdminReview } from "@/types";

type ReplyValues = z.input<typeof reviewReplySchema>;
type ReplyOutput = z.output<typeof reviewReplySchema>;

const MAX = 1500;

/** Inline create/edit form for the single public staff reply on a review. */
export function ReplyEditor({ review, onDone }: { review: AdminReview; onDone: () => void }) {
  const id = useId();
  const fieldId = `${id}-reply`;
  const dispatch = useAppDispatch();
  const [save, state] = useReplyToReviewMutation();
  const editing = Boolean(review.reply);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<ReplyValues, unknown, ReplyOutput>({
    resolver: zodResolver(reviewReplySchema),
    defaultValues: { body: review.reply?.body ?? "" },
  });

  const length = useWatch({ control, name: "body" })?.length ?? 0;
  const fieldError = errors.body?.message;
  const serverError = state.isError ? apiErrorMessage(state.error, "Couldn't save the reply.") : undefined;

  const onSubmit = handleSubmit(async ({ body }) => {
    try {
      await save({ id: review.id, body, slug: review.product.slug || undefined }).unwrap();
      dispatch(toastAdded({ kind: "success", title: editing ? "Reply updated" : "Reply posted", description: review.product.name }));
      onDone();
    } catch {
      // Toasted globally; the message is also shown inline below.
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-2 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
      <Label htmlFor={fieldId}>{editing ? "Edit your reply" : "Your reply"}</Label>
      <Textarea
        id={fieldId}
        rows={4}
        maxLength={MAX}
        autoFocus
        className="bg-white"
        aria-invalid={Boolean(fieldError) || undefined}
        aria-describedby={`${fieldId}-hint${fieldError ? ` ${fieldId}-error` : ""}`}
        disabled={state.isLoading}
        {...register("body")}
      />
      <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
        <p id={`${fieldId}-hint`} className="text-zinc-500">
          Your reply is public and shown as &lsquo;Response from Storefront&rsquo;.
        </p>
        <span className={cn("tabular-nums", length > MAX ? "text-destructive" : "text-zinc-400")}>
          {length}/{MAX}
        </span>
      </div>
      {fieldError && (
        <p id={`${fieldId}-error`} role="alert" className="text-xs text-destructive">
          {fieldError}
        </p>
      )}
      {serverError && (
        <p role="alert" className="text-xs text-destructive">
          {serverError}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={state.isLoading}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={state.isLoading}>
          {state.isLoading ? <Spinner label="Saving reply" className="size-3.5" /> : editing ? "Save reply" : "Post reply"}
        </Button>
      </div>
    </form>
  );
}
