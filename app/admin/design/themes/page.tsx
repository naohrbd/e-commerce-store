import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { ThemesAdmin } from "@/components/admin/design/ThemesAdmin";

export const metadata: Metadata = { title: "Themes" };

/** Site-wide colour themes — admins only (design:manage). */
export default function AdminThemesPage() {
  return (
    <RequireAuth permission="design:manage">
      <ThemesAdmin />
    </RequireAuth>
  );
}
