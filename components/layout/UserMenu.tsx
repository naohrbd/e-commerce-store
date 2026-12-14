"use client";

import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { CircleUserRoundIcon, LayoutDashboardIcon, LogOutIcon, MapPinIcon, PackageIcon, UserIcon } from "lucide-react";
import { useAuth } from "@/redux/features/auth/useAuth";
import { UserAvatar } from "@/components/common/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";

const itemClass =
  "flex cursor-default items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none select-none data-highlighted:bg-primary/10 data-highlighted:text-primary";

export function UserMenu() {
  const { user, isResolving, isStaff, signOut } = useAuth();

  if (isResolving) return <Skeleton className="size-9 rounded-full" />;
  if (!user) {
    return (
      // Icon-only, matching the cart button beside it; the label is for screen readers and the tooltip.
      <Link
        href="/login"
        aria-label="Sign in"
        title="Sign in"
        className="inline-flex size-10 items-center justify-center rounded-full transition-colors hover:bg-white/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <CircleUserRoundIcon className="size-5" aria-hidden />
      </Link>
    );
  }

  return (
    <Menu.Root>
      <Menu.Trigger aria-label="Account menu" className="rounded-full">
        <UserAvatar name={user.name} photoURL={user.photoURL} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="end" className="z-50">
          <Menu.Popup className="glass-strong w-60 rounded-xl p-1.5 transition-[opacity,scale] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.Item className={itemClass} render={<Link href="/profile" />}>
              <UserIcon className="size-4" /> Profile
            </Menu.Item>
            <Menu.Item className={itemClass} render={<Link href="/profile/orders" />}>
              <PackageIcon className="size-4" /> Orders
            </Menu.Item>
            <Menu.Item className={itemClass} render={<Link href="/profile/addresses" />}>
              <MapPinIcon className="size-4" /> Addresses
            </Menu.Item>
            {isStaff && (
              <Menu.Item className={itemClass} render={<Link href="/admin" />}>
                <LayoutDashboardIcon className="size-4" /> Admin panel
              </Menu.Item>
            )}
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.Item className={itemClass} onClick={() => signOut()}>
              <LogOutIcon className="size-4" /> Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
