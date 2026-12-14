import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

/** A site path like "/brand/logo.png" (an image in /public), as opposed to an https URL. */
export const isSitePath = (src: string) => src.startsWith("/") && !src.startsWith("//");

/**
 * Reads an image from /public. Used where there's no server to fetch from
 * (build-time share-image rendering). The path is validated on save; the
 * resolved file must still stay inside /public.
 */
export async function readPublicImage(src: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const root = path.join(process.cwd(), "public");
  const file = path.resolve(root, `.${src}`);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!file.startsWith(root + path.sep) || !type) return null;
  try {
    return { bytes: new Uint8Array(await readFile(file)), type };
  } catch {
    return null;
  }
}

export async function publicImageDataUri(src: string): Promise<string | null> {
  const img = await readPublicImage(src);
  return img ? `data:${img.type};base64,${Buffer.from(img.bytes).toString("base64")}` : null;
}
