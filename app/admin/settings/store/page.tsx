import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { StoreProfileAdmin } from "@/components/admin/settings/StoreProfileAdmin";

export const metadata: Metadata = { title: "Store profile" };

/** Store name, logo, contact and invoice details — admins only (settings:manage). */
export default function AdminStoreProfilePage() {
  return (
    <RequireAuth permission="settings:manage">
      <StoreProfileAdmin />
    </RequireAuth>
  );
}
