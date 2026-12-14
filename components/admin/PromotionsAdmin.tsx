"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon, PencilIcon, PlusIcon, PowerOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/dialog";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Spinner } from "@/components/ui/skeleton";
import { AdminError, AdminLoading, ConfirmModal, EmptyState } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import {
  emptyPromotion,
  promotionFormSchema,
  promotionToFormValues,
  type PromotionFormOutput,
  type PromotionFormValues,
} from "@/components/admin/promotion-form-schema";
import {
  useCreatePromotionMutation,
  useDeactivatePromotionMutation,
  useListPromotionsQuery,
  useUpdatePromotionMutation,
} from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { formatDate, formatMoney } from "@/lib/format";
import type { Promotion } from "@/types";

type Editing = { mode: "create" } | { mode: "edit"; promotion: Promotion } | null;

function windowState(p: Promotion, now: number): { label: string; variant: "success" | "warning" | "muted" | "secondary" } {
  if (!p.isActive) return { label: "Inactive", variant: "muted" };
  if (p.endsAt && new Date(p.endsAt).getTime() < now) return { label: "Expired", variant: "secondary" };
  if (p.startsAt && new Date(p.startsAt).getTime() > now) return { label: "Scheduled", variant: "warning" };
  if (p.usageLimit !== null && p.redemptionCount >= p.usageLimit) return { label: "Used up", variant: "secondary" };
  return { label: "Active", variant: "success" };
}

