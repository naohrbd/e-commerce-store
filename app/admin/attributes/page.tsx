import type { Metadata } from "next";
import { AttributesAdmin } from "@/components/admin/AttributesAdmin";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "Attributes" };

export default function AdminAttributesPage() {
  return (
    <RequireAuth permission="catalog:manage">
      <AttributesAdmin />
    </RequireAuth>
  );
}
