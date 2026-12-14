import Image from "next/image";
import { cn } from "@/lib/utils";
import type { PublicStoreInfo } from "@/lib/store-profile";

/**
 * The store's brand mark from the store profile: the uploaded logo, or the
 * square icon plus name, or just the name.
 */
export function StoreLogo({
  store,
  className,
  height = 32,
}: {
  store: PublicStoreInfo;
  className?: string;
  height?: number;
}) {
  if (store.logoUrl) {
    return (
      <Image
        src={store.logoUrl}
        alt={store.name}
        width={height * 5}
        height={height}
        sizes={`${height * 5}px`}
        priority
        className={cn("w-auto object-contain object-left", className)}
        style={{ height, maxWidth: height * 5 }}
      />
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2 font-bold tracking-tight", className)}>
      {store.iconUrl && (
        <Image src={store.iconUrl} alt="" width={height} height={height} className="rounded-md object-cover" style={{ height, width: height }} />
      )}
      <span>{store.name}</span>
    </span>
  );
}
