"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPinIcon, PackageIcon, UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/profile", label: "Profile", icon: UserIcon, exact: true },
  { href: "/profile/orders", label: "Orders", icon: PackageIcon, exact: false },
  { href: "/profile/addresses", label: "Addresses", icon: MapPinIcon, exact: false },
] as const;

export function ProfileNav() {
  const pathname = usePathname();
  return <ProfileNavLinks pathname={pathname} />;
}

/** Also used (without a pathname) as the Suspense fallback so the layout doesn't shift. */
export function ProfileNavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Account" className="glass flex gap-1 overflow-x-auto rounded-2xl p-1.5">
      {LINKS.map(({ href, label, icon: Icon, exact }) => {
        const active = pathname ? (exact ? pathname === href : pathname.startsWith(href)) : false;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-white/70 hover:text-foreground",
              active && "bg-white text-primary shadow-sm hover:bg-white hover:text-primary dark:bg-white/10",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
