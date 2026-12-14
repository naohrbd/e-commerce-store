"use client";

import { ShieldAlertIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { Modal } from "@/components/ui/dialog";
import { apiErrorMessage } from "@/redux/api/baseApi";

function isForbidden(error: unknown) {
  return Boolean(error && typeof error === "object" && "status" in error && (error as { status: unknown }).status === 403);
}

/**
 * Error panel for admin queries. A 403 means the server no longer considers
 * this user an admin (role is re-read from the DB), even if the UI thought so.
 */
export function AdminError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (isForbidden(error)) {
    return (
      <div role="alert" className="surface grid justify-items-center gap-2 rounded-2xl p-10 text-center">
        <ShieldAlertIcon className="size-8 text-destructive" aria-hidden />
        <h2 className="font-semibold">Access denied</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Your account no longer has admin access. Sign out and back in, or ask an owner to restore your role.
        </p>
      </div>
    );
  }
  return (
    <div role="alert" className="surface grid justify-items-center gap-3 rounded-2xl p-10 text-center">
      <TriangleAlertIcon className="size-8 text-destructive" aria-hidden />
      <p className="text-sm text-muted-foreground">{apiErrorMessage(error, "Couldn't load this data.")}</p>
      {onRetry && (
        <Button variant="outline" size="lg" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function AdminLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center text-muted-foreground">
      <Spinner className="size-6" label={label} />
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="surface grid justify-items-center gap-2 rounded-2xl p-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function LoadMore({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}) {
  if (!hasNextPage) return null;
  return (
    <div className="flex justify-center pt-2">
      <Button variant="outline" size="lg" className="min-w-36" onClick={onLoadMore} disabled={isFetchingNextPage}>
        {isFetchingNextPage ? <Spinner label="Loading more" /> : "Load more"}
      </Button>
    </div>
  );
}

/** Generic confirm dialog for destructive or irreversible actions. */
export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  pending = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description={description}>
      {children}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="lg" onClick={() => onOpenChange(false)} disabled={pending}>
          Cancel
        </Button>
        <Button variant={destructive ? "destructive" : "default"} size="lg" onClick={onConfirm} disabled={pending}>
          {pending ? <Spinner label="Working" /> : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
