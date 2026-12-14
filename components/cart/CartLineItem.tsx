"use client";

import Image from "next/image";
import Link from "next/link";
import { MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRemoveCartItemMutation, useUpdateCartItemMutation } from "@/redux/api/cartApi";
import { VariantOptions } from "@/components/products/swatches/VariantOptions";
import { formatMoney } from "@/lib/format";
import { MAX_QTY_PER_LINE, type DeliveryMethod } from "@/lib/shop-config";
import type { CartLine } from "@/types";

const ISSUE_TEXT: Record<CartLine["issues"][number], string> = {
  unavailable: "No longer available",
  out_of_stock: "Out of stock",
  insufficient_stock: "Not enough stock",
  price_changed: "Price changed",
};

export function CartLineItem({
  line,
  delivery = "standard",
  compact = false,
}: {
  line: CartLine;
  delivery?: DeliveryMethod;
  compact?: boolean;
}) {
  const [update, { isLoading: updating }] = useUpdateCartItemMutation();
  const [remove, { isLoading: removing }] = useRemoveCartItemMutation();
  const busy = updating || removing;
  const maxQty = Math.min(MAX_QTY_PER_LINE, Math.max(line.stock, 1));

  return (
    <li className="flex gap-3 py-3">
      <Link href={`/products/${line.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-white">
        {line.image && (
          <Image src={line.image.url} alt={line.image.alt || line.name} fill sizes="80px" className="object-cover" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/products/${line.slug}`} className="line-clamp-1 text-sm font-medium hover:underline">
              {line.name}
            </Link>
            <VariantOptions color={line.color} size={line.size} />
            {!compact && <p className="text-xs text-muted-foreground">SKU {line.sku}</p>}
          </div>
          <p className="text-sm font-semibold tabular-nums">{formatMoney(line.lineTotal)}</p>
        </div>
        {line.issues.length > 0 && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {line.issues.map((i) => ISSUE_TEXT[i]).join(", ")}
            {line.issues.includes("insufficient_stock") && ` — only ${line.stock} left`}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between">
          <div className="flex items-center rounded-full border border-border bg-white/70" aria-busy={busy}>
            <button
              type="button"
              aria-label={`Decrease quantity of ${line.name}`}
              disabled={busy || line.quantity <= 1}
              onClick={() => update({ variantId: line.variantId, quantity: line.quantity - 1, delivery })}
              className="inline-flex size-8 items-center justify-center rounded-full disabled:opacity-40"
            >
              <MinusIcon className="size-3.5" />
            </button>
            <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity of ${line.name}`}
              disabled={busy || line.quantity >= maxQty}
              onClick={() => update({ variantId: line.variantId, quantity: line.quantity + 1, delivery })}
              className="inline-flex size-8 items-center justify-center rounded-full disabled:opacity-40"
            >
              <PlusIcon className="size-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => remove({ variantId: line.variantId, delivery })}
            disabled={busy}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
          >
            <Trash2Icon className="size-3.5" /> Remove
          </button>
        </div>
      </div>
    </li>
  );
}
