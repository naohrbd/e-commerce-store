"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { StarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Textarea } from "@/components/ui/input";
import { useSaveReviewMutation } from "@/redux/api/reviewsApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { reviewInputSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { Review } from "@/types";

const BODY_MAX = 2000;
const TITLE_MAX = 100;
const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/**
 * Create or edit the signed-in customer's review. The server re-checks
 * eligibility (delivered order) and validation; errors are shown inline.
 */
export function ReviewForm({
  slug,
  review,
  onDone,
  onCancel,
}: {
  slug: string;
  review: Review | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const dispatch = useAppDispatch();
  const [saveReview, { isLoading: pending }] = useSaveReviewMutation();
  const [hover, setHover] = useState(0);

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(reviewInputSchema),
    defaultValues: {
      rating: review?.rating ?? 0,
      title: review?.title ?? "",
      body: review?.body ?? "",
    },
  });

  const rating = useWatch({ control, name: "rating" }) || 0;
  const bodyLength = (useWatch({ control, name: "body" }) ?? "").length;
  const shownRating = hover || rating;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await saveReview({ slug, rating: values.rating, title: values.title ?? undefined, body: values.body }).unwrap();
      dispatch(toastAdded({ kind: "success", title: review ? "Review updated" : "Thanks for your review!" }));
      onDone();
    } catch (err) {
      setError("root", { message: apiErrorMessage(err, "Couldn't save your review") });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <fieldset
        className="grid gap-2"
        aria-describedby={errors.rating ? "review-rating-error" : undefined}
        aria-invalid={errors.rating ? true : undefined}
        disabled={pending}
      >
        <legend className="mb-2 text-sm font-medium">
          Your rating <span className="text-destructive" aria-hidden>*</span>
          <span className="sr-only">(required)</span>
        </legend>
        {/* Native radios in one group: arrow keys move between (and select) stars. */}
        <div className="flex items-center gap-3">
          <div className="flex gap-0.5" onMouseLeave={() => setHover(0)}>
            <Controller
              control={control}
              name="rating"
              render={({ field }) => (
                <>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label
                      key={n}
                      className="cursor-pointer rounded-md p-0.5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                      onMouseEnter={() => setHover(n)}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={n}
                        checked={field.value === n}
                        onChange={() => field.onChange(n)}
                        onBlur={field.onBlur}
                        ref={n === 1 ? field.ref : undefined}
                        className="sr-only"
                        aria-label={`${n} ${n === 1 ? "star" : "stars"}, ${RATING_WORDS[n]}`}
                      />
                      <StarIcon
                        aria-hidden
                        className={cn(
                          "size-8 transition-colors",
                          n <= shownRating
                            ? "fill-amber-400 text-amber-400"
                            : "fill-transparent text-zinc-300 dark:text-zinc-600",
                        )}
                      />
                    </label>
                  ))}
                </>
              )}
            />
          </div>
          <span className="text-sm text-muted-foreground" aria-hidden>
            {RATING_WORDS[shownRating]}
          </span>
        </div>
        {errors.rating && (
          <p id="review-rating-error" role="alert" className="text-xs text-destructive">
            Choose a rating
          </p>
        )}
      </fieldset>

      <Field label="Title (optional)" htmlFor="review-title" error={errors.title?.message}>
        <Input
          id="review-title"
          maxLength={TITLE_MAX}
          placeholder="Sum it up in a few words"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "review-title-error" : undefined}
          disabled={pending}
          {...register("title")}
        />
      </Field>

      <div className="grid gap-1.5">
        <Label htmlFor="review-body">
          Your review <span className="text-destructive" aria-hidden>*</span>
        </Label>
        <Textarea
          id="review-body"
          rows={6}
          maxLength={BODY_MAX}
          required
          placeholder="What did you like or dislike? How was the fit and quality?"
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={cn("review-body-count", errors.body && "review-body-error")}
          disabled={pending}
          {...register("body")}
        />
        <div className="flex items-start justify-between gap-3">
          {errors.body ? (
            <p id="review-body-error" role="alert" className="text-xs text-destructive">
              {errors.body.message}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">At least 10 characters.</p>
          )}
          <p
            id="review-body-count"
            className={cn(
              "shrink-0 text-xs tabular-nums",
              bodyLength > BODY_MAX - 100 ? "text-amber-700 dark:text-warning" : "text-muted-foreground",
            )}
          >
            {bodyLength}/{BODY_MAX}
            <span className="sr-only"> characters</span>
          </p>
        </div>
      </div>

      {errors.root?.message && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : review ? "Update review" : "Submit review"}
        </Button>
      </div>
    </form>
  );
}
