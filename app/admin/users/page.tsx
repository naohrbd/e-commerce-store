import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminLoading } from "@/components/admin/AdminStates";
import { UsersAdmin } from "@/components/admin/users/UsersAdmin";

export const metadata: Metadata = { title: "Users" };

/** Admins only — the list contains personal data (users:read). */
export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading users" />}>
      <RequireAuth permission="users:read">
        <UsersAdmin />
      </RequireAuth>
    </Suspense>
  );
}
