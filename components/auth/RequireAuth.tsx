"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlertIcon } from "lucide-react";
import { useAuth } from "@/redux/features/auth/useAuth";
import { Spinner } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import type { Permission } from "@/lib/permissions";

/**
 * Client-side guard for private pages (the proxy already redirected guests
 * without a session cookie). Waits for the silent refresh, then either renders
 * or redirects. This only protects the UI — the APIs enforce the same
 * permission map (lib/permissions.ts) against the role in the database.
 *
 *   <RequireAuth>                          any signed-in user
 *   <RequireAuth permission="users:read">  staff with that permission
 */
export function RequireAuth({ children, permission }: { children: ReactNode; permission?: Permission }) {
  const { status, can } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status !== "authenticated") {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Spinner className="size-6" label="Checking your session" />
      </div>
    );
  }
  if (permission && !can(permission)) {
    const staffArea = permission !== "admin:access" && can("admin:access");
    return (
      <div className="mx-auto grid max-w-md justify-items-center gap-3 py-24 text-center">
        <ShieldAlertIcon className="size-8 text-muted-foreground" aria-hidden />
        <h1 className="text-xl font-semibold">No access</h1>
        <p className="text-sm text-muted-foreground">
          {staffArea
            ? "Your role doesn't include this section. Ask an admin if you need it."
            : "Your account doesn't have access to this area."}
        </p>
        <Link href={staffArea ? "/admin" : "/"} className={buttonVariants({ variant: "outline", size: "lg" })}>
          {staffArea ? "Back to overview" : "Back to the shop"}
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
