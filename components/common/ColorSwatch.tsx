"use client";

import { cn } from "@/lib/utils";

/** Light colours need a visible border (and a dark check mark) on white backgrounds. */
export function isLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return false;
  const [r, g, b] = [m[1]!, m[2]!, m[3]!].map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.85;
}

const SIZES = { xs: "size-3.5 rounded-[3px]", sm: "size-5 rounded", md: "size-7 rounded-md", lg: "size-9 rounded-md" } as const;

/**
 * Square colour chip used everywhere a colour is shown (storefront filters,
 * product options, admin product manager, orders…). Falls back to a hatched
 * chip when no hex is known. Purely visual unless wrapped in a button/label —
 * give the wrapper the accessible name (the colour name).
 */
export function ColorSwatch({
  hex,
  name,
  size = "sm",
  selected = false,
  muted = false,
  className,
  decorative = true,
}: {
  hex: string | null | undefined;
  name: string;
  size?: keyof typeof SIZES;
  /** Selected/active state: ring in the accent colour. */
  selected?: boolean;
  /** Inactive/unavailable state: faded with a diagonal strike. */
  muted?: boolean;
  className?: string;
  /** When true (default) the chip is aria-hidden and the parent provides the label. */
  decorative?: boolean;
}) {
  return (
    <span
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      title={name}
      className={cn(
        "relative inline-block shrink-0 overflow-hidden border",
        SIZES[size],
        hex && !isLight(hex) ? "border-black/15" : "border-zinc-300",
        selected && "ring-2 ring-primary ring-offset-2 ring-offset-white dark:ring-offset-zinc-900",
        muted && "opacity-40",
        className,
      )}
      style={
        hex
          ? { backgroundColor: hex }
          : { backgroundImage: "repeating-linear-gradient(45deg,#e4e4e7 0 3px,#fff 3px 6px)" }
      }
    >
      {muted && (
        <span
          className="absolute inset-0"
          style={{ background: "linear-gradient(to top right, transparent calc(50% - 1px), #71717a calc(50% - 1px), #71717a calc(50% + 1px), transparent calc(50% + 1px))" }}
        />
      )}
    </span>
  );
}
