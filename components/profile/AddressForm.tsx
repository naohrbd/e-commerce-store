"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { AddressFields, addressToFormValues, cleanAddress } from "@/components/account/AddressFields";
import { useAddAddressMutation, useUpdateAddressMutation } from "@/redux/api/profileApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { addressInputSchema } from "@/lib/validation";
import type { Address } from "@/types";

const EMPTY = {
  label: "",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  area: "",
  postalCode: "",
  isDefault: false,
};

/** Add (no `address`) or edit a saved address. Mutations return the full profile, which updates the cache. */
export function AddressForm({
  address,
  defaults,
  onDone,
  onCancel,
}: {
  address?: Address;
  defaults?: { fullName?: string; phone?: string; isDefault?: boolean };
  onDone: () => void;
  onCancel: () => void;
}) {
  const [addAddress, { isLoading: adding }] = useAddAddressMutation();
  const [updateAddress, { isLoading: updating }] = useUpdateAddressMutation();
  const pending = adding || updating;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addressInputSchema),
    defaultValues: address
      ? { ...EMPTY, ...addressToFormValues(address), label: address.label ?? "", isDefault: address.isDefault }
      : { ...EMPTY, ...defaults },
  });

  const onSubmit = handleSubmit(async (values) => {
    const body = cleanAddress({ ...values, label: values.label || undefined });
    try {
      if (address) await updateAddress({ id: address.id, body }).unwrap();
      else await addAddress(body).unwrap();
      onDone();
    } catch (err) {
      setError("root", { message: apiErrorMessage(err, "Couldn't save this address") });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <Field label="Label (optional)" htmlFor="addr-label" error={errors.label?.message} hint="e.g. Home, Office">
        <Input
          id="addr-label"
          maxLength={30}
          aria-invalid={errors.label ? true : undefined}
          aria-describedby={errors.label ? "addr-label-error" : undefined}
          disabled={pending}
          {...register("label")}
        />
      </Field>
      <AddressFields idPrefix="addr" register={register} errors={errors} disabled={pending} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primary" disabled={pending} {...register("isDefault")} />
        Use as my default delivery address
      </label>
      {errors.root?.message && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : address ? "Save address" : "Add address"}
        </Button>
      </div>
    </form>
  );
}
