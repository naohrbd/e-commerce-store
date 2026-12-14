"use client";

import { ExternalLinkIcon, PlusIcon, StoreIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FEATURE_ICONS, FEATURE_ICON_LABELS } from "@/lib/home-sections";
import { useGetFacetsQuery } from "@/redux/api/catalogApi";
import type { HomeSection, HomeSectionType } from "@/lib/validation";
import {
  CtaFields,
  type FieldErrors,
  ImageField,
  ItemControls,
  moveItem,
  replaceItem,
  SelectField,
  TextField,
} from "./fields";

type Section<T extends HomeSectionType> = Extract<HomeSection, { type: T }>;
interface EditorProps<T extends HomeSectionType> {
  section: Section<T>;
  onChange: (next: Section<T>) => void;
  errors: FieldErrors;
}

const MAX_SLIDES = 6;
const MAX_FEATURES = 4;
const MAX_CATEGORIES = 8;

/** Content form for one home page section. */
export function SectionEditor({
  section,
  onChange,
  errors,
}: {
  section: HomeSection;
  onChange: (next: HomeSection) => void;
  errors: FieldErrors;
}) {
  switch (section.type) {
    case "announcement":
      return <AnnouncementEditor section={section} onChange={onChange} errors={errors} />;
    case "slider":
      return <SliderEditor section={section} onChange={onChange} errors={errors} />;
    case "hero":
      return <HeroEditor section={section} onChange={onChange} errors={errors} />;
    case "features":
      return <FeaturesEditor section={section} onChange={onChange} errors={errors} />;
    case "categories":
      return <CategoriesEditor section={section} onChange={onChange} errors={errors} />;
    case "bestsellers":
    case "new_arrivals":
    case "on_sale":
      return <ShowcaseEditor section={section} onChange={onChange} errors={errors} />;
    case "catalog":
      return <CatalogEditor section={section} onChange={onChange} errors={errors} />;
  }
}

function AnnouncementEditor({ section, onChange, errors }: EditorProps<"announcement">) {
  return (
    <div className="grid gap-4">
      <TextField
        id="announcement-text"
        label="Message"
        value={section.text}
        maxLength={140}
        onChange={(text) => onChange({ ...section, text })}
        error={errors.text}
        hint="Keep it short: one line on phones. Leave empty to show nothing."
      />
      <CtaFields
        id="announcement-link"
        legend="Link"
        value={section.link}
        onChange={(link) => onChange({ ...section, link })}
        errors={errors}
        path="link"
      />
    </div>
  );
}

const ALIGN_OPTIONS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Centre" },
  { value: "right", label: "Right" },
] as const;

const INTERVAL_OPTIONS = [3, 4, 5, 6, 8, 10, 12, 15].map((s) => ({ value: s, label: `Every ${s} seconds` }));

