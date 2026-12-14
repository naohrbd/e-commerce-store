import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderDetail, OrderDetailSkeleton } from "@/components/profile/OrderDetail";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = {
  title: "Order details",
  robots: { index: false },
};

/** Passes the (unresolved) params promise to the client, which unwraps it inside Suspense. */
export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <RequireAuth>
        <OrderDetail params={params} />
      </RequireAuth>
    </Suspense>
  );
}
