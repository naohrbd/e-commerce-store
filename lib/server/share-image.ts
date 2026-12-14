import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { STORE_TAG } from "@/lib/server/repos/site-design";
import { isSitePath, readPublicImage } from "@/lib/server/site-assets";

/**
 * The admin's uploaded share image as a 1200×630 JPEG. Re-encoding a photo as
 * PNG makes it ~1.5 MB, and WhatsApp drops preview images much over ~300 KB,
 * so we ask the image host (Cloudinary or Unsplash, the only allowed hosts)
 * for a cropped, compressed JPEG instead.
 */
export function optimizedShareImageUrl(url: string): string {
  const u = new URL(url);
  if (u.hostname === "res.cloudinary.com") {
    return url.replace("/image/upload/", "/image/upload/c_fill,g_auto,w_1200,h_630,q_auto:good,f_jpg/");
  }
  if (u.hostname === "images.unsplash.com") {
    for (const [k, v] of Object.entries({ w: "1200", h: "630", fit: "crop", fm: "jpg", q: "80" })) u.searchParams.set(k, v);
    return u.toString();
  }
  return url;
}

/** Fetched once and cached until the store profile changes. Null if the image can't be loaded. */
export async function fetchShareImage(url: string): Promise<Uint8Array | null> {
  "use cache";
  cacheTag(STORE_TAG);
  // A file from /public (keep it a compact 1200×630 JPEG); served as-is.
  if (isSitePath(url)) {
    cacheLife("max");
    return (await readPublicImage(url))?.bytes ?? null;
  }
  try {
    const res = await fetch(optimizedShareImageUrl(url), { signal: AbortSignal.timeout(10_000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) throw new Error(`HTTP ${res.status} ${type}`);
    cacheLife("max");
    return new Uint8Array(await res.arrayBuffer());
  } catch (err) {
    console.error("[share-image] couldn't load the uploaded share image", err);
    cacheLife("minutes");
    return null;
  }
}
