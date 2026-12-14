import { Suspense } from "react";
import type { Metadata } from "next";
import { OrdersAdmin } from "@/components/admin/OrdersAdmin";
import { AdminLoading } from "@/components/admin/AdminStates";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "Orders" };

/** Filters live in the URL (useSearchParams), so the client tree needs a Suspense boundary. */
export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading orders" />}>
      <RequireAuth permission="orders:read">
        <OrdersAdmin />
      </RequireAuth>
    </Suspense>
  );
}
