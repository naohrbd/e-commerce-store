import Link from "next/link";
import { PackageXIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ProductNotFound() {
  return (
    <div className="grid min-h-[60dvh] place-items-center py-10">
      <div className="glass grid max-w-md justify-items-center gap-4 rounded-2xl px-8 py-12 text-center">
        <PackageXIcon className="size-12 text-primary" aria-hidden />
        <h1 className="text-2xl font-bold tracking-tight">Product not found</h1>
        <p className="text-muted-foreground">
          This product may have been removed or is no longer available. Explore similar items in the shop.
        </p>
        <Link href="/" className={cn(buttonVariants({ size: "xl" }), "mt-2")}>
          Browse products
        </Link>
      </div>
    </div>
  );
}
