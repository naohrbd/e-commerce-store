import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileNav, ProfileNavLinks } from "@/components/profile/ProfileNav";

export const metadata: Metadata = {
  title: { default: "Your account", template: "%s · Your account · Storefront" },
  robots: { index: false },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-6 pb-12">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your account</h1>
      {/* usePathname suspends on dynamic segments like /orders/[id]. */}
      <Suspense fallback={<ProfileNavLinks />}>
        <ProfileNav />
      </Suspense>
      {/* Always render the page segment; each page applies <RequireAuth> to its content. */}
      {children}
    </div>
  );
}
