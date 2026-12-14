import type { Metadata } from "next";
import { NewProduct } from "@/components/admin/ProductEditor";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "New product" };

export default function AdminNewProductPage() {
  return (
    <RequireAuth permission="catalog:manage">
      <NewProduct />
    </RequireAuth>
  );
}
