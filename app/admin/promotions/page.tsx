import type { Metadata } from "next";
import { PromotionsAdmin } from "@/components/admin/PromotionsAdmin";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "Promotions" };

export default function AdminPromotionsPage() {
  return (
    <RequireAuth permission="promotions:manage">
      <PromotionsAdmin />
    </RequireAuth>
  );
}
