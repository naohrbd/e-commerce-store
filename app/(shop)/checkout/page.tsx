import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { Spinner } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

export default function CheckoutPage() {
  return (
    <div className="grid gap-6 pb-12">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>
      <Suspense fallback={<Spinner className="mx-auto size-6" />}>
        <RequireAuth>
          <CheckoutView />
        </RequireAuth>
      </Suspense>
    </div>
  );
}
