"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDownIcon, SearchIcon, ShieldIcon, UserCogIcon, UserCheckIcon, UserXIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/common/UserAvatar";
import { AdminError, EmptyState, LoadMore } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import { ChangeRoleDialog, ToggleDisabledDialog } from "@/components/admin/users/UserDialogs";
import { ROLE_TABS, STATUS_OPTIONS, readUserFilters } from "@/components/admin/users/user-filters";
import { useListUsersInfiniteQuery } from "@/redux/api/adminApi";
import { useAuth } from "@/redux/features/auth/useAuth";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from "@/lib/permissions";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/types";

const ROLE_VARIANT = { customer: "outline", moderator: "secondary", admin: "default" } as const satisfies Record<Role, string>;

const segment =
  "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const segmentOn = "bg-zinc-900 text-white";
const segmentOff = "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900";

type Dialog = { kind: "role" | "status"; user: AdminUser } | null;

/** Admin → Users: customers and staff, with role and account-status management. */
export function UsersAdmin() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user: me, can } = useAuth();
  const canManage = can("users:manage");
  const filters = readUserFilters(new URLSearchParams(searchParams.toString()));

  const [search, setSearch] = useState(filters.q ?? "");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);
  const [dialog, setDialog] = useState<Dialog>(null);

  function setParams(updates: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Push the debounced search box into the URL (external system sync, not derived state).
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (debouncedSearch === current) return;
    const next = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) next.set("q", debouncedSearch);
    else next.delete("q");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, searchParams, router, pathname]);

  const query = useListUsersInfiniteQuery(filters);
  const users = query.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = query.data?.pages[0]?.counts;
  const hasFilters = Boolean(filters.role || filters.status || filters.q);
  const tabTotal = counts ? counts[filters.role ?? "all"] : undefined;

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = ROLE_TABS.findIndex((t) => t.value === filters.role);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const t = ROLE_TABS[(i + step + ROLE_TABS.length) % ROLE_TABS.length]!;
    setParams({ role: t.value });
    document.getElementById(`users-tab-${t.countKey}`)?.focus();
  };

  return (
    <div className="grid gap-5">
      <AdminPageHeader
        title="Users"
        description="Everyone with an account. Roles decide what each person can do in the admin panel."
      />

      {/* Reference info: open on larger screens, folded on phones so the list comes first. */}
      <div className="max-sm:hidden">
        <RoleCards />
      </div>
      <details className="group rounded-xl border border-zinc-200 bg-white shadow-xs sm:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-medium text-zinc-700 [&::-webkit-details-marker]:hidden">
          What can each role do?
          <ChevronDownIcon className="size-4 text-zinc-400 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-zinc-100 p-3">
          <RoleCards />
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Filter by role"
          className="flex max-w-full flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-xs"
          onKeyDown={onTabKey}
        >
          {ROLE_TABS.map((t) => {
            const selected = filters.role === t.value;
            return (
              <button
                key={t.countKey}
                id={`users-tab-${t.countKey}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="users-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setParams({ role: t.value })}
                className={cn(segment, selected ? segmentOn : segmentOff)}
              >
                {t.label}
                {counts && <span className="tabular-nums opacity-70">{counts[t.countKey]}</span>}
              </button>
            );
          })}
        </div>

        <div role="group" aria-label="Filter by account status" className="flex gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-xs">
          {STATUS_OPTIONS.map((o) => {
            const on = filters.status === o.value;
            return (
              <button
                key={o.label}
                type="button"
                aria-pressed={on}
                onClick={() => setParams({ status: o.value })}
                className={cn(segment, on ? segmentOn : segmentOff)}
              >
                {o.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
          <Input
            type="search"
            aria-label="Search users"
            placeholder="Search name, email or phone"
            className="bg-white pl-9"
            value={search}
            maxLength={80}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2">
          {query.isFetching && !query.isFetchingNextPage && !query.isLoading && (
            <Spinner label="Updating results" className="text-zinc-400" />
          )}
          {hasFilters && (
            <Button
              variant="ghost"
              size="lg"
              onClick={() => {
                setSearch("");
                router.replace(pathname, { scroll: false });
              }}
            >
              <XIcon aria-hidden /> Clear
            </Button>
          )}
        </div>
      </div>

      <section id="users-panel" role="tabpanel" aria-labelledby={`users-tab-${filters.role ?? "all"}`} className="grid gap-3">
        <p className="sr-only" aria-live="polite">
          {query.isSuccess && tabTotal !== undefined && `${users.length} of ${tabTotal} users shown`}
        </p>
        {query.isLoading ? (
          <UsersSkeleton />
        ) : query.isError ? (
          <AdminError error={query.error} onRetry={query.refetch} />
        ) : users.length === 0 ? (
          <EmptyState title="No users found">{hasFilters ? "Try a different search or filter." : "People appear here once they sign in."}</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs">
            <table className="stack-table w-full text-sm xl:min-w-[56rem] 2xl:min-w-[64rem]">
              <thead className="border-b border-zinc-200 bg-zinc-50/60 text-left text-xs tracking-wide text-zinc-500 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">User</th>
                  <th scope="col" className="px-4 py-3 font-medium">Role</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Orders</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Total spent</th>
                  <th scope="col" className="hidden px-4 py-3 font-medium 2xl:table-cell">Joined</th>
                  <th scope="col" className="hidden px-4 py-3 font-medium 2xl:table-cell">Last sign-in</th>
                  {canManage && (
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    isMe={u.id === me?.id}
                    canManage={canManage}
                    onChangeRole={() => setDialog({ kind: "role", user: u })}
                    onToggleDisabled={() => setDialog({ kind: "status", user: u })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <LoadMore
          hasNextPage={Boolean(query.hasNextPage)}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={() => void query.fetchNextPage()}
        />
      </section>

      {canManage && dialog?.kind === "role" && <ChangeRoleDialog user={dialog.user} onClose={() => setDialog(null)} />}
      {canManage && dialog?.kind === "status" && <ToggleDisabledDialog user={dialog.user} onClose={() => setDialog(null)} />}
    </div>
  );
}

function RoleCards() {
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {(["customer", "moderator", "admin"] as const).map((r) => (
        <div key={r} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs">
          <dt className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <Badge variant={ROLE_VARIANT[r]}>{ROLE_LABELS[r]}</Badge>
          </dt>
          <dd className="mt-2 text-xs text-zinc-500">{ROLE_DESCRIPTIONS[r]}</dd>
        </div>
      ))}
    </dl>
  );
}

function UserRow({
  user: u,
  isMe,
  canManage,
  onChangeRole,
  onToggleDisabled,
}: {
  user: AdminUser;
  isMe: boolean;
  canManage: boolean;
  onChangeRole: () => void;
  onToggleDisabled: () => void;
}) {
  const lockedReason = isMe
    ? "You can't change your own role or status."
    : u.isOwner
      ? "Owner accounts are set in ADMIN_EMAILS and can only be changed in the server config."
      : undefined;

  return (
    <tr className={cn("hover:bg-zinc-50", u.disabled && "text-zinc-500")}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3 xl:max-w-72">
          <UserAvatar name={u.name} photoURL={u.photoURL} className={cn("size-8 text-xs", u.disabled && "opacity-60")} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 font-medium text-zinc-900">
              <span className="truncate">{u.name}</span>
              {isMe && <Badge variant="secondary">You</Badge>}
              {u.isOwner && (
                <Badge variant="outline" title="Set in ADMIN_EMAILS">
                  <ShieldIcon className="size-3" aria-hidden /> Owner
                  <span className="sr-only"> (set in ADMIN_EMAILS)</span>
                </Badge>
              )}
            </p>
            <p className="truncate text-xs text-zinc-500">{u.email}</p>
            {u.phone && <p className="text-xs text-zinc-500">{u.phone}</p>}
          </div>
        </div>
      </td>
      <td data-label="Role" className="px-4 py-3">
        <Badge variant={ROLE_VARIANT[u.role]}>{ROLE_LABELS[u.role]}</Badge>
      </td>
      <td data-label="Status" className="px-4 py-3">
        <Badge variant={u.disabled ? "destructive" : "success"}>{u.disabled ? "Disabled" : "Active"}</Badge>
      </td>
      <td data-label="Orders" className="px-4 py-3 text-right tabular-nums">{u.orderCount}</td>
      <td data-label="Total spent" className="px-4 py-3 text-right font-medium tabular-nums">{formatMoney(u.totalSpent)}</td>
      <td data-label="Joined" className="hidden px-4 py-3 whitespace-nowrap text-zinc-500 2xl:table-cell">{formatDate(u.createdAt)}</td>
      <td data-label="Last sign-in" className="hidden px-4 py-3 whitespace-nowrap text-zinc-500 2xl:table-cell">{u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"}</td>
      {canManage && (
        <td className="px-4 py-3">
          <div className="flex justify-end gap-1.5 max-xl:pt-1.5 max-xl:[&>*]:flex-1" title={lockedReason}>
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(lockedReason)}
              onClick={onChangeRole}
              aria-label={`Change role for ${u.name}`}
            >
              <UserCogIcon aria-hidden /> Role
            </Button>
            <Button
              variant={u.disabled ? "outline" : "destructive"}
              size="sm"
              disabled={Boolean(lockedReason)}
              onClick={onToggleDisabled}
              aria-label={`${u.disabled ? "Enable" : "Disable"} ${u.name}`}
            >
              {u.disabled ? <UserCheckIcon aria-hidden /> : <UserXIcon aria-hidden />}
              {u.disabled ? "Enable" : "Disable"}
            </Button>
          </div>
          {lockedReason && <span className="sr-only">{lockedReason}</span>}
        </td>
      )}
    </tr>
  );
}

function UsersSkeleton() {
  return (
    <div role="status" aria-label="Loading users" className="grid gap-0 divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white shadow-xs">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-8 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="hidden h-5 w-20 sm:block" />
          <Skeleton className="hidden h-5 w-16 sm:block" />
          <Skeleton className="hidden h-4 w-24 md:block" />
        </div>
      ))}
    </div>
  );
}
