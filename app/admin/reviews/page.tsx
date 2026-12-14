import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminLoading } from "@/components/admin/AdminStates";
import { ReviewsAdmin } from "@/components/admin/reviews/ReviewsAdmin";

export const metadata: Metadata = { title: "Reviews" };

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading reviews" />}>
      <RequireAuth permission="reviews:moderate">
        <ReviewsAdmin />
      </RequireAuth>
    </Suspense>
  );
}