export function PromotionsAdmin() {
  const { data, error, isLoading, isError, refetch } = useListPromotionsQuery();
  const [editing, setEditing] = useState<Editing>(null);
  const [deactivating, setDeactivating] = useState<Promotion | null>(null);
  const [deactivate, deactivateState] = useDeactivatePromotionMutation();
  const dispatch = useAppDispatch();
  // Captured once per mount; good enough for "expired/scheduled" labels.
  const [now] = useState(() => Date.now());

  async function confirmDeactivate() {
    if (!deactivating) return;
    try {
      await deactivate(deactivating.id).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Promotion deactivated", description: deactivating.code }));
      setDeactivating(null);
    } catch {
      // Toasted globally.
    }
  }

  return (
    <div className="grid gap-5">
      <AdminPageHeader
        title="Promotions"
        description={
          <span className="flex items-center gap-1.5">
            <InfoIcon className="size-4" aria-hidden />
            One promo code per order; applies on top of sale prices.
          </span>
        }
        actions={
          <Button size="lg" onClick={() => setEditing({ mode: "create" })}>
            <PlusIcon aria-hidden /> New promotion
          </Button>
        }
      />

      {isLoading ? (
        <AdminLoading label="Loading promotions" />
      ) : isError ? (
        <AdminError error={error} onRetry={refetch} />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No promotions yet">Create a code customers can apply at checkout.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs">
          <table className="stack-table w-full text-sm xl:min-w-[56rem]">
            <thead className="border-b border-border text-left text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Code</th>
                <th scope="col" className="px-4 py-3 font-medium">Discount</th>
                <th scope="col" className="px-4 py-3 font-medium">Max / min order</th>
                <th scope="col" className="px-4 py-3 font-medium">Valid</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Used</th>
                <th scope="col" className="px-4 py-3 font-medium">Per customer</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((p) => {
                const state = windowState(p, now);
                return (
                  <tr key={p.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold">{p.code}</p>
                      {p.description && <p className="line-clamp-2 text-xs text-muted-foreground xl:max-w-56">{p.description}</p>}
                      {p.eligibleCategories.length > 0 && (
                        <p className="text-xs text-muted-foreground">Only: {p.eligibleCategories.join(", ")}</p>
                      )}
                    </td>
                    <td data-label="Discount" className="px-4 py-3 font-semibold tabular-nums">
                      {p.type === "percentage" ? `${p.value}%` : formatMoney(p.value)}
                    </td>
                    <td data-label="Max / min order" className="px-4 py-3 text-xs tabular-nums">
                      <div>
                        <p>Max: {p.maxDiscount !== null ? formatMoney(p.maxDiscount) : "—"}</p>
                        <p className="text-muted-foreground">Min: {p.minSubtotal !== null ? formatMoney(p.minSubtotal) : "—"}</p>
                      </div>
                    </td>
                    <td data-label="Valid" className="px-4 py-3 text-xs text-muted-foreground">
                      <div>
                        <p>From: {p.startsAt ? formatDate(p.startsAt) : "now"}</p>
                        <p>Until: {p.endsAt ? formatDate(p.endsAt) : "no end"}</p>
                      </div>
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <Badge variant={state.variant}>{state.label}</Badge>
                    </td>
                    <td data-label="Used" className="px-4 py-3 tabular-nums">
                      {p.redemptionCount}
                      {p.usageLimit !== null ? ` / ${p.usageLimit}` : ""}
                    </td>
                    <td data-label="Per customer" className="px-4 py-3 tabular-nums">{p.perCustomerLimit ?? "∞"}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          onClick={() => setEditing({ mode: "edit", promotion: p })}
                          aria-label={`Edit ${p.code}`}
                          title="Edit"
                        >
                          <PencilIcon />
                        </Button>
                        {p.isActive && (
                          <Button
                            variant="ghost"
                            size="icon-lg"
                            onClick={() => setDeactivating(p)}
                            aria-label={`Deactivate ${p.code}`}
                            title="Deactivate"
                          >
                            <PowerOffIcon className="text-destructive" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <PromotionFormModal
          key={editing.mode === "edit" ? editing.promotion.id : "new"}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmModal
        open={deactivating !== null}
        onOpenChange={(open) => !open && setDeactivating(null)}
        title="Deactivate promotion?"
        description={
          deactivating
            ? `${deactivating.code} will stop working at checkout. Redemption history is kept and you can re-enable it by editing.`
            : undefined
        }
        confirmLabel="Deactivate"
        destructive
        pending={deactivateState.isLoading}
        onConfirm={() => void confirmDeactivate()}
      />
    </div>
  );
}

function PromotionFormModal({ editing, onClose }: { editing: NonNullable<Editing>; onClose: () => void }) {
  const isEdit = editing.mode === "edit";
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PromotionFormValues, unknown, PromotionFormOutput>({
    resolver: zodResolver(promotionFormSchema),
    defaultValues: isEdit ? promotionToFormValues(editing.promotion) : emptyPromotion(),
  });
  const type = useWatch({ control, name: "type" });
  const [createPromotion] = useCreatePromotionMutation();
  const [updatePromotion] = useUpdatePromotionMutation();
  const [serverError, setServerError] = useState<string | null>(null);
  const dispatch = useAppDispatch();

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const saved = isEdit
        ? await updatePromotion({ id: editing.promotion.id, body: values }).unwrap()
        : await createPromotion(values).unwrap();
      dispatch(toastAdded({ kind: "success", title: isEdit ? "Promotion saved" : "Promotion created", description: saved.code }));
      onClose();
    } catch (err) {
      setServerError(apiErrorMessage(err, "Couldn't save the promotion."));
    }
  });

  const codeField = register("code", {
    setValueAs: (v: string) => v.toUpperCase(),
  });

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={isEdit ? `Edit ${editing.promotion.code}` : "New promotion"}
      description="One promo code per order; applies on top of sale prices."
      className="w-[min(42rem,calc(100vw-2rem))]"
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        {serverError && (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {serverError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="promo-code" error={errors.code?.message} hint="Letters, numbers, - and _">
            <Input id="promo-code" className="font-mono uppercase" autoComplete="off" aria-invalid={!!errors.code} {...codeField} />
          </Field>
          <Field label="Type" htmlFor="promo-type" error={errors.type?.message}>
            <NativeSelect id="promo-type" {...register("type")}>
              <option value="percentage">Percentage off</option>
              <option value="fixed">Fixed amount off</option>
            </NativeSelect>
          </Field>
          <Field label="Description" htmlFor="promo-description" error={errors.description?.message} className="sm:col-span-2">
            <Input id="promo-description" {...register("description")} />
          </Field>
          <Field
            label={type === "percentage" ? "Percent off (1–100)" : "Amount off (৳)"}
            htmlFor="promo-value"
            error={errors.value?.message}
          >
            <Input id="promo-value" inputMode="decimal" className="tabular-nums" aria-invalid={!!errors.value} {...register("value")} />
          </Field>
          <Field label="Max discount (৳)" htmlFor="promo-max" error={errors.maxDiscount?.message} hint="Optional cap">
            <Input id="promo-max" inputMode="decimal" className="tabular-nums" {...register("maxDiscount")} />
          </Field>
          <Field label="Minimum subtotal (৳)" htmlFor="promo-min" error={errors.minSubtotal?.message} hint="Optional">
            <Input id="promo-min" inputMode="decimal" className="tabular-nums" {...register("minSubtotal")} />
          </Field>
          <Field
            label="Eligible categories"
            htmlFor="promo-categories"
            error={errors.eligibleCategories?.message}
            hint="Comma-separated; blank = all"
          >
            <Input id="promo-categories" placeholder="Women, Footwear" {...register("eligibleCategories")} />
          </Field>
          <Field label="Starts" htmlFor="promo-starts" error={errors.startsAt?.message} hint="Optional">
            <Input id="promo-starts" type="datetime-local" {...register("startsAt")} />
          </Field>
          <Field label="Ends" htmlFor="promo-ends" error={errors.endsAt?.message} hint="Optional">
            <Input id="promo-ends" type="datetime-local" {...register("endsAt")} />
          </Field>
          <Field label="Total usage limit" htmlFor="promo-usage" error={errors.usageLimit?.message} hint="Blank = unlimited">
            <Input id="promo-usage" inputMode="numeric" {...register("usageLimit")} />
          </Field>
          <Field label="Per-customer limit" htmlFor="promo-per-customer" error={errors.perCustomerLimit?.message} hint="Blank = unlimited">
            <Input id="promo-per-customer" inputMode="numeric" {...register("perCustomerLimit")} />
          </Field>
        </div>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" {...register("isActive")} />
          Active
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" size="lg" className="min-w-32" disabled={isSubmitting}>
            {isSubmitting ? <Spinner label="Saving" /> : isEdit ? "Save changes" : "Create promotion"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
