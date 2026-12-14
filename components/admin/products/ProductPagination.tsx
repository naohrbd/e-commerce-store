"use client";

import { useId, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { PAGE_SIZES, type PageSize } from "@/components/admin/products/filters";

/**
 * Pagination toolbar. The full variant (top) has "jump to page" and the
 * page-size select; the compact variant (bottom) only prev/next.
 */
export function ProductPagination({
  page,
  pageCount,
  pageSize,
  total,
  onPage,
  onPageSize,
  compact = false,
  disabled = false,
}: {
  page: number;
  pageCount: number;
  pageSize: PageSize;
  total: number;
  onPage: (page: number) => void;
  onPageSize: (size: PageSize) => void;
  compact?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const last = Math.max(1, pageCount);
  const [jump, setJump] = useState("");
  const jumpValue = Number(jump);
  const jumpValid = Number.isInteger(jumpValue) && jumpValue >= 1 && jumpValue <= last;

  const pager = (
    <div className="flex items-center gap-1.5">
      <Button
        variant="outline"
        size="icon"
        onClick={() => onPage(page - 1)}
        disabled={disabled || page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <span className="min-w-24 text-center text-sm text-zinc-600 tabular-nums">
        Page <span className="font-semibold text-zinc-900">{Math.min(page, last)}</span> of {last}
      </span>
      <Button
        variant="outline"
        size="icon"
        onClick={() => onPage(page + 1)}
        disabled={disabled || page >= last}
        aria-label="Next page"
      >
        <ChevronRightIcon aria-hidden />
      </Button>
    </div>
  );

  if (compact) {
    return (
      <nav aria-label="Pagination (bottom)" className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500 tabular-nums">
          {total.toLocaleString()} {total === 1 ? "product" : "products"}
        </p>
        {pager}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 shadow-xs"
    >
      <form
        className="flex items-center gap-2 max-sm:hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (!jumpValid) return;
          onPage(jumpValue);
          setJump("");
        }}
      >
        <Label htmlFor={`${id}-jump`} className="text-xs font-medium whitespace-nowrap text-zinc-500">
          Jump to page
        </Label>
        <Input
          id={`${id}-jump`}
          type="number"
          inputMode="numeric"
          min={1}
          max={last}
          value={jump}
          onChange={(e) => setJump(e.target.value)}
          placeholder={String(page)}
          className="h-8 w-16 bg-white px-2 text-center"
        />
        <Button type="submit" variant="outline" disabled={disabled || !jumpValid}>
          Go
        </Button>
      </form>

      {pager}

      <div className="flex items-center gap-3">
        <p className="text-sm text-zinc-500 tabular-nums">
          {total.toLocaleString()} {total === 1 ? "product" : "products"}
        </p>
        <div className="flex items-center gap-2">
          <Label htmlFor={`${id}-size`} className="text-xs font-medium text-zinc-500">
            Show
          </Label>
          <NativeSelect
            id={`${id}-size`}
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value) as PageSize)}
            className="h-8 w-20 bg-white max-sm:w-24"
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
    </nav>
  );
}
