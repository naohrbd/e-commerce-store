import { ROLES, type Role } from "@/lib/permissions";
import type { AdminUserFilters } from "@/redux/api/adminApi";

export type UserStatusFilter = NonNullable<AdminUserFilters["status"]>;

export const ROLE_TABS: { value: Role | undefined; label: string; countKey: Role | "all" }[] = [
  { value: undefined, label: "All", countKey: "all" },
  { value: "customer", label: "Customers", countKey: "customer" },
  { value: "moderator", label: "Moderators", countKey: "moderator" },
  { value: "admin", label: "Admins", countKey: "admin" },
];

export const STATUS_OPTIONS: { value: UserStatusFilter | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "active", label: "Active" },
  { value: "disabled", label: "Disabled" },
];

/** URL → API filters; anything unrecognised is ignored. */
export function readUserFilters(params: URLSearchParams): AdminUserFilters {
  const role = params.get("role");
  const status = params.get("status");
  return {
    role: (ROLES as readonly string[]).includes(role ?? "") ? (role as Role) : undefined,
    status: status === "active" || status === "disabled" ? status : undefined,
    q: params.get("q")?.trim().slice(0, 80) || undefined,
  };
}
