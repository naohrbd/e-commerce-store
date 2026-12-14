/**
 * Role-based access control — the single source of truth for who can do what.
 * Shared by the server (enforcement, in requirePermission) and the client
 * (hiding navigation and controls). Hiding UI is never the protection: every
 * admin API checks the permission against the role stored in the database.
 */
export const ROLES = ["customer", "moderator", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "admin:access", //         can open the admin panel at all
  "catalog:manage", //       products, variants, images, attributes
  "orders:read", //          order list & details (incl. shipping contact for fulfilment)
  "orders:fulfil", //        change fulfilment status (confirmed → shipped → delivered / cancelled)
  "reviews:moderate", //     reply to customer reviews, hide/unhide them
  "orders:payments", //      change payment status, mark COD collected, issue refunds
  "promotions:manage", //    promo codes & discounts
  "finance:read", //         revenue dashboards, ledger, exports
  "analytics:read", //       visitor analytics (locations, traffic)
  "design:manage", //        site theme & home page sections
  "settings:manage", //      store profile (name, logo, contact & invoice details)
  "users:read", //           customer & staff list (personal data)
  "users:manage", //         change roles, disable accounts
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MODERATOR: Permission[] = ["admin:access", "catalog:manage", "orders:read", "orders:fulfil", "reviews:moderate"];

const GRANTS: Record<Role, ReadonlySet<Permission>> = {
  customer: new Set(),
  // Day-to-day operations only: no personal-data lists, money or pricing levers.
  moderator: new Set(MODERATOR),
  admin: new Set(PERMISSIONS),
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return role ? GRANTS[role].has(permission) : false;
}

export function isStaff(role: Role | null | undefined): boolean {
  return can(role, "admin:access");
}

export const ROLE_LABELS: Record<Role, string> = {
  customer: "Customer",
  moderator: "Moderator",
  admin: "Admin",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  customer: "Shops on the storefront. No admin panel access.",
  moderator: "Manages products, attributes, order fulfilment and customer reviews. Can't see users, finances, promotions or payments.",
  admin: "Full access, including users, roles, finances, refunds and the store design.",
};

export function parseRole(value: unknown): Role {
  return (ROLES as readonly unknown[]).includes(value) ? (value as Role) : "customer";
}
