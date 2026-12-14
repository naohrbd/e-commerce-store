import { Suspense } from "react";
import type { Metadata } from "next";
import { EditProduct } from "@/components/admin/ProductEditor";
import { AdminLoading } from "@/components/admin/AdminStates";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "Edit product" };

/** The id is read client-side with useParams(), which suspends for unknown params. */
export default function AdminEditProductPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading product" />}>
      <RequireAuth permission="catalog:manage">
        <EditProduct />
      </RequireAuth>
    </Suspense>
  );
}
