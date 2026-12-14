"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One block of product information: a plain section on desktop, a collapsible
 * row on phones and tablets so the page stays short. The content is always in
 * the HTML (only hidden with CSS), so search engines see it at every size.
 */
export function ProductInfoSection({
  title,
  defaultOpen = false,
  className,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section aria-labelledby={`${id}-title`} className={cn("lg:surface lg:rounded-2xl lg:p-6", className)}>
      <h2 id={`${id}-title`} className="text-base font-semibold tracking-tight lg:mb-3 lg:text-lg">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
        >
          {title}
          <ChevronDownIcon className={cn("size-5 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} aria-hidden />
        </button>
        <span className="max-lg:hidden">{title}</span>
      </h2>
      <div id={`${id}-body`} className={cn("max-lg:pb-5", !open && "max-lg:hidden")}>
        {children}
      </div>
    </section>
  );
}
