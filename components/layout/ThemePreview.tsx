"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EyeIcon, XIcon } from "lucide-react";
import { THEMES, THEME_IDS, themeOverrideCss, type ThemeId } from "@/lib/themes";

const STORAGE_KEY = "sf_theme_preview";
export const PREVIEW_PARAM = "previewTheme";

const STYLE_ID = "theme-preview-style";
const isThemeId = (v: unknown): v is ThemeId => (THEME_IDS as readonly unknown[]).includes(v);

/**
 * The preview is a <style> tag of its own rather than a change to
 * <html data-theme>: React owns that attribute and puts it back on re-render.
 */
function applyPreviewStyle(id: ThemeId | null) {
  let el = document.getElementById(STYLE_ID);
  if (!id) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = themeOverrideCss(id);
}

function readStored(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Lets the admin try a theme on the real storefront before applying it:
 * /?previewTheme=ocean swaps this tab's theme (kept while browsing, for this
 * tab only) and shows a bar to leave the preview. Purely cosmetic and local;
 * nothing is saved and no other visitor is affected.
 */
export function ThemePreview() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [preview, setPreview] = useState<ThemeId | null>(null);
  const fromUrl = searchParams.get(PREVIEW_PARAM);

  useEffect(() => {
    let id: string | null = fromUrl;
    if (isThemeId(id)) {
      try {
        sessionStorage.setItem(STORAGE_KEY, id);
      } catch {}
    } else {
      id = readStored();
    }
    if (!isThemeId(id)) return;
    applyPreviewStyle(id);
    // Syncing with the DOM/sessionStorage (external state), not deriving render data.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(id);
  }, [fromUrl]);

  function exit() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    applyPreviewStyle(null);
    setPreview(null);
    if (fromUrl) {
      const next = new URLSearchParams(searchParams);
      next.delete(PREVIEW_PARAM);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }

  if (!preview) return null;
  return (
    <div
      role="status"
      className="glass-strong fixed bottom-4 left-1/2 z-[60] flex w-[min(calc(100%-2rem),32rem)] -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-3 text-sm"
    >
      <EyeIcon className="size-4 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1">
        Previewing <strong>{THEMES[preview].name}</strong>
        <span className="block text-xs text-muted-foreground">Only you can see this. Apply it from the admin panel.</span>
      </p>
      <button
        type="button"
        onClick={exit}
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <XIcon className="size-3.5" aria-hidden /> Exit preview
      </button>
    </div>
  );
}
