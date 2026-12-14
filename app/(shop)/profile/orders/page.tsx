import type { Metadata } from "next";
import { OrdersList } from "@/components/profile/OrdersList";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = {
  title: "Orders",
  robots: { index: false },
};

export default function OrdersPage() {
  return (
    <RequireAuth>
      <div className="grid gap-4">
        <h2 className="text-xl font-semibold">Order history</h2>
        <OrdersList />
      </div>
    </RequireAuth>
  );
}
