import { ArrowRightIcon, MegaphoneIcon } from "lucide-react";
import type { HomeSection } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { SmartLink } from "./SmartLink";

type Props = Extract<HomeSection, { type: "announcement" }>;

/** Slim strip; edge-to-edge directly under the header when it's the first section. */
export function AnnouncementBar({ text, link, edgeToEdge }: Props & { edgeToEdge: boolean }) {
  if (!text) return null;
  return (
    <aside
      aria-label="Announcement"
      className={cn(
        "bg-primary px-4 py-2.5 text-center text-sm text-primary-foreground",
        edgeToEdge ? "container-bleed -mt-6" : "rounded-2xl",
      )}
    >
      <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <MegaphoneIcon className="hidden size-4 opacity-80 sm:inline" aria-hidden />
        <span>{text}</span>
        {link.label && link.href && (
          <SmartLink
            href={link.href}
            className="inline-flex items-center gap-1 rounded font-semibold underline underline-offset-4 hover:no-underline focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:outline-none"
          >
            {link.label}
            <ArrowRightIcon className="size-3.5" aria-hidden />
          </SmartLink>
        )}
      </p>
    </aside>
  );
}
