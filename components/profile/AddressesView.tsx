"use client";

import { useState } from "react";
import { MapPinIcon, PencilIcon, PlusIcon, StarIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressBlock } from "@/components/account/AddressBlock";
import { cleanAddress } from "@/components/account/AddressFields";
import { AddressForm } from "@/components/profile/AddressForm";
import { useDeleteAddressMutation, useGetProfileQuery, useUpdateAddressMutation } from "@/redux/api/profileApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import type { Address } from "@/types";

type Editor = { mode: "add" } | { mode: "edit"; address: Address } | null;

export function AddressesView() {
  const { data: profile, isLoading, isError, error, refetch } = useGetProfileQuery();
  const [updateAddress, { isLoading: makingDefault, originalArgs: defaultArgs }] = useUpdateAddressMutation();
  const [deleteAddress, { isLoading: deleting }] = useDeleteAddressMutation();
  const [editor, setEditor] = useState<Editor>(null);
  const [confirmDelete, setConfirmDelete] = useState<Address | null>(null);

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2" aria-busy>
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div role="alert" className="surface grid max-w-md gap-3 rounded-2xl p-6">
        <p className="font-medium">We couldn&apos;t load your addresses.</p>
        <p className="text-sm text-muted-foreground">{apiErrorMessage(error)}</p>
        <Button variant="outline" className="justify-self-start" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const addresses = profile.addresses;

  const makeDefault = (a: Address) => {
    // PATCH replaces the whole address, so send it back unchanged apart from the flag.
    const { id, ...rest } = a;
    updateAddress({ id, body: cleanAddress({ ...rest, isDefault: true }) }).catch(() => {});
  };

  const onConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteAddress(confirmDelete.id).unwrap();
      setConfirmDelete(null);
    } catch {
      /* failure is toasted globally; keep the dialog open to retry */
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Saved addresses</h2>
        <Button size="lg" onClick={() => setEditor({ mode: "add" })}>
          <PlusIcon /> Add address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="surface flex flex-col items-center gap-3 rounded-2xl px-6 py-16 text-center">
          <MapPinIcon className="size-12 text-muted-foreground" />
          <h3 className="text-lg font-semibold">No saved addresses</h3>
          <p className="text-sm text-muted-foreground">Save an address to check out faster next time.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => {
            const settingThis = makingDefault && defaultArgs?.id === a.id;
            return (
              <li key={a.id} className="surface flex flex-col gap-4 rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{a.label || "Address"}</p>
                  {a.isDefault && <Badge variant="secondary">Default</Badge>}
                </div>
                <AddressBlock address={a} />
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setEditor({ mode: "edit", address: a })} aria-label={`Edit ${a.label || a.line1}`}>
                    <PencilIcon /> Edit
                  </Button>
                  {!a.isDefault && (
                    <Button variant="ghost" disabled={makingDefault} onClick={() => makeDefault(a)}>
                      <StarIcon /> {settingThis ? "Saving…" : "Make default"}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setConfirmDelete(a)}
                    aria-label={`Delete ${a.label || a.line1}`}
                  >
                    <Trash2Icon /> Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={editor !== null}
        onOpenChange={(open) => !open && setEditor(null)}
        title={editor?.mode === "edit" ? "Edit address" : "Add address"}
      >
        {editor && (
          <AddressForm
            key={editor.mode === "edit" ? editor.address.id : "new"}
            address={editor.mode === "edit" ? editor.address : undefined}
            defaults={{ fullName: profile.name, phone: profile.phone ?? "", isDefault: addresses.length === 0 }}
            onDone={() => setEditor(null)}
            onCancel={() => setEditor(null)}
          />
        )}
      </Modal>

      <Modal
        open={confirmDelete !== null}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title="Delete this address?"
        description="This can't be undone. Past orders keep their own copy of the address."
      >
        {confirmDelete && <AddressBlock address={confirmDelete} className="rounded-xl bg-white/60 p-3 dark:bg-white/5" />}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="lg" onClick={() => setConfirmDelete(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="destructive" size="lg" onClick={onConfirmDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete address"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
