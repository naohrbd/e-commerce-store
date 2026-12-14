"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlertIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Global route error boundary (inside the root layout, so header/cart stay usable). */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Server errors arrive with a generic message + digest (never internal details).
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div className="grid min-h-[60dvh] place-items-center py-10">
      <div role="alert" className="glass grid max-w-md justify-items-center gap-4 rounded-2xl px-8 py-12 text-center">
        <TriangleAlertIcon className="size-12 text-destructive" aria-hidden />
        <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
        <p className="text-muted-foreground">
          An unexpected error occurred. Please try again — if it keeps happening, come back in a few minutes.
        </p>
        {digest && <p className="font-mono text-xs text-muted-foreground">Reference: {digest}</p>}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button size="xl" onClick={() => retry()}>
            Try again
          </Button>
          <Link href="/" className={buttonVariants({ variant: "outline", size: "xl" })}>
            Go to shop
          </Link>
        </div>
      </div>
    </div>
  );
}
