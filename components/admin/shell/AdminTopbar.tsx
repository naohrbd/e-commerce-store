"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import { Dialog } from "@base-ui/react/dialog";
import { LogOutIcon, MenuIcon, StoreIcon, XIcon } from "lucide-react";
import { useAuth } from "@/redux/features/auth/useAuth";
import { UserAvatar } from "@/components/common/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { titleFor } from "@/components/admin/shell/nav";
import { AdminBrand, AdminSidebarNav, ViewStoreLink } from "@/components/admin/shell/AdminSidebar";

const itemClass =
  "flex min-h-10 cursor-default items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none select-none data-highlighted:bg-zinc-100";

export function AdminTopbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex h-16 items-center gap-3 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      {/* Mobile navigation drawer */}
      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Dialog.Trigger
          aria-label="Open navigation"
          className="-ml-1 inline-flex size-10 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 lg:hidden"
        >
          <MenuIcon className="size-5" />
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0 lg:hidden" />
          <Dialog.Popup className="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col gap-6 bg-zinc-950 p-4 transition-transform data-ending-style:-translate-x-full data-starting-style:-translate-x-full lg:hidden">
            <div className="flex items-center justify-between">
              <AdminBrand />
              <Dialog.Close aria-label="Close navigation" className="-mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white">
                <XIcon className="size-5" />
              </Dialog.Close>
            </div>
            <Dialog.Title className="sr-only">Admin navigation</Dialog.Title>
            <div className="flex-1 overflow-y-auto">
              <AdminSidebarNav onNavigate={() => setMenuOpen(false)} />
            </div>
            <ViewStoreLink />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Breadcrumb only — each page renders its own <h1> via AdminPageHeader. */}
      <nav aria-label="Breadcrumb" className="min-w-0 truncate text-sm">
        <span className="text-zinc-500 max-sm:hidden">Admin</span>
        <span className="mx-2 text-zinc-300 max-sm:hidden" aria-hidden>
          /
        </span>
        <span aria-current="page" className="font-medium text-zinc-900">
          {titleFor(pathname)}
        </span>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="hidden h-9 items-center gap-2 rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 sm:inline-flex"
        >
          <StoreIcon className="size-4" aria-hidden /> View store
        </a>
        <AdminAccountMenu />
      </div>
    </div>
  );
}

function AdminAccountMenu() {
  const { user, role, isResolving, signOut } = useAuth();
  if (isResolving || !user) return <Skeleton className="h-9 w-9 rounded-lg md:w-36" />;

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Account menu"
        className="flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 hover:bg-zinc-100"
      >
        <UserAvatar name={user.name} photoURL={user.photoURL} className="size-8 ring-0" />
        <span className="hidden text-left leading-tight md:grid">
          <span className="max-w-40 truncate text-sm font-medium text-zinc-900">{user.name}</span>
          <span className="text-xs text-zinc-500">{role ? ROLE_LABELS[role] : ""}</span>
        </span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="end" className="z-50">
          <Menu.Popup className="w-60 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg transition-[opacity,scale] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-zinc-500">{user.email}</p>
              {role && (
                <span
                  className={cn(
                    "mt-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    role === "admin" ? "bg-accent text-accent-foreground" : "bg-amber-50 text-amber-700",
                  )}
                >
                  {ROLE_LABELS[role]}
                </span>
              )}
            </div>
            <Menu.Separator className="my-1 h-px bg-zinc-200" />
            <Menu.Item className={itemClass} render={<Link href="/" />}>
              <StoreIcon className="size-4" /> Back to store
            </Menu.Item>
            <Menu.Item className={itemClass} onClick={() => signOut()}>
              <LogOutIcon className="size-4" /> Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function AdminTopbarFallback() {
  return <div className="h-16 border-b border-zinc-200 bg-white" />;
}
