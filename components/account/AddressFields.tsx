"use client";

import type { UseFormRegisterReturn } from "react-hook-form";
import { Field, Input } from "@/components/ui/input";
import type { ShippingAddressInput } from "@/lib/validation";

type FieldName = keyof ShippingAddressInput;

/**
 * The shipping-address inputs shared by checkout and the saved-address modal.
 * Takes the parent form's `register` so validation stays with that form's schema.
 */
export function AddressFields({
  idPrefix,
  register,
  errors,
  disabled,
}: {
  idPrefix: string;
  register: (name: FieldName) => UseFormRegisterReturn;
  errors: Partial<Record<FieldName, { message?: string }>>;
  disabled?: boolean;
}) {
  const input = (name: FieldName, props: React.ComponentProps<"input"> = {}) => {
    const id = `${idPrefix}-${name}`;
    const error = errors[name]?.message;
    return (
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={disabled}
        {...props}
        {...register(name)}
      />
    );
  };
  const err = (name: FieldName) => errors[name]?.message;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor={`${idPrefix}-fullName`} error={err("fullName")}>
        {input("fullName", { autoComplete: "name" })}
      </Field>
      <Field label="Mobile number" htmlFor={`${idPrefix}-phone`} error={err("phone")} hint="e.g. 017XXXXXXXX">
        {input("phone", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
      </Field>
      <Field label="Address" htmlFor={`${idPrefix}-line1`} error={err("line1")} className="sm:col-span-2">
        {input("line1", { autoComplete: "address-line1", placeholder: "House, road, block" })}
      </Field>
      <Field label="Address line 2 (optional)" htmlFor={`${idPrefix}-line2`} error={err("line2")} className="sm:col-span-2">
        {input("line2", { autoComplete: "address-line2", placeholder: "Apartment, floor, landmark" })}
      </Field>
      <Field label="City" htmlFor={`${idPrefix}-city`} error={err("city")}>
        {input("city", { autoComplete: "address-level2" })}
      </Field>
      <Field label="Area (optional)" htmlFor={`${idPrefix}-area`} error={err("area")}>
        {input("area", { autoComplete: "address-level3" })}
      </Field>
      <Field label="Postal code (optional)" htmlFor={`${idPrefix}-postalCode`} error={err("postalCode")}>
        {input("postalCode", { inputMode: "numeric", autoComplete: "postal-code", maxLength: 4 })}
      </Field>
    </div>
  );
}

/** Drops empty optional strings so the server stores clean records. */
export function cleanAddress<T extends ShippingAddressInput>(value: T): T {
  const out = { ...value };
  for (const key of ["line2", "area", "postalCode"] as const) {
    if (!out[key]) delete out[key];
  }
  return out;
}

/** Saved address → form values (optional fields as "" so inputs stay controlled). */
export function addressToFormValues(a: ShippingAddressInput): ShippingAddressInput {
  return {
    fullName: a.fullName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 ?? "",
    city: a.city,
    area: a.area ?? "",
    postalCode: a.postalCode ?? "",
  };
}
