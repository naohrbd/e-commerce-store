import type { StoreProfile } from "@/lib/validation";
import { SITE } from "@/lib/site";

/**
 * Store profile: the business details shown across the site (header, footer,
 * page titles, SEO, admin panel, invoices and emails). Edited by admins at
 * /admin/settings/store; these defaults apply until it's first saved.
 */
export const DEFAULT_STORE_PROFILE: StoreProfile = {
  name: SITE.name,
  tagline: SITE.tagline,
  description: SITE.description,
  shareTitle: "",
  shareImageUrl: "",
  keywords: SITE.keywords.join(", "),
  // Bundled brand files (public/brand); replace them from the Store profile page.
  logoUrl: "/brand/logo.png",
  iconUrl: "/brand/icon.png",
  email: "",
  phone: "",
  whatsapp: "",
  address: "",
  hours: "",
  registration: "",
  invoiceNote: "",
  social: { facebook: "", instagram: "", youtube: "", tiktok: "" },
};

export const SOCIAL_NETWORKS = ["facebook", "instagram", "youtube", "tiktok"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export const SOCIAL_LABELS: Record<SocialNetwork, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  tiktok: "TikTok",
};

/** The subset safe and useful on the client (no business-internal fields needed there). */
export interface PublicStoreInfo {
  name: string;
  logoUrl: string;
  iconUrl: string;
}

export const publicStoreInfo = (p: StoreProfile): PublicStoreInfo => ({ name: p.name, logoUrl: p.logoUrl, iconUrl: p.iconUrl });

/** wa.me link from a Bangladeshi or international number. */
export function whatsappLink(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("0") ? `88${digits}` : digits;
  return `https://wa.me/${intl}`;
}

/** Title used for the home page and shared links. */
export const shareTitleOf = (p: StoreProfile) => p.shareTitle || (p.tagline ? `${p.name} — ${p.tagline}` : p.name);

export const keywordsOf = (p: StoreProfile) =>
  p.keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 20);
