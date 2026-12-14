import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginCard } from "@/components/account/LoginCard";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-10">
      {/* LoginCard reads ?next= via useSearchParams, which needs a Suspense boundary. */}
      <Suspense fallback={<Skeleton className="h-[26rem] w-full max-w-md rounded-2xl" />}>
        <LoginCard />
      </Suspense>
    </div>
  );
}
