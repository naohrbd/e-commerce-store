"use client";

import { useEffect, useMemo } from "react";
import { ProductRow } from "@/components/products/ProductRow";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { recentlyViewedAdded, selectRecentlyViewed } from "@/redux/features/ui/uiSlice";
import type { ProductCard } from "@/types";

/** Records the current product and shows the shopper's other recent views. */
export function RecentlyViewed({ current }: { current: ProductCard }) {
  const dispatch = useAppDispatch();
  const recent = useAppSelector(selectRecentlyViewed);

  useEffect(() => {
    dispatch(recentlyViewedAdded(current));
  }, [dispatch, current]);

  const others = useMemo(() => recent.filter((p) => p.id !== current.id).slice(0, 8), [recent, current.id]);
  return <ProductRow id="recently-viewed" title="Recently viewed" products={others} />;
}
