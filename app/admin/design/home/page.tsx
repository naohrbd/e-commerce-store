import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { HomeLayoutAdmin } from "@/components/admin/design/HomeLayoutAdmin";

export const metadata: Metadata = { title: "Home page" };

/** Home page sections (order, visibility, content) — admins only (design:manage). */
export default function AdminHomeDesignPage() {
  return (
    <RequireAuth permission="design:manage">
      <HomeLayoutAdmin />
    </RequireAuth>
  );
}
