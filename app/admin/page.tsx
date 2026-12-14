import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminOverview } from "@/components/admin/overview/AdminOverview";

// Same segment as the admin layout, whose title template only applies to child pages.
export const metadata: Metadata = { title: { absolute: "Overview · Admin" } };

export default function AdminOverviewPage() {
  return (
    <RequireAuth permission="admin:access">
      <AdminOverview />
    </RequireAuth>
  );
}
