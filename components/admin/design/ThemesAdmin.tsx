"use client";

import { useRouter } from "next/navigation";
import { CheckIcon, ExternalLinkIcon, ShoppingBagIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/ui";
import { AdminError } from "@/components/admin/AdminStates";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { THEME_LIST, THEMES, type ThemeDef, type ThemeId } from "@/lib/themes";
import { useGetSiteThemeQuery, useUpdateSiteThemeMutation } from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";

/** Re-themes this tab at once; router.refresh() then brings the server-rendered <html> in line. */
function setPageTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
}

/** Gallery of site themes with live previews; applying one re-themes the storefront and the admin. */
export function ThemesAdmin() {
  const query = useGetSiteThemeQuery();
  const [update, { isLoading: saving, originalArgs }] = useUpdateSiteThemeMutation();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const active = query.data?.themeId;

  async function apply(id: ThemeId) {
    try {
      await update({ themeId: id }).unwrap();
      setPageTheme(id);
      router.refresh();
      dispatch(
        toastAdded({
          kind: "success",
          title: `${THEMES[id].name} applied`,
          description: "Your store and admin panel now use this theme.",
        }),
      );
    } catch (err) {
      dispatch(toastAdded({ kind: "error", title: "Couldn't apply the theme", description: apiErrorMessage(err) }));
    }
  }

  return (
    <div className="grid gap-6">
      <AdminPageHeader
        title="Themes"
        description={
          <>
            Pick the colours for your whole store: the storefront and this admin panel. Customers see
            the new theme on their next page load. Use <strong className="font-medium text-zinc-700">Preview on store</strong>{" "}
            to try one on the live shop first; only you will see it.
          </>
        }
      />

      {query.isError ? (
        <AdminError error={query.error} onRetry={query.refetch} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3" aria-busy={query.isLoading}>
          {THEME_LIST.map((theme) => (
            <li key={theme.id}>
              <ThemeCard
                theme={theme}
                loading={query.isLoading}
                active={active === theme.id}
                applying={saving && originalArgs?.themeId === theme.id}
                disabled={saving}
                onApply={() => apply(theme.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ThemeCard({
  theme,
  loading,
  active,
  applying,
  disabled,
  onApply,
}: {
  theme: ThemeDef;
  loading: boolean;
  active: boolean;
  applying: boolean;
  disabled: boolean;
  onApply: () => void;
}) {
  const nameId = `theme-${theme.id}-name`;
  return (
    // data-theme scopes the theme's tokens to this card, so the preview is exact.
    <article
      data-theme={theme.id}
      aria-labelledby={nameId}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-xl border bg-white shadow-xs transition-shadow",
        active ? "border-primary ring-2 ring-primary/30" : "border-zinc-200 hover:shadow-md",
      )}
    >
      <ThemeMiniStore />
      <div className="flex flex-1 flex-col gap-3 border-t border-zinc-200 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={nameId} className="font-semibold text-zinc-900">
              {theme.name}
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">{theme.description}</p>
          </div>
          {active && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
              <CheckIcon className="size-3" aria-hidden /> Active
            </span>
          )}
        </div>
        <ul className="flex gap-1.5" aria-label={`${theme.name} colours`}>
          {theme.swatches.map((hex) => (
            <li key={hex} className="size-6 rounded-full border border-black/10" style={{ background: hex }} title={hex}>
              <span className="sr-only">{hex}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {loading ? (
            <Skeleton className="h-9 w-28" />
          ) : active ? (
            <Button size="lg" variant="outline" disabled>
              <CheckIcon aria-hidden /> Current theme
            </Button>
          ) : (
            <Button size="lg" onClick={onApply} disabled={disabled} aria-describedby={nameId}>
              {applying && <Spinner label="Applying" className="size-3.5" />}
              {applying ? "Applying…" : "Apply theme"}
            </Button>
          )}
          <a
            href={`/?previewTheme=${theme.id}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "ghost", size: "lg" })}
          >
            Preview on store <ExternalLinkIcon aria-hidden />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </article>
  );
}

/** Decorative miniature storefront drawn with the theme's own tokens. */
function ThemeMiniStore() {
  return (
    <div
      aria-hidden
      className="relative h-60 overflow-hidden p-3 select-none"
      style={{
        background:
          "radial-gradient(18rem 12rem at -10% -10%, var(--bg-glow-1), transparent 60%), radial-gradient(16rem 10rem at 110% 0%, var(--bg-glow-2), transparent 60%), radial-gradient(14rem 10rem at 50% 120%, var(--bg-glow-3), transparent 60%), var(--bg-base)",
      }}
    >
      <div className="glass flex items-center gap-2 rounded-lg px-2.5 py-2">
        <span className="size-3.5 rounded-[4px] bg-primary" />
        <span className="h-1.5 w-10 rounded-full bg-zinc-800/80" />
        <span className="ml-2 hidden h-1.5 w-6 rounded-full bg-zinc-300 sm:block" />
        <span className="hidden h-1.5 w-6 rounded-full bg-zinc-300 sm:block" />
        <span className="ml-auto h-4 w-16 rounded-full border border-zinc-200 bg-white/70" />
        <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <ShoppingBagIcon className="size-2.5" />
        </span>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-[var(--radius)] bg-accent px-3 py-3">
        <div>
          <p className="text-[8px] font-semibold tracking-widest text-primary uppercase">New season</p>
          <p className="text-sm leading-tight font-bold text-zinc-900">The summer edit</p>
          <span className="mt-1.5 inline-block rounded-[calc(var(--radius)*0.6)] bg-primary px-2 py-0.5 text-[9px] font-semibold text-primary-foreground">
            Shop now
          </span>
        </div>
        <span className="h-12 w-16 rounded-[calc(var(--radius)*0.8)] bg-gradient-to-br from-primary/70 to-primary/20" />
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {["৳1,290", "৳890", "৳2,450"].map((price, i) => (
          <div key={price} className="surface overflow-hidden rounded-[var(--radius)]">
            <div className="relative h-10 bg-gradient-to-br from-zinc-100 to-zinc-200">
              {i === 0 && (
                <span className="absolute top-1 left-1 rounded-full bg-primary px-1 text-[7px] font-bold text-primary-foreground">
                  -20%
                </span>
              )}
            </div>
            <div className="grid gap-1 p-1.5">
              <span className="h-1 w-3/4 rounded-full bg-zinc-300" />
              <span className="text-[9px] font-semibold text-primary tabular-nums">{price}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
