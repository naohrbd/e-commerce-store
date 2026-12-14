import { ImageResponse } from "next/og";
import { getStoreProfile, getThemeId } from "@/lib/server/repos/site-design";
import { THEMES } from "@/lib/themes";
import { fetchShareImage } from "@/lib/server/share-image";
import { isSitePath, publicImageDataUri } from "@/lib/server/site-assets";

/**
 * Default link-preview image (1200×630) for pages without their own — the
 * home page, catalog, etc. Product pages use the product photo instead.
 * Static: generated at build time from the (cached) store profile and theme,
 * and regenerated when either is saved.
 */
export const alt = "Shop fashion, footwear and accessories online";
export const size = { width: 1200, height: 630 };
// No `contentType` export: the generated card is PNG, an uploaded share image is JPEG.

const clamp = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export default async function OpengraphImage() {
  const [store, themeId] = await Promise.all([getStoreProfile(), getThemeId()]);
  const brand = THEMES[themeId].swatches[0];
  // Rendered at build time with no server to fetch from, so site images are inlined.
  const icon = store.iconUrl && isSitePath(store.iconUrl) ? await publicImageDataUri(store.iconUrl) : store.iconUrl;
  // An uploaded share image (Store profile → Link previews) replaces the generated
  // card; it's served as a compact JPEG (see lib/server/share-image.ts).
  if (store.shareImageUrl) {
    const bytes = await fetchShareImage(store.shareImageUrl);
    if (bytes) {
      const type = bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : bytes[0] === 0x52 && bytes[8] === 0x57 ? "image/webp" : "image/jpeg";
      return new Response(new Blob([bytes as BlobPart], { type }), {
        headers: { "cache-control": "public, max-age=3600" },
      });
    }
  }
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #eef0ff 0%, #f6efff 45%, #e8f7fb 100%)",
          fontFamily: "sans-serif",
          color: "#18181b",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {icon ? (
            <img src={icon} alt="" width={72} height={72} style={{ borderRadius: 20, objectFit: "cover" }} />
          ) : (
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                background: brand,
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 40,
                fontWeight: 700,
              }}
            >
              {store.name.trim()[0]?.toUpperCase() ?? "S"}
            </div>
          )}
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>{store.name}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>
            {store.tagline || "Fashion, footwear & accessories"}
          </div>
          <div style={{ fontSize: 34, color: "#52525b" }}>{clamp(store.description, 110) || "Fresh arrivals · Best sellers · Deals — delivered across Bangladesh"}</div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {["Cash on Delivery", "Fast delivery", "Easy returns"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                padding: "12px 24px",
                borderRadius: 999,
                background: "#ffffff",
                border: "2px solid #e4e4f7",
                fontSize: 26,
                fontWeight: 600,
                color: "#3f3f46",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
