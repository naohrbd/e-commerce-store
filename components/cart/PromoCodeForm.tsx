"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TagIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useApplyPromoMutation, useRemovePromoMutation } from "@/redux/api/cartApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { promoCodeSchema } from "@/lib/validation";
import type { DeliveryMethod } from "@/lib/shop-config";
import type { PromoResult } from "@/types";
import { cn } from "@/lib/utils";

/**
 * Apply / remove a promo code. The server validates the code and prices the
 * discount; we only show its verdict. One code per order (no stacking).
 */
export function PromoCodeForm({
  promo,
  delivery = "standard",
  idPrefix = "promo",
}: {
  promo: PromoResult | null;
  delivery?: DeliveryMethod;
  idPrefix?: string;
}) {
  const [applyPromo, { isLoading: applying }] = useApplyPromoMutation();
  const [removePromo, { isLoading: removing }] = useRemovePromoMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(promoCodeSchema), defaultValues: { code: "" } });

  const id = `${idPrefix}-code`;

  if (promo) {
    return (
      <div
        className={cn(
          "flex items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm",
          promo.valid ? "border-success/30 bg-success/10" : "border-warning/40 bg-warning/10",
        )}
      >
        <div className="flex min-w-0 gap-2">
          <TagIcon className={cn("mt-0.5 size-4 shrink-0", promo.valid ? "text-success" : "text-amber-700")} />
          <div className="min-w-0">
            <p className="font-semibold tracking-wide">{promo.code}</p>
            <p className={cn("text-xs", promo.valid ? "text-success" : "text-amber-800")} role={promo.valid ? undefined : "alert"}>
              {promo.message}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={removing}
          onClick={() => removePromo({ delivery }).unwrap().then(() => reset(), () => {})}
          aria-label={`Remove promo code ${promo.code}`}
        >
          <XIcon /> Remove
        </Button>
      </div>
    );
  }

  const onSubmit = handleSubmit(async ({ code }) => {
    try {
      await applyPromo({ code, delivery }).unwrap();
      reset();
    } catch (err) {
      setError("code", { message: apiErrorMessage(err, "This code couldn't be applied") });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-1.5">
      <Field label="Promo code" htmlFor={id} error={errors.code?.message} hint="One promo code per order — codes can't be combined.">
        <div className="flex gap-2">
          <Input
            id={id}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="Enter code"
            className="uppercase placeholder:normal-case"
            aria-invalid={errors.code ? true : undefined}
            aria-describedby={errors.code ? `${id}-error` : undefined}
            {...register("code")}
          />
          <Button type="submit" variant="outline" className="h-10 px-4" disabled={applying}>
            {applying ? "Applying…" : "Apply"}
          </Button>
        </div>
      </Field>
    </form>
  );
}
