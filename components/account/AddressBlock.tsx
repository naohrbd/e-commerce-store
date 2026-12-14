import type { ShippingAddress } from "@/types";
import { cn } from "@/lib/utils";

/** Postal-style rendering of a shipping address (used by orders, checkout and saved addresses). */
export function AddressBlock({ address, className }: { address: ShippingAddress; className?: string }) {
  const locality = [address.area, address.city, address.postalCode].filter(Boolean).join(", ");
  return (
    <address className={cn("grid gap-0.5 text-sm not-italic", className)}>
      <span className="font-medium">{address.fullName}</span>
      <span>{address.line1}</span>
      {address.line2 && <span>{address.line2}</span>}
      <span>{locality}</span>
      <span className="text-muted-foreground tabular-nums">{address.phone}</span>
    </address>
  );
}
