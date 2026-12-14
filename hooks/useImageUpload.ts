"use client";

import { useCallback, useState } from "react";
import { useSignImageUploadMutation, type UploadKind } from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const ACCEPT_ATTR = ACCEPTED.join(",");

/**
 * Signed direct upload: ask our API for a signature (admin-only), then POST
 * the file straight to Cloudinary. Returns the HTTPS URL to store on the product.
 */
export function useImageUpload(kind: UploadKind = "products") {
  const [sign] = useSignImageUploadMutation();
  const [uploading, setUploading] = useState(0);

  const upload = useCallback(
    async (file: File): Promise<string> => {
      if (!ACCEPTED.includes(file.type)) throw new Error("Use a JPG, PNG, WebP or AVIF image.");
      if (file.size > MAX_UPLOAD_BYTES) throw new Error("Images must be 10 MB or smaller.");

      setUploading((n) => n + 1);
      try {
        let signed;
        try {
          signed = await sign({ kind }).unwrap();
        } catch (err) {
          throw new Error(apiErrorMessage(err, "Couldn't start the upload."));
        }
        const form = new FormData();
        form.append("file", file);
        form.append("api_key", signed.apiKey);
        form.append("signature", signed.signature);
        for (const [k, v] of Object.entries(signed.params)) form.append(k, v);

        const res = await fetch(signed.uploadUrl, { method: "POST", body: form });
        const body = (await res.json().catch(() => null)) as { secure_url?: string; error?: { message?: string } } | null;
        if (!res.ok || !body?.secure_url) throw new Error(body?.error?.message ?? "Upload failed. Please try again.");
        return body.secure_url;
      } finally {
        setUploading((n) => n - 1);
      }
    },
    [kind, sign],
  );

  return { upload, isUploading: uploading > 0 };
}
