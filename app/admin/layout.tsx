import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/shell/AdminShell";

export const metadata: Metadata = {
  title: { template: "%s · Admin", default: "Admin" },
  robots: { index: false, follow: false },
};

/**
 * Admin panel shell (no storefront header/footer). The layout always renders
 * its page segment; each page applies <RequireAuth permission="…"> to its own
 * content. That guard only hides UI — every /api/admin route enforces the same
 * permission against the role stored in the database (lib/permissions.ts).
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
