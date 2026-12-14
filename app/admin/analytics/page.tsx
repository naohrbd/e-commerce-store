import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminLoading } from "@/components/admin/AdminStates";
import { AnalyticsDashboard } from "@/components/admin/analytics/AnalyticsDashboard";

export const metadata: Metadata = { title: "Analytics" };

/** Visitor locations & traffic — admins only (analytics:read). */
export default function AdminAnalyticsPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading analytics" />}>
      <RequireAuth permission="analytics:read">
        <AnalyticsDashboard />
      </RequireAuth>
    </Suspense>
  );
}
