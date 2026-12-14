import Image from "next/image";
import Link from "next/link";
import { VariantOptions } from "@/components/products/swatches/VariantOptions";
import { formatMoney } from "@/lib/format";
import type { ProductImage } from "@/types";

/** Fields shared by `CartLine` and `OrderItem` — enough for a read-only summary. */
export interface SummaryLine {
  variantId: string;
  slug: string;
  name: string;
  image: ProductImage | null;
  sku?: string;
  color: string | null;
  size: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/**
 * Read-only list of purchased / to-be-purchased items. Prices come straight
 * from the server (cart pricing or the order snapshot).
 */
export function OrderItemsList({ items, linkToProduct = false }: { items: SummaryLine[]; linkToProduct?: boolean }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => {
        const name = linkToProduct ? (
          <Link href={`/products/${item.slug}`} className="line-clamp-2 text-sm font-medium hover:underline">
            {item.name}
          </Link>
        ) : (
          <p className="line-clamp-2 text-sm font-medium">{item.name}</p>
        );
        return (
          <li key={item.variantId} className="flex gap-3 py-3">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-white">
              {item.image && (
                <Image src={item.image.url} alt={item.image.alt || item.name} fill sizes="64px" className="object-cover" />
              )}
            </div>
            <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
              <div className="min-w-0">
                {name}
                <VariantOptions color={item.color} size={item.size} />
                <p className="text-xs text-muted-foreground tabular-nums">
                  {item.quantity} × {formatMoney(item.unitPrice)}
                </p>
              </div>
              <p className="text-sm font-semibold tabular-nums">{formatMoney(item.lineTotal)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
