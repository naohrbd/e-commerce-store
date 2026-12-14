"use client";

import { useEffect } from "react";
import { CheckCircle2Icon, InfoIcon, XCircleIcon, XIcon } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { selectToasts, toastDismissed, type Toast } from "@/redux/features/ui/uiSlice";
import { cn } from "@/lib/utils";

const ICONS = { success: CheckCircle2Icon, error: XCircleIcon, info: InfoIcon };

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const id = setTimeout(() => dispatch(toastDismissed(toast.id)), toast.kind === "error" ? 6000 : 3500);
    return () => clearTimeout(id);
  }, [dispatch, toast.id, toast.kind]);
  const Icon = ICONS[toast.kind];
  return (
    <li
      role={toast.kind === "error" ? "alert" : "status"}
      className="glass-strong pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl p-3 shadow-lg animate-in fade-in slide-in-from-bottom-2"
    >
      <Icon
        className={cn(
          "mt-0.5 size-5 shrink-0",
          toast.kind === "success" && "text-success",
          toast.kind === "error" && "text-destructive",
          toast.kind === "info" && "text-primary",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{toast.title}</p>
        {toast.description && <p className="truncate text-xs text-muted-foreground">{toast.description}</p>}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => dispatch(toastDismissed(toast.id))}
        className="rounded p-0.5 text-muted-foreground hover:text-foreground"
      >
        <XIcon className="size-4" />
      </button>
    </li>
  );
}

export function Toaster() {
  const toasts = useAppSelector(selectToasts);
  return (
    <ol aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </ol>
  );
}
