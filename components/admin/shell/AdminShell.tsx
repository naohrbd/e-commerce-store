import { Suspense, type ReactNode } from "react";
import { AdminBrand, AdminSidebarNav, AdminSidebarNavSkeleton, ViewStoreLink } from "@/components/admin/shell/AdminSidebar";
import { AdminTopbar, AdminTopbarFallback } from "@/components/admin/shell/AdminTopbar";

/**
 * Conventional admin layout: fixed dark sidebar, sticky top bar, neutral
 * workspace. Independent of the storefront chrome.
 *
 * Pathname-dependent pieces (active nav item, page title) sit in their own
 * Suspense boundaries; `children` stays outside them so every page segment
 * is always rendered (required for Next's instant-navigation validation).
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="admin-theme min-h-dvh w-full bg-zinc-50 text-zinc-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 bg-zinc-950 p-4 lg:flex">
        <div className="pt-2">
          <AdminBrand />
        </div>
        <div className="flex-1 overflow-y-auto">
          <Suspense fallback={<AdminSidebarNavSkeleton />}>
            <AdminSidebarNav />
          </Suspense>
        </div>
        <ViewStoreLink />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col lg:pl-64">
        <header className="sticky top-0 z-20">
          <Suspense fallback={<AdminTopbarFallback />}>
            <AdminTopbar />
          </Suspense>
        </header>
        <main id="main" className="w-full max-w-[1600px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
