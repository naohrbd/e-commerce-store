"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDownIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  type LucideIcon,
  GalleryHorizontalIcon,
  GridIcon,
  MegaphoneIcon,
  PanelTopIcon,
  PercentIcon,
  RotateCcwIcon,
  SparklesIcon,
  StoreIcon,
  TrophyIcon,
  BadgeCheckIcon,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/ui";
import { AdminError, AdminLoading, ConfirmModal } from "@/components/admin/AdminStates";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { DEFAULT_HOME_LAYOUT, SECTION_META } from "@/lib/home-sections";
import { homeLayoutSchema, type HomeLayout, type HomeSection, type HomeSectionType } from "@/lib/validation";
import { useGetHomeLayoutQuery, useUpdateHomeLayoutMutation } from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { type FieldErrors, ItemControls, moveItem, replaceItem, Switch } from "./fields";
import { SectionEditor } from "./SectionEditors";

const ICONS: Record<HomeSectionType, LucideIcon> = {
  announcement: MegaphoneIcon,
  slider: GalleryHorizontalIcon,
  hero: PanelTopIcon,
  features: BadgeCheckIcon,
  categories: GridIcon,
  bestsellers: TrophyIcon,
  new_arrivals: SparklesIcon,
  on_sale: PercentIcon,
  catalog: StoreIcon,
};

/** Loads the saved layout, then hands it to the editor (re-keyed after each save). */
export function HomeLayoutAdmin() {
  const query = useGetHomeLayoutQuery();
  if (query.isError && !query.data) return <AdminError error={query.error} onRetry={query.refetch} />;
  if (!query.data) return <AdminLoading label="Loading home page sections" />;
  return <HomeLayoutEditor key={query.fulfilledTimeStamp} saved={query.data} />;
}

type ErrorMap = Partial<Record<HomeSectionType, FieldErrors>>;

/** Zod issue paths look like ["sections", 2, "slides", 0, "image"]; group them by section. */
function groupIssues(layout: HomeLayout, issues: { path: PropertyKey[]; message: string }[]): ErrorMap {
  const out: ErrorMap = {};
  for (const issue of issues) {
    const [, index, ...rest] = issue.path;
    const type = typeof index === "number" ? layout.sections[index]?.type : undefined;
    if (!type) continue;
    const key = rest.map(String).join(".");
    (out[type] ??= {})[key] ??= issue.message;
  }
  return out;
}

