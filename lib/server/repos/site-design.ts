import "server-only";
import type { ObjectId } from "mongodb";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { collections } from "@/lib/server/mongodb";
import { DEFAULT_THEME, parseThemeId, type ThemeId } from "@/lib/themes";
import { DEFAULT_HOME_LAYOUT, DEFAULT_SECTIONS, HOME_SECTION_TYPES } from "@/lib/home-sections";
import { homeSectionSchema, storeProfileSchema, type HomeLayout, type HomeSection, type StoreProfile } from "@/lib/validation";
import { DEFAULT_STORE_PROFILE } from "@/lib/store-profile";
import type { HomeSettingDoc, StoreSettingDoc, ThemeSettingDoc } from "@/lib/server/db-types";

/** The theme is read by the root layout (every page); the home layout only by "/". */
export const THEME_TAG = "design:theme";
export const HOME_TAG = "design:home";
/** The store profile is read by the root layout, header and footer (every page). */
export const STORE_TAG = "settings:store";

/**
 * Active theme. Cached and part of every page's static shell; saving a theme
 * expires it immediately. If the database can't be reached (e.g. at build
 * time without credentials) the default theme is used and retried shortly.
 */
export async function getThemeId(): Promise<ThemeId> {
  "use cache";
  cacheTag(THEME_TAG);
  try {
    const { siteSettings } = await collections();
    const doc = await siteSettings.findOne<ThemeSettingDoc>({ _id: "theme" });
    cacheLife("max");
    return parseThemeId(doc?.themeId);
  } catch (err) {
    console.error("[design] couldn't read the theme; using the default", err);
    cacheLife("minutes");
    return DEFAULT_THEME;
  }
}

export async function saveThemeId(themeId: ThemeId, userId: ObjectId): Promise<ThemeId> {
  const { siteSettings } = await collections();
  await siteSettings.updateOne(
    { _id: "theme" },
    { $set: { themeId, updatedAt: new Date(), updatedBy: userId } },
    { upsert: true },
  );
  // Admins expect to see the change on the next page load, not after a stale render.
  revalidateTag(THEME_TAG, { expire: 0 });
  return themeId;
}

/**
 * Re-validates a stored layout section by section, so a bad or outdated entry
 * never breaks the home page: invalid or duplicate sections are dropped, and
 * section types added in later versions are appended (hidden) from defaults.
 */
function normalizeLayout(stored: unknown[]): HomeLayout {
  const seen = new Set<HomeSection["type"]>();
  const sections: HomeSection[] = [];
  for (const raw of stored) {
    const parsed = homeSectionSchema.safeParse(raw);
    if (parsed.success && !seen.has(parsed.data.type)) {
      seen.add(parsed.data.type);
      sections.push(parsed.data);
    }
  }
  for (const type of HOME_SECTION_TYPES) {
    if (!seen.has(type)) sections.push({ ...DEFAULT_SECTIONS[type], enabled: false });
  }
  return { sections };
}

export async function getHomeLayout(): Promise<HomeLayout> {
  "use cache";
  cacheTag(HOME_TAG);
  try {
    const { siteSettings } = await collections();
    const doc = await siteSettings.findOne<HomeSettingDoc>({ _id: "home" });
    cacheLife("max");
    return doc ? normalizeLayout(doc.sections) : DEFAULT_HOME_LAYOUT;
  } catch (err) {
    console.error("[design] couldn't read the home layout; using the default", err);
    cacheLife("minutes");
    return DEFAULT_HOME_LAYOUT;
  }
}

export async function saveHomeLayout(layout: HomeLayout, userId: ObjectId): Promise<HomeLayout> {
  const { siteSettings } = await collections();
  await siteSettings.updateOne(
    { _id: "home" },
    { $set: { sections: layout.sections, updatedAt: new Date(), updatedBy: userId } },
    { upsert: true },
  );
  revalidateTag(HOME_TAG, { expire: 0 });
  return normalizeLayout(layout.sections);
}

/**
 * Store profile (name, logo, contact, invoice details). Cached and part of
 * every page's static shell; saving expires it immediately. Stored values are
 * re-validated over the defaults, so a missing or outdated document never
 * breaks rendering.
 */
export async function getStoreProfile(): Promise<StoreProfile> {
  "use cache";
  cacheTag(STORE_TAG);
  try {
    const { siteSettings } = await collections();
    const doc = await siteSettings.findOne<StoreSettingDoc>({ _id: "store" });
    cacheLife("max");
    if (!doc) return DEFAULT_STORE_PROFILE;
    const parsed = storeProfileSchema.safeParse({ ...DEFAULT_STORE_PROFILE, ...(doc.profile as object) });
    return parsed.success ? parsed.data : DEFAULT_STORE_PROFILE;
  } catch (err) {
    console.error("[settings] couldn't read the store profile; using defaults", err);
    cacheLife("minutes");
    return DEFAULT_STORE_PROFILE;
  }
}

export async function saveStoreProfile(profile: StoreProfile, userId: ObjectId): Promise<StoreProfile> {
  const { siteSettings } = await collections();
  await siteSettings.updateOne(
    { _id: "store" },
    { $set: { profile, updatedAt: new Date(), updatedBy: userId } },
    { upsert: true },
  );
  revalidateTag(STORE_TAG, { expire: 0 });
  return profile;
}
