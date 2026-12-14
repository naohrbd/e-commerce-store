"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheckIcon, ShoppingBagIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { useAuth } from "@/redux/features/auth/useAuth";
import { safeNextPath } from "@/components/account/safe-next";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

/** Google sign-in. Reads `?next=` (sanitised) to send the user back where they were. */
export function LoginCard() {
  const { isAuthenticated, isResolving, signingIn, error, signIn } = useAuth();
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));

  // Covers both "already signed in" and "sign-in just succeeded".
  useEffect(() => {
    if (isAuthenticated) router.replace(next);
  }, [isAuthenticated, next, router]);

  const onSignIn = () => {
    // The rejection value is mirrored into `auth.error` (null when the user closed the popup).
    signIn().catch(() => {});
  };

  const busy = signingIn || isResolving || isAuthenticated;

  return (
    <div className="glass mx-auto grid w-full max-w-md gap-6 rounded-2xl p-6 sm:p-8">
      <div className="grid gap-2 text-center">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShoppingBagIcon className="size-6" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Sign in to Storefront</h1>
        <p className="text-sm text-muted-foreground">Track orders, save addresses and check out faster.</p>
      </div>

      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={onSignIn}
        disabled={busy}
        className="h-12 w-full gap-3 rounded-xl bg-white text-base font-semibold text-zinc-900 hover:bg-zinc-50"
      >
        {signingIn || isAuthenticated ? <Spinner className="size-5" label="Signing in" /> : <GoogleIcon />}
        {isAuthenticated ? "Redirecting…" : signingIn ? "Signing in…" : "Continue with Google"}
      </Button>

      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-3 text-sm text-muted-foreground">
        <p className="flex gap-2">
          <ShoppingBagIcon className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>Anything already in your cart stays there — guest items are merged into your account when you sign in.</span>
        </p>
        <p className="flex gap-2">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            We only receive your name, email and profile photo from Google. We never see your Google password, and we
            don&apos;t post anything on your behalf.
          </span>
        </p>
      </div>
    </div>
  );
}
