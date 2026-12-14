/* eslint-disable @next/next/no-img-element -- Google avatars are tiny, remote and per-user; optimisation adds nothing. */
"use client";

import { useState } from "react";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Google photoURL with an initials fallback if missing or it fails to load. */
export function UserAvatar({
  name,
  photoURL,
  className,
}: {
  name?: string | null;
  photoURL?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = photoURL && !failed;
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-sm font-semibold text-primary ring-2 ring-white/80",
        className,
      )}
    >
      {showImage ? (
        <img
          src={photoURL}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      <span className="sr-only">{name}</span>
    </span>
  );
}
