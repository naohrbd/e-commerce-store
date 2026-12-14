import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminLoading } from "@/components/admin/AdminStates";
import { FinanceDashboard } from "@/components/admin/finance/FinanceDashboard";

export const metadata: Metadata = { title: "Finance" };

export default function AdminFinancePage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading finance" />}>
      <RequireAuth permission="finance:read">
        <FinanceDashboard />
      </RequireAuth>
    </Suspense>
  );
}
