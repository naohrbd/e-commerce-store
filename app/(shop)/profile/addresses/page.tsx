import type { Metadata } from "next";
import { AddressesView } from "@/components/profile/AddressesView";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = {
  title: "Addresses",
  robots: { index: false },
};

export default function AddressesPage() {
  return (
    <RequireAuth>
      <AddressesView />
    </RequireAuth>
  );
}