function HomeLayoutEditor({ saved }: { saved: HomeLayout }) {
  const [draft, setDraft] = useState<HomeLayout>(saved);
  const [open, setOpen] = useState<Set<HomeSectionType>>(new Set());
  const [errors, setErrors] = useState<ErrorMap>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [save, { isLoading: saving }] = useUpdateHomeLayoutMutation();
  const dispatch = useAppDispatch();

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const sections = draft.sections;
  const visibleCount = sections.filter((s) => s.enabled).length;
  const errorCount = Object.values(errors).reduce((n, e) => n + Object.keys(e ?? {}).length, 0);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setSections = (next: HomeSection[]) => setDraft({ sections: next });
  const updateSection = (index: number, next: HomeSection) => {
    setSections(replaceItem(sections, index, next));
    // Clear stale errors for this section as it's edited.
    if (errors[next.type]) {
      setErrors((prev) => {
        const rest = { ...prev };
        delete rest[next.type];
        return rest;
      });
    }
  };
  const toggleOpen = (type: HomeSectionType) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  function showErrors(map: ErrorMap) {
    setErrors(map);
    setOpen((prev) => new Set([...prev, ...(Object.keys(map) as HomeSectionType[])]));
  }

  async function onSave() {
    const parsed = homeLayoutSchema.safeParse(draft);
    if (!parsed.success) {
      showErrors(groupIssues(draft, parsed.error.issues));
      dispatch(toastAdded({ kind: "error", title: "Check the highlighted fields", description: "Nothing was saved yet." }));
      return;
    }
    try {
      await save(parsed.data).unwrap();
      setErrors({});
      dispatch(toastAdded({ kind: "success", title: "Home page saved", description: "Shoppers see the changes on their next visit." }));
    } catch (err) {
      const details = (err as { data?: { error?: { details?: unknown } } })?.data?.error?.details;
      if (Array.isArray(details)) showErrors(groupIssues(draft, details));
      dispatch(toastAdded({ kind: "error", title: "Couldn't save the home page", description: apiErrorMessage(err) }));
    }
  }

  return (
    <div className="grid gap-6 pb-24">
      <AdminPageHeader
        title="Home page"
        description={
          <>
            Choose which sections appear on your home page, put them in order and edit their content.{" "}
            {visibleCount} of {sections.length} sections are visible.
          </>
        }
        actions={
          <>
            <Button variant="outline" size="lg" onClick={() => setConfirmReset(true)}>
              <RotateCcwIcon aria-hidden /> Reset to defaults
            </Button>
            <a href="/" target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
              View home page <ExternalLinkIcon aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </>
        }
      />

      {errorCount > 0 && (
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {errorCount === 1 ? "1 field needs" : `${errorCount} fields need`} attention in:{" "}
          {(Object.keys(errors) as HomeSectionType[]).map((t) => SECTION_META[t].label).join(", ")}.
        </div>
      )}

      <ol className="grid gap-3" aria-label="Home page sections, in page order">
        {sections.map((section, i) => {
          const meta = SECTION_META[section.type];
          const Icon = ICONS[section.type];
          const isOpen = open.has(section.type);
          const sectionErrors = errors[section.type] ?? {};
          const panelId = `section-${section.type}-panel`;
          return (
            <li
              key={section.type}
              className={cn(
                "overflow-hidden rounded-xl border bg-white shadow-xs",
                Object.keys(sectionErrors).length ? "border-destructive/50" : "border-zinc-200",
              )}
            >
              <div className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:p-4">
                <span className="w-6 text-center text-xs font-medium text-zinc-400 tabular-nums" aria-hidden>
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "inline-flex size-10 shrink-0 items-center justify-center rounded-lg",
                    section.enabled ? "bg-accent text-primary" : "bg-zinc-100 text-zinc-400",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <button
                  type="button"
                  onClick={() => toggleOpen(section.type)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="group grid min-w-0 flex-1 rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-sm:basis-[calc(100%-6rem)]"
                >
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className={cn("font-medium", section.enabled ? "text-zinc-900" : "text-zinc-500")}>{meta.label}</span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium",
                        section.enabled ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500",
                      )}
                    >
                      {section.enabled ? <EyeIcon className="size-3" aria-hidden /> : <EyeOffIcon className="size-3" aria-hidden />}
                      {section.enabled ? "Visible" : "Hidden"}
                    </span>
                  </span>
                  <span className="truncate text-sm text-zinc-500">{summary(section) || meta.description}</span>
                </button>
                <div className="ml-auto flex items-center gap-2 max-sm:w-full max-sm:justify-between max-sm:border-t max-sm:border-zinc-100 max-sm:pt-2">
                  <ItemControls
                    index={i}
                    count={sections.length}
                    noun={`section (${meta.label})`}
                    onMove={(from, to) => setSections(moveItem(sections, from, to))}
                  />
                  <Switch
                    checked={section.enabled}
                    onChange={(enabled) => updateSection(i, { ...section, enabled })}
                    label={
                      section.type === "catalog"
                        ? "Show All products on the home page (it stays available at /products)"
                        : `Show ${meta.label} on the home page`
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => toggleOpen(section.type)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    aria-label={`${isOpen ? "Close" : "Edit"} ${meta.label}`}
                  >
                    <ChevronDownIcon className={cn("transition-transform", isOpen && "rotate-180")} aria-hidden />
                  </Button>
                </div>
              </div>
              <div id={panelId} hidden={!isOpen} className="border-t border-zinc-200 bg-white p-4 sm:p-5">
                {isOpen && (
                  <>
                    <p className="mb-4 text-sm text-zinc-500">{meta.description}</p>
                    <SectionEditor section={section} onChange={(next) => updateSection(i, next)} errors={sectionErrors} />
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {dirty && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur"
        >
          <p className="text-sm text-zinc-700">
            <strong className="font-medium">Unsaved changes.</strong> Shoppers won&apos;t see them until you save.
          </p>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Button
              variant="ghost"
              size="lg"
              disabled={saving}
              onClick={() => {
                setDraft(saved);
                setErrors({});
              }}
            >
              Discard
            </Button>
            <Button size="lg" onClick={onSave} disabled={saving}>
              {saving && <Spinner label="Saving" className="size-3.5" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset the home page?"
        description="All sections, their order and content go back to the starting setup. Nothing changes on the store until you save."
        confirmLabel="Reset"
        onConfirm={() => {
          setDraft(DEFAULT_HOME_LAYOUT);
          setErrors({});
          setConfirmReset(false);
        }}
      />
    </div>
  );
}

/** One-line description of a section's current content, shown when collapsed. */
function summary(section: HomeSection): string {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  switch (section.type) {
    case "announcement":
      return section.text ? `“${section.text}”` : "No message yet";
    case "slider":
      return `${plural(section.slides.length, "slide")}${section.autoplay ? ` · changes every ${section.interval}s` : " · manual"}`;
    case "hero":
      return section.heading ? `“${section.heading}”` : "No headline yet";
    case "features":
      return section.items.map((i) => i.title).filter(Boolean).join(" · ") || "No highlights yet";
    case "categories":
      return section.items.length ? section.items.map((i) => i.label || i.category).join(" · ") : "Automatic: biggest categories";
    case "bestsellers":
    case "new_arrivals":
    case "on_sale":
      return `${section.heading || SECTION_META[section.type].label} · up to ${section.limit} products`;
    case "catalog":
      return section.enabled ? "On the home page and at /products" : "Not on the home page · still at /products";
  }
}
