import Link from "next/link";
import type { Metadata } from "next";
import { SearchXIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="grid min-h-[60dvh] place-items-center py-10">
      <div className="glass grid max-w-md justify-items-center gap-4 rounded-2xl px-8 py-12 text-center">
        <SearchXIcon className="size-12 text-primary" aria-hidden />
        <p className="text-sm font-semibold tracking-wide text-primary">404</p>
        <h1 className="text-2xl font-bold tracking-tight">We couldn&apos;t find that page</h1>
        <p className="text-muted-foreground">
          The page or product you&apos;re looking for may have moved or is no longer available.
        </p>
        <Link href="/" className={cn(buttonVariants({ size: "xl" }), "mt-2")}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
