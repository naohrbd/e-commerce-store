"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLinkIcon, StoreIcon } from "lucide-react";
import { useAuth } from "@/redux/features/auth/useAuth";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, isActive } from "@/components/admin/shell/nav";
import { useStoreInfo } from "@/components/common/StoreInfo";

/** Sidebar navigation, filtered to what the current role may use. */
export function AdminSidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can, isResolving } = useAuth();

  if (isResolving) return <AdminSidebarNavSkeleton />;

  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.permission)) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <nav aria-label="Admin" className="grid gap-6">
      {groups.map((group) => (
        <div key={group.label ?? "main"} className="grid gap-1">
          {group.label && (
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">{group.label}</p>
          )}
          {group.items.map((item) => {
            const active = isActive(item, pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none",
                  active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon className={cn("size-4 shrink-0", active ? "text-[var(--primary-on-dark)]" : "text-zinc-500")} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AdminSidebarNavSkeleton() {
  return (
    <div className="grid gap-2" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-white/5" />
      ))}
    </div>
  );
}

export function AdminBrand() {
  const store = useStoreInfo();
  return (
    <Link href="/admin" className="flex items-center gap-2.5 px-3 text-white">
      {store.iconUrl ? (
        <Image src={store.iconUrl} alt="" width={32} height={32} className="size-8 rounded-lg object-cover" />
      ) : (
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-[var(--primary-on-dark)] text-sm font-bold text-zinc-950">
          {store.name.trim()[0]?.toUpperCase() ?? "S"}
        </span>
      )}
      <span className="grid min-w-0 leading-tight">
        <span className="truncate text-sm font-semibold">{store.name}</span>
        <span className="text-[11px] text-zinc-500">Admin panel</span>
      </span>
    </Link>
  );
}

export function ViewStoreLink() {
  return (
    <a
      href="/"
      target="_blank"
      rel="noreferrer"
      className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 hover:bg-white/5 hover:text-white"
    >
      <StoreIcon className="size-4" aria-hidden /> View store
      <ExternalLinkIcon className="ml-auto size-3.5" aria-hidden />
    </a>
  );
}
