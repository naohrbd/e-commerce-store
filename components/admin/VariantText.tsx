"use client";

import { ColorSwatch } from "@/components/common/ColorSwatch";
import { useAdminColorHex } from "@/hooks/useColorHex";
import { cn } from "@/lib/utils";

/**
 * Inline "▣ Black / M" label for a variant in admin lists (orders, low stock,
 * reviews). The swatch is decorative — the colour name stays in the text.
 */
export function VariantText({
  color,
  size,
  className,
}: {
  color: string | null | undefined;
  size: string | null | undefined;
  className?: string;
}) {
  const hexOf = useAdminColorHex();
  const text = [color, size].filter(Boolean).join(" / ");
  if (!text) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 align-middle", className)}>
      {color && <ColorSwatch hex={hexOf(color)} name={color} size="xs" />}
      {text}
    </span>
  );
}

/**
 * Same as VariantText for a pre-joined "Black · M" label (reviews). A single
 * segment only gets a swatch when it's a known colour; otherwise plain text.
 */
export function VariantLabelText({ label, className }: { label: string; className?: string }) {
  const hexOf = useAdminColorHex();
  const parts = label.split(" · ");
  const color = parts.length === 2 || hexOf(parts[0]) ? parts[0]! : null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 align-middle", className)}>
      {color && <ColorSwatch hex={hexOf(color)} name={color} size="xs" />}
      {label}
    </span>
  );
}
