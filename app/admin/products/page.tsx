import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductsAdmin } from "@/components/admin/ProductsAdmin";
import { AdminLoading } from "@/components/admin/AdminStates";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "Products" };

/** Filters and pagination live in the URL (useSearchParams), so the client tree needs a Suspense boundary. */
export default function AdminProductsPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading products" />}>
      <RequireAuth permission="catalog:manage">
        <ProductsAdmin />
      </RequireAuth>
    </Suspense>
  );
}
