import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { OrderSuccess } from "@/components/checkout/OrderSuccess";
import { Spinner } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

export default function CheckoutSuccessPage() {
  return (
    // OrderSuccess reads ?order= via useSearchParams → needs a Suspense boundary.
    <Suspense fallback={<Spinner className="mx-auto mt-16 block size-6" />}>
      <RequireAuth>
        <OrderSuccess />
      </RequireAuth>
    </Suspense>
  );
}
