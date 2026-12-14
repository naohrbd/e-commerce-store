import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * Admin-entered link: site paths ("/…") use client navigation; https URLs open
 * in a new tab. Hrefs are validated on save (homeLayoutSchema), so only those
 * two forms reach here.
 */
export function SmartLink({ href, children, ...props }: Omit<ComponentProps<"a">, "href"> & { href: string }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
