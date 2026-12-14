"use client";

import { useState } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/admin/AdminStates";
import { useUpdateUserMutation } from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/types";

/** What a newly granted staff role unlocks — shown before confirming the change. */
const GRANT_WARNING: Partial<Record<Role, string>> = {
  moderator:
    "They'll get access to the admin panel: products, attributes and order fulfilment, including customers' names, phone numbers and shipping addresses.",
  admin:
    "They'll get full access to the admin panel, including every customer's personal data, finances, refunds, promotions and the ability to change other people's roles.",
};

function InlineError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      {apiErrorMessage(error, "Couldn't update this user.")}
    </p>
  );
}

export function ChangeRoleDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [role, setRole] = useState<Role>(user.role);
  const [updateUser, { isLoading, error }] = useUpdateUserMutation();
  const dispatch = useAppDispatch();
  const changed = role !== user.role;
  const warning = changed ? GRANT_WARNING[role] : undefined;
  const losingAccess = changed && role === "customer";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!changed) return;
    try {
      await updateUser({ id: user.id, role }).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Role updated", description: `${user.name} is now ${ROLE_LABELS[role].toLowerCase()}.` }));
      onClose();
    } catch {
      // Shown inline below (and toasted globally).
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isLoading && onClose()}
      title="Change role"
      description={`${user.name} · ${user.email}`}
    >
      <form onSubmit={submit} className="grid gap-4">
        <fieldset className="grid gap-2" disabled={isLoading}>
          <legend className="mb-2 text-sm font-medium">Role</legend>
          {ROLES.map((r) => (
            <label
              key={r}
              htmlFor={`role-${r}`}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                role === r ? "border-primary bg-primary/5" : "border-zinc-200 bg-white hover:bg-zinc-50",
              )}
            >
              <input
                id={`role-${r}`}
                type="radio"
                name="role"
                value={r}
                checked={role === r}
                onChange={() => setRole(r)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="grid gap-0.5">
                <span className="text-sm font-medium text-zinc-900">
                  {ROLE_LABELS[r]}
                  {r === user.role && <span className="ml-2 text-xs font-normal text-zinc-500">(current)</span>}
                </span>
                <span className="text-xs text-zinc-500">{ROLE_DESCRIPTIONS[r]}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {warning && (
          <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="note">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{warning} Only grant this to people you trust.</span>
          </p>
        )}
        {losingAccess && (
          <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-700">
            They&apos;ll lose admin panel access on their next request. Their customer account and orders are kept.
          </p>
        )}

        <InlineError error={error} />

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={!changed || isLoading}>
            {isLoading ? <Spinner label="Saving" /> : "Save role"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ToggleDisabledDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [updateUser, { isLoading, error }] = useUpdateUserMutation();
  const dispatch = useAppDispatch();
  const disabling = !user.disabled;

  async function confirm() {
    try {
      await updateUser({ id: user.id, disabled: disabling }).unwrap();
      dispatch(toastAdded({ kind: "success", title: disabling ? "Account disabled" : "Account enabled", description: user.name }));
      onClose();
    } catch {
      // Shown inline (and toasted globally).
    }
  }

  return (
    <ConfirmModal
      open
      onOpenChange={(open) => !open && !isLoading && onClose()}
      title={disabling ? `Disable ${user.name}?` : `Enable ${user.name}?`}
      description={
        disabling
          ? "They'll be signed out everywhere immediately and won't be able to sign in or place orders until the account is enabled again. Their orders and data are kept."
          : `${user.name} will be able to sign in again with their ${ROLE_LABELS[user.role].toLowerCase()} role.`
      }
      confirmLabel={disabling ? "Disable account" : "Enable account"}
      destructive={disabling}
      pending={isLoading}
      onConfirm={() => void confirm()}
    >
      <InlineError error={error} />
    </ConfirmModal>
  );
}
