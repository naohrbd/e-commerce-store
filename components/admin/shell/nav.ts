import {
  BanknoteIcon,
  ChartNoAxesCombinedIcon,
  LayoutDashboardIcon,
  LayoutTemplateIcon,
  MessageSquareTextIcon,
  type LucideIcon,
  PackageIcon,
  PaletteIcon,
  ReceiptTextIcon,
  ScrollTextIcon,
  StoreIcon,
  TagsIcon,
  TicketPercentIcon,
  UsersIcon,
} from "lucide-react";
import type { Permission } from "@/lib/permissions";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The sidebar only shows items the current role can use (the API enforces it too). */
  permission: Permission;
  /** Exact match only (for the overview at /admin). */
  exact?: boolean;
}

export interface AdminNavGroup {
  label: string | null;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: null,
    items: [{ href: "/admin", label: "Overview", icon: LayoutDashboardIcon, permission: "admin:access", exact: true }],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ReceiptTextIcon, permission: "orders:read" },
      { href: "/admin/finance", label: "Finance", icon: BanknoteIcon, permission: "finance:read", exact: true },
      { href: "/admin/finance/transactions", label: "Transactions", icon: ScrollTextIcon, permission: "finance:read" },
    ],
  },
  {
    label: "Insights",
    items: [{ href: "/admin/analytics", label: "Analytics", icon: ChartNoAxesCombinedIcon, permission: "analytics:read" }],
  },
  {
    label: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: PackageIcon, permission: "catalog:manage" },
      { href: "/admin/attributes", label: "Attributes", icon: TagsIcon, permission: "catalog:manage" },
      { href: "/admin/reviews", label: "Reviews", icon: MessageSquareTextIcon, permission: "reviews:moderate" },
    ],
  },
  {
    label: "Marketing",
    items: [{ href: "/admin/promotions", label: "Promotions", icon: TicketPercentIcon, permission: "promotions:manage" }],
  },
  {
    label: "Design",
    items: [
      { href: "/admin/design/themes", label: "Themes", icon: PaletteIcon, permission: "design:manage" },
      { href: "/admin/design/home", label: "Home page", icon: LayoutTemplateIcon, permission: "design:manage" },
    ],
  },
  {
    label: "People",
    items: [{ href: "/admin/users", label: "Users", icon: UsersIcon, permission: "users:read" }],
  },
  {
    label: "Settings",
    items: [{ href: "/admin/settings/store", label: "Store profile", icon: StoreIcon, permission: "settings:manage" }],
  },
];

export function isActive(item: AdminNavItem, pathname: string) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Title for the top bar: the deepest nav item matching the path. */
export function titleFor(pathname: string): string {
  const all = ADMIN_NAV.flatMap((g) => g.items);
  const match = all
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (pathname.startsWith("/admin/products/new")) return "New product";
  if (/^\/admin\/products\/[^/]+$/.test(pathname)) return "Edit product";
  return match?.label ?? "Admin";
}
