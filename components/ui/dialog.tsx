"use client";

import { Dialog as D } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Accessible modal & side-sheet built on Base UI Dialog
 * (focus trap, Escape to close, scroll lock, aria wiring).
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Backdrop className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <D.Popup
          className={cn(
            "glass-strong fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl p-4 transition-[scale,opacity] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 sm:p-6",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="grid gap-1">
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {description && <D.Description className="text-sm text-muted-foreground">{description}</D.Description>}
            </div>
            <D.Close aria-label="Close" className="-m-1.5 shrink-0 rounded-md p-2.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <XIcon className="size-5" />
            </D.Close>
          </div>
          {children}
        </D.Popup>
      </D.Portal>
    </D.Root>
  );
}

export function Sheet({
  open,
  onOpenChange,
  title,
  side = "right",
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  side?: "right" | "left";
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <D.Popup
          className={cn(
            "glass-strong fixed top-0 z-50 flex h-dvh w-[min(26rem,100vw)] flex-col transition-transform duration-200 ease-out",
            side === "right"
              ? "right-0 rounded-l-2xl data-ending-style:translate-x-full data-starting-style:translate-x-full"
              : "left-0 rounded-r-2xl data-ending-style:-translate-x-full data-starting-style:-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-white/50 px-5 py-4">
            <D.Title className="text-lg font-semibold">{title}</D.Title>
            <D.Close aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
              <XIcon className="size-5" />
            </D.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="border-t border-white/50 px-5 py-4">{footer}</div>}
        </D.Popup>
      </D.Portal>
    </D.Root>
  );
}
