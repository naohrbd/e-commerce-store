"use client";

import { ArrowDownIcon, ArrowUpIcon, Trash2Icon, XIcon } from "lucide-react";
import { Thumb } from "@/components/admin/Thumb";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Errors for one section, keyed by the field path inside it (e.g. "slides.0.image"). */
export type FieldErrors = Record<string, string>;

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  maxLength,
  multiline,
  placeholder,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  maxLength: number;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const common = {
    id,
    value,
    maxLength,
    placeholder,
    "aria-invalid": !!error || undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} className={className}>
      {multiline ? (
        <Textarea rows={3} {...common} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input {...common} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}

/** Button text + link (a site path like /?category=Men, or an https URL). */
export function CtaFields({
  id,
  legend,
  value,
  onChange,
  errors,
  path,
}: {
  id: string;
  legend: string;
  value: { label: string; href: string };
  onChange: (value: { label: string; href: string }) => void;
  errors: FieldErrors;
  path: string;
}) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="sr-only">{legend}</legend>
      <TextField
        id={`${id}-label`}
        label={`${legend} text`}
        value={value.label}
        maxLength={30}
        placeholder="e.g. Shop now"
        onChange={(label) => onChange({ ...value, label })}
        error={errors[`${path}.label`]}
        hint="Leave empty for no button"
      />
      <TextField
        id={`${id}-href`}
        label={`${legend} link`}
        value={value.href}
        maxLength={300}
        placeholder="/products?category=Women"
        onChange={(href) => onChange({ ...value, href })}
        error={errors[`${path}.href`]}
        hint="A page on this site (starts with /) or an https:// link"
      />
    </fieldset>
  );
}

/** Image picker: upload to Cloudinary or paste a URL, with a preview. */
export function ImageField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
  error?: string;
  hint?: string;
  optional?: boolean;
}) {
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <div className="flex items-start gap-3">
        <Thumb src={value || undefined} alt="" className="size-20 border border-zinc-200" />
        <div className="grid min-w-0 flex-1 gap-2">
          <Input
            id={id}
            value={value}
            maxLength={500}
            placeholder="https://res.cloudinary.com/…"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => onChange(e.target.value.trim())}
          />
          <div className="flex flex-wrap gap-2">
            <ImageUploadButton
              kind="content"
              multiple={false}
              size="sm"
              label={value ? "Replace image" : "Upload image"}
              onUploaded={(url) => onChange(url)}
            />
            {optional && value && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
                <XIcon aria-hidden /> Remove
              </Button>
            )}
          </div>
        </div>
      </div>
    </Field>
  );
}

export function SelectField<T extends string | number>({
  id,
  label,
  value,
  options,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <select
        id={id}
        value={String(value)}
        onChange={(e) => {
          const picked = options.find((o) => String(o.value) === e.target.value);
          if (picked) onChange(picked.value);
        }}
        className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Accessible on/off switch. */
export function Switch({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        checked ? "bg-primary" : "bg-zinc-300",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-block size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
          checked ? "translate-x-5.5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

/** Move up / move down / remove controls for an item in a list. */
export function ItemControls({
  index,
  count,
  noun,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  noun: string;
  onMove: (from: number, to: number) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
        aria-label={`Move ${noun} ${index + 1} up`}
      >
        <ArrowUpIcon aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
        aria-label={`Move ${noun} ${index + 1} down`}
      >
        <ArrowDownIcon aria-hidden />
      </Button>
      {onRemove && (
        <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${noun} ${index + 1}`}>
          <Trash2Icon aria-hidden className="text-destructive" />
        </Button>
      )}
    </div>
  );
}

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

export function replaceItem<T>(list: readonly T[], index: number, item: T): T[] {
  return list.map((x, i) => (i === index ? item : x));
}
