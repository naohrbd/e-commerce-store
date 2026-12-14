import { z } from "zod";
import { promotionInputSchema, type PromotionInput } from "@/lib/validation";
import type { Promotion } from "@/types";
import { TAKA_MESSAGE, TAKA_PATTERN, minorToTaka, takaToMinor } from "@/components/admin/money";

/**
 * Form-side promotion schema: amounts typed in taka, dates from
 * `datetime-local`, categories comma-separated. Pipes into the shared
 * `promotionInputSchema` so the API's rules still apply.
 */
const optionalTaka = z
  .string()
  .trim()
  .refine((v) => v === "" || TAKA_PATTERN.test(v), TAKA_MESSAGE)
  .transform((v) => (v === "" ? null : takaToMinor(v)));
const optionalCount = z
  .string()
  .trim()
  .refine((v) => v === "" || /^[1-9]\d*$/.test(v), "Enter a whole number above 0, or leave blank")
  .transform((v) => (v === "" ? null : Number(v)));
const localDateTime = z.string().transform((v) => (v ? new Date(v).toISOString() : null));

export const promotionFormSchema = z
  .object({
    code: z.string(),
    description: z.string(),
    type: z.enum(["percentage", "fixed"]),
    value: z.string().trim(),
    maxDiscount: optionalTaka,
    minSubtotal: optionalTaka,
    eligibleCategories: z.string(),
    /** Not editable here, but preserved so an edit doesn't clear it. */
    eligibleProductIds: z.array(z.string()),
    startsAt: localDateTime,
    endsAt: localDateTime,
    usageLimit: optionalCount,
    perCustomerLimit: optionalCount,
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "percentage" ? !/^\d+$/.test(v.value) : !TAKA_PATTERN.test(v.value)) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: v.type === "percentage" ? "Enter a whole percentage from 1 to 100" : TAKA_MESSAGE,
      });
    }
  })
  .transform((v): PromotionInput => ({
    ...v,
    code: v.code.trim().toUpperCase(),
    value: v.type === "percentage" ? Number(v.value) : takaToMinor(v.value),
    eligibleCategories: v.eligibleCategories
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean),
  }))
  .pipe(promotionInputSchema);

export type PromotionFormValues = z.input<typeof promotionFormSchema>;
export type PromotionFormOutput = z.output<typeof promotionFormSchema>;

/** ISO string → value for `<input type="datetime-local">` in the admin's own timezone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function emptyPromotion(): PromotionFormValues {
  return {
    code: "",
    description: "",
    type: "percentage",
    value: "",
    maxDiscount: "",
    minSubtotal: "",
    eligibleCategories: "",
    eligibleProductIds: [],
    startsAt: "",
    endsAt: "",
    usageLimit: "",
    perCustomerLimit: "",
    isActive: true,
  };
}

export function promotionToFormValues(p: Promotion): PromotionFormValues {
  return {
    code: p.code,
    description: p.description,
    type: p.type,
    value: p.type === "percentage" ? String(p.value) : minorToTaka(p.value),
    maxDiscount: minorToTaka(p.maxDiscount),
    minSubtotal: minorToTaka(p.minSubtotal),
    eligibleCategories: p.eligibleCategories.join(", "),
    eligibleProductIds: p.eligibleProductIds,
    startsAt: toLocalInput(p.startsAt),
    endsAt: toLocalInput(p.endsAt),
    usageLimit: p.usageLimit === null ? "" : String(p.usageLimit),
    perCustomerLimit: p.perCustomerLimit === null ? "" : String(p.perCustomerLimit),
    isActive: p.isActive,
  };
}
