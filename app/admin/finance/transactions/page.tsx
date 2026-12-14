import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminLoading } from "@/components/admin/AdminStates";
import { TransactionsLedger } from "@/components/admin/finance/TransactionsLedger";

export const metadata: Metadata = { title: "Transactions" };

export default function AdminTransactionsPage() {
  return (
    <Suspense fallback={<AdminLoading label="Loading transactions" />}>
      <RequireAuth permission="finance:read">
        <TransactionsLedger />
      </RequireAuth>
    </Suspense>
  );
}