function SliderEditor({ section, onChange, errors }: EditorProps<"slider">) {
  const slides = section.slides;
  const setSlides = (next: Section<"slider">["slides"]) => onChange({ ...section, slides: next });

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-800">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={section.autoplay}
            onChange={(e) => onChange({ ...section, autoplay: e.target.checked })}
          />
          Play slides automatically
        </label>
        {section.autoplay && (
          <SelectField
            id="slider-interval"
            label="Change slide"
            value={section.interval}
            options={INTERVAL_OPTIONS}
            onChange={(interval) => onChange({ ...section, interval })}
            hint="Pauses while a shopper hovers or uses the controls"
          />
        )}
      </div>

      {errors.slides && <p className="text-sm text-destructive">{errors.slides}</p>}
      {!slides.length && <p className="text-sm text-amber-700">Add at least one slide, or this section won&apos;t show.</p>}

      <ol className="grid gap-4">
        {slides.map((slide, i) => {
          const p = `slides.${i}`;
          const set = (patch: Partial<typeof slide>) => setSlides(replaceItem(slides, i, { ...slide, ...patch }));
          return (
            <li key={slide.id} className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-zinc-800">
                  Slide {i + 1}
                  {slide.heading && <span className="font-normal text-zinc-500">: {slide.heading}</span>}
                </h4>
                <ItemControls
                  index={i}
                  count={slides.length}
                  noun="slide"
                  onMove={(from, to) => setSlides(moveItem(slides, from, to))}
                  onRemove={() => setSlides(slides.filter((_, j) => j !== i))}
                />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <ImageField
                  id={`slide-${slide.id}-image`}
                  label="Image"
                  value={slide.image}
                  onChange={(image) => set({ image })}
                  error={errors[`${p}.image`]}
                  hint="Wide photo, at least 1800 × 800 px"
                />
                <TextField
                  id={`slide-${slide.id}-alt`}
                  label="Image description"
                  value={slide.alt}
                  maxLength={160}
                  onChange={(alt) => set({ alt })}
                  hint="For screen readers, e.g. “Woman in a linen dress”"
                />
                <TextField
                  id={`slide-${slide.id}-eyebrow`}
                  label="Small label"
                  value={slide.eyebrow}
                  maxLength={40}
                  placeholder="New season"
                  onChange={(eyebrow) => set({ eyebrow })}
                />
                <TextField
                  id={`slide-${slide.id}-heading`}
                  label="Heading"
                  value={slide.heading}
                  maxLength={80}
                  onChange={(heading) => set({ heading })}
                  error={errors[`${p}.heading`]}
                />
                <TextField
                  id={`slide-${slide.id}-text`}
                  label="Text"
                  value={slide.text}
                  maxLength={200}
                  multiline
                  onChange={(text) => set({ text })}
                  className="lg:col-span-2"
                />
                <div className="lg:col-span-2">
                  <CtaFields
                    id={`slide-${slide.id}-cta`}
                    legend="Button"
                    value={slide.cta}
                    onChange={(cta) => set({ cta })}
                    errors={errors}
                    path={`${p}.cta`}
                  />
                </div>
                <SelectField
                  id={`slide-${slide.id}-align`}
                  label="Text position"
                  value={slide.align}
                  options={ALIGN_OPTIONS}
                  onChange={(align) => set({ align })}
                />
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={slides.length >= MAX_SLIDES}
          onClick={() =>
            setSlides([
              ...slides,
              {
                id: `slide-${Date.now().toString(36)}`,
                image: "",
                alt: "",
                eyebrow: "",
                heading: "",
                text: "",
                cta: { label: "", href: "" },
                align: "left",
              },
            ])
          }
        >
          <PlusIcon aria-hidden /> Add slide
        </Button>
        <span className="ml-3 text-xs text-zinc-500">
          {slides.length} of {MAX_SLIDES}
        </span>
      </div>
    </div>
  );
}

const LAYOUT_OPTIONS = [
  { value: "split", label: "Text beside the image" },
  { value: "overlay", label: "Text on top of the image" },
] as const;

function HeroEditor({ section, onChange, errors }: EditorProps<"hero">) {
  const set = (patch: Partial<Section<"hero">>) => onChange({ ...section, ...patch });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TextField id="hero-eyebrow" label="Small label" value={section.eyebrow} maxLength={40} onChange={(eyebrow) => set({ eyebrow })} />
      <TextField
        id="hero-heading"
        label="Headline"
        value={section.heading}
        maxLength={90}
        onChange={(heading) => set({ heading })}
        error={errors.heading}
      />
      <TextField
        id="hero-text"
        label="Text"
        value={section.text}
        maxLength={240}
        multiline
        onChange={(text) => set({ text })}
        className="lg:col-span-2"
      />
      <div className="lg:col-span-2">
        <CtaFields id="hero-primary" legend="Main button" value={section.primary} onChange={(primary) => set({ primary })} errors={errors} path="primary" />
      </div>
      <div className="lg:col-span-2">
        <CtaFields
          id="hero-secondary"
          legend="Second button"
          value={section.secondary}
          onChange={(secondary) => set({ secondary })}
          errors={errors}
          path="secondary"
        />
      </div>
      <ImageField
        id="hero-image"
        label="Image"
        value={section.image}
        onChange={(image) => set({ image })}
        error={errors.image}
        optional
        hint="Optional. Without an image the banner shows text only."
      />
      <div className="grid content-start gap-4">
        <TextField id="hero-alt" label="Image description" value={section.alt} maxLength={160} onChange={(alt) => set({ alt })} />
        <SelectField id="hero-layout" label="Layout" value={section.layout} options={LAYOUT_OPTIONS} onChange={(layout) => set({ layout })} />
      </div>
    </div>
  );
}

const ICON_OPTIONS = FEATURE_ICONS.map((icon) => ({ value: icon, label: FEATURE_ICON_LABELS[icon] }));

function FeaturesEditor({ section, onChange, errors }: EditorProps<"features">) {
  const items = section.items;
  const setItems = (next: Section<"features">["items"]) => onChange({ ...section, items: next });
  return (
    <div className="grid gap-4">
      {!items.length && <p className="text-sm text-amber-700">Add at least one highlight, or this section won&apos;t show.</p>}
      <ol className="grid gap-3">
        {items.map((item, i) => {
          const set = (patch: Partial<typeof item>) => setItems(replaceItem(items, i, { ...item, ...patch }));
          return (
            <li key={i} className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 sm:grid-cols-[10rem_1fr_1.4fr_auto] sm:items-start">
              <SelectField id={`feature-${i}-icon`} label="Icon" value={item.icon} options={ICON_OPTIONS} onChange={(icon) => set({ icon })} />
              <TextField
                id={`feature-${i}-title`}
                label="Title"
                value={item.title}
                maxLength={40}
                onChange={(title) => set({ title })}
                error={errors[`items.${i}.title`]}
              />
              <TextField id={`feature-${i}-text`} label="Text" value={item.text} maxLength={100} onChange={(text) => set({ text })} />
              <div className="sm:pt-6">
                <ItemControls
                  index={i}
                  count={items.length}
                  noun="highlight"
                  onMove={(from, to) => setItems(moveItem(items, from, to))}
                  onRemove={() => setItems(items.filter((_, j) => j !== i))}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={items.length >= MAX_FEATURES}
          onClick={() => setItems([...items, { icon: "star", title: "", text: "" }])}
        >
          <PlusIcon aria-hidden /> Add highlight
        </Button>
      </div>
    </div>
  );
}

function CategoriesEditor({ section, onChange, errors }: EditorProps<"categories">) {
  const facets = useGetFacetsQuery();
  const categories = facets.data?.categories.map((c) => c.name) ?? [];
  const items = section.items;
  const setItems = (next: Section<"categories">["items"]) => onChange({ ...section, items: next });
  const unused = categories.filter((c) => !items.some((it) => it.category === c));

  return (
    <div className="grid gap-5">
      <TitlesFields section={section} onChange={onChange} errors={errors} />
      <div className="rounded-lg border border-dashed border-zinc-300 p-3 text-sm text-zinc-600">
        {items.length ? (
          <>Showing the categories below, in this order.</>
        ) : (
          <>
            <strong className="font-medium text-zinc-800">Automatic:</strong> your 6 biggest categories show, each with a photo
            of its most popular product. Add categories to choose them yourself.
          </>
        )}
      </div>
      <ol className="grid gap-3">
        {items.map((item, i) => {
          const set = (patch: Partial<typeof item>) => setItems(replaceItem(items, i, { ...item, ...patch }));
          const options = [item.category, ...unused].filter(Boolean).map((c) => ({ value: c, label: c }));
          if (item.category && !categories.includes(item.category) && facets.data) {
            options[0] = { value: item.category, label: `${item.category} (no products)` };
          }
          return (
            <li key={i} className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 lg:grid-cols-[1fr_1fr_auto]">
              <div className="grid content-start gap-3">
                <SelectField id={`category-${i}-name`} label="Category" value={item.category} options={options} onChange={(category) => set({ category })} />
                <TextField
                  id={`category-${i}-label`}
                  label="Tile label"
                  value={item.label}
                  maxLength={40}
                  placeholder={item.category}
                  onChange={(label) => set({ label })}
                  hint="Optional. Defaults to the category name."
                />
              </div>
              <ImageField
                id={`category-${i}-image`}
                label="Tile image"
                value={item.image}
                onChange={(image) => set({ image })}
                error={errors[`items.${i}.image`]}
                optional
                hint="Optional. Portrait photos work best."
              />
              <div className="lg:pt-6">
                <ItemControls
                  index={i}
                  count={items.length}
                  noun="category"
                  onMove={(from, to) => setItems(moveItem(items, from, to))}
                  onRemove={() => setItems(items.filter((_, j) => j !== i))}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={items.length >= MAX_CATEGORIES || !unused.length}
          onClick={() => setItems([...items, { category: unused[0]!, label: "", image: "" }])}
        >
          <PlusIcon aria-hidden /> Add category
        </Button>
        {facets.isLoading && <span className="ml-3 text-xs text-zinc-500">Loading categories…</span>}
      </div>
    </div>
  );
}

function CatalogEditor({ section, onChange, errors }: EditorProps<"catalog">) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
        <StoreIcon className="size-4 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1">
          {section.enabled ? (
            <>Shown on the home page and at <strong className="font-medium text-zinc-800">/products</strong>.</>
          ) : (
            <>
              Hidden from the home page. It&apos;s still available at <strong className="font-medium text-zinc-800">/products</strong>.
            </>
          )}{" "}
          Search, category tiles and &ldquo;View all&rdquo; links always go there.
        </p>
        <a
          href="/products"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Open /products <ExternalLinkIcon className="size-3.5" aria-hidden />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
      <TitlesFields section={section} onChange={onChange} errors={errors} />
      <p className="text-xs text-zinc-500">The heading and text are used on both the home page and /products.</p>
    </div>
  );
}

const LIMIT_OPTIONS = [4, 6, 8, 10, 12].map((n) => ({ value: n, label: `${n} products` }));

function ShowcaseEditor({ section, onChange, errors }: EditorProps<"bestsellers" | "new_arrivals" | "on_sale">) {
  return (
    <div className="grid gap-4">
      <TitlesFields section={section} onChange={onChange} errors={errors} />
      <SelectField
        id={`${section.type}-limit`}
        label="How many to show"
        value={section.limit}
        options={LIMIT_OPTIONS}
        onChange={(limit) => onChange({ ...section, limit })}
        hint="Only in-stock products are shown. The row hides itself when there are none."
      />
    </div>
  );
}

function TitlesFields<S extends Extract<HomeSection, { heading: string; subheading: string }>>({
  section,
  onChange,
  errors,
}: {
  section: S;
  onChange: (next: S) => void;
  errors: FieldErrors;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        id={`${section.type}-heading`}
        label="Heading"
        value={section.heading}
        maxLength={70}
        onChange={(heading) => onChange({ ...section, heading })}
        error={errors.heading}
      />
      <TextField
        id={`${section.type}-subheading`}
        label="Subheading"
        value={section.subheading}
        maxLength={160}
        onChange={(subheading) => onChange({ ...section, subheading })}
        hint="Optional"
      />
    </div>
  );
}
