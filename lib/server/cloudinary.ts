import "server-only";
import { createHash } from "node:crypto";
import { getEnv } from "@/env";
import { ApiError } from "@/lib/server/http";

/** Accepted upload formats, and the incoming transformation applied by Cloudinary. */
export const UPLOAD_FORMATS = "jpg,jpeg,png,webp,avif";
/** Caps stored originals at 2400px so nobody stores 50MP photos; next/image resizes from there. */
const INCOMING_TRANSFORMATION = "c_limit,w_2400,h_2400";

export function cloudinaryConfig() {
  const env = getEnv();
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new ApiError(503, "not_configured", "Image uploads aren't configured. Set the CLOUDINARY_* variables.");
  }
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
    folder: env.CLOUDINARY_UPLOAD_FOLDER,
  };
}

/**
 * Signs a direct browser → Cloudinary upload. Cloudinary's algorithm: sort the
 * params alphabetically, join as k=v with &, append the API secret, SHA-1.
 * Every param here is fixed by the server, so a client can't change the
 * folder, formats or transformation without invalidating the signature.
 * Signatures expire after one hour (Cloudinary checks `timestamp`).
 */
export function signUpload(subfolder: "products" | "variants" | "content") {
  const { cloudName, apiKey, apiSecret, folder } = cloudinaryConfig();
  const params: Record<string, string> = {
    allowed_formats: UPLOAD_FORMATS,
    folder: `${folder}/${subfolder}`,
    timestamp: String(Math.floor(Date.now() / 1000)),
    transformation: INCOMING_TRANSFORMATION,
  };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    apiKey,
    signature,
    params,
  };
}
