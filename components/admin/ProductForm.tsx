"use client";

import { useState } from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch, type Control, type UseFormRegister, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftIcon, ExternalLinkIcon, ImagePlusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/skeleton";
import { Thumb } from "@/components/admin/Thumb";
import { AdminLoading } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { VariantGenerator } from "@/components/admin/VariantGenerator";
import { attributeOptions, findAttribute, type AttributeOption } from "@/components/admin/attribute-options";
import { useListAttributesQuery } from "@/redux/api/adminApi";
import type { Attribute } from "@/types";
import {
  emptyVariant,
  productFormSchema,
  slugify,
  type ProductFormOutput,
  type ProductFormValues,
} from "@/components/admin/product-form-schema";

type Props = {
  mode: "create" | "edit";
  initial: ProductFormValues;
  /** Resolves with fresh form values to reset to (edit), or nothing (create navigates away). */
  onSubmit: (values: ProductFormOutput) => Promise<ProductFormValues | void>;
  serverError: string | null;
};

const checkboxClass = "size-4 rounded border-input accent-primary";

/** Shared create/edit form. Validation mirrors the server via productInputSchema. */
export function ProductForm({ mode, initial, onSubmit, serverError }: Props) {
  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProductFormValues, unknown, ProductFormOutput>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initial,
  });
  // Existing products keep their slug (URLs may be shared); new ones follow the name until edited.
  const [slugTouched, setSlugTouched] = useState(mode === "edit");

  const images = useFieldArray({ control, name: "images" });
  const specs = useFieldArray({ control, name: "specifications" });
  const sizeChart = useFieldArray({ control, name: "sizeChart" });
  const variants = useFieldArray({ control, name: "variants", keyName: "key" });
  const hasSizeChart = useWatch({ control, name: "hasSizeChart" });
  const imageValues = useWatch({ control, name: "images" });
  const [brand, category, subcategory, slug, variantValues] = useWatch({
    control,
    name: ["brand", "category", "subcategory", "slug", "variants"],
  });
  const { data: attributes, isLoading: attributesLoading } = useListAttributesQuery();
  const categoryAttr = findAttribute(attributes, "category", category);
  const brandOptions = attributeOptions(attributes, "brand", brand);
  const categoryOptions = attributeOptions(attributes, "category", category);
  const subcategoryOptions = attributeOptions(attributes, "subcategory", subcategory, categoryAttr?.id ?? null);
  const colorOptions = attributeOptions(attributes, "color", null);
  const sizeOptions = attributeOptions(attributes, "size", null);
  const categoryField = register("category", {
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      // A subcategory only makes sense under its own category.
      const nextCat = findAttribute(attributes, "category", e.target.value);
      const current = getValues("subcategory");
      const stillValid = attributes?.some(
        (a) => a.type === "subcategory" && a.parentId === nextCat?.id && a.name.toLowerCase() === current.toLowerCase(),
      );
      if (current && !stillValid) setValue("subcategory", "", { shouldDirty: true });
    },
  });

  /** Uploaded images fill the first empty URL row, otherwise append a new one. */
  const addUploadedImage = (url: string) => {
    const rows = getValues("images");
    const empty = rows.findIndex((r) => !r.url.trim());
    if (empty !== -1) setValue(`images.${empty}.url`, url, { shouldDirty: true, shouldValidate: true });
    else images.append({ url, alt: getValues("name") });
  };

  const nameField = register("name", {
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!slugTouched) setValue("slug", slugify(e.target.value), { shouldValidate: false });
    },
  });
  const slugField = register("slug", { onChange: () => setSlugTouched(true) });

  const submit = handleSubmit(async (values) => {
    const next = await onSubmit(values);
    if (next) reset(next);
  });

  const variantsError = errors.variants?.message ?? errors.variants?.root?.message;

  // Selects are uncontrolled; render them only once their options exist so
  // saved values (brand, colours, …) are selected rather than the placeholder.
  if (attributesLoading) return <AdminLoading label="Loading attributes" />;

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <div className="grid gap-2">
        <Link
          href="/admin/products"
          className="inline-flex w-fit items-center gap-1 rounded-md text-sm text-zinc-500 outline-none hover:text-zinc-900 max-lg:-my-2 max-lg:py-2 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeftIcon className="size-4" aria-hidden /> Products
        </Link>
        <AdminPageHeader
          title={mode === "create" ? "New product" : "Edit product"}
          description={
            <Link href="/admin/attributes" target="_blank" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline max-lg:py-2">
              Manage attributes <ExternalLinkIcon className="size-3.5" aria-hidden />
            </Link>
          }
          actions={
            <Button type="submit" size="lg" className="min-w-32" disabled={isSubmitting || (mode === "edit" && !isDirty)}>
              {isSubmitting ? <Spinner label="Saving" /> : mode === "create" ? "Create product" : "Save changes"}
            </Button>
          }
        />
      </div>

      {serverError && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {serverError}
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Basics</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="name" error={errors.name?.message} className="sm:col-span-2">
                <Input id="name" aria-invalid={!!errors.name} {...nameField} />
              </Field>
              <Field label="Slug" htmlFor="slug" error={errors.slug?.message} hint="Used in the product URL." className="sm:col-span-2">
                <Input id="slug" aria-invalid={!!errors.slug} {...slugField} />
              </Field>
              <AttributeField
                label="Brand"
                id="brand"
                error={errors.brand?.message}
                options={brandOptions}
                loading={attributesLoading}
                placeholder="Select a brand"
                register={register("brand")}
              />
              <AttributeField
                label="Category"
                id="category"
                error={errors.category?.message}
                options={categoryOptions}
                loading={attributesLoading}
                placeholder="Select a category"
                register={categoryField}
              />
              <AttributeField
                label="Subcategory"
                id="subcategory"
                error={errors.subcategory?.message}
                options={subcategoryOptions}
                loading={attributesLoading}
                placeholder={category ? (subcategoryOptions.length ? "None" : "No subcategories for this category") : "Choose a category first"}
                allowEmpty
                disabled={!category}
                register={register("subcategory")}
              />
              <Field label="Tags" htmlFor="tags" error={errors.tags?.message} hint="Comma-separated">
                <Input id="tags" placeholder="cotton, summer, casual" {...register("tags")} />
              </Field>
              <Field label="Description" htmlFor="description" error={errors.description?.message} className="sm:col-span-2">
                <Textarea id="description" rows={5} {...register("description")} />
              </Field>
              <Field label="Shipping info" htmlFor="shippingInfo" error={errors.shippingInfo?.message} hint="Optional" className="sm:col-span-2">
                <Textarea id="shippingInfo" rows={2} {...register("shippingInfo")} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Images</CardTitle>
              <p className="text-sm text-muted-foreground">The first image is the main product photo.</p>
            </CardHeader>
            <CardContent className="grid gap-3">
              {images.fields.map((field, i) => (
                <div key={field.id} className="flex items-start gap-3">
                  <Thumb src={imageValues?.[i]?.url} alt="" className="mt-0.5 size-14" />
                  <div className="grid flex-1 gap-2 sm:grid-cols-[2fr_1fr]">
                    <Field label={`Image ${i + 1} URL`} htmlFor={`images.${i}.url`} error={errors.images?.[i]?.url?.message}>
                      <Input id={`images.${i}.url`} type="url" placeholder="https://images.unsplash.com/..." {...register(`images.${i}.url`)} />
                    </Field>
                    <Field label="Alt text" htmlFor={`images.${i}.alt`} error={errors.images?.[i]?.alt?.message}>
                      <Input id={`images.${i}.alt`} {...register(`images.${i}.alt`)} />
                    </Field>
                  </div>
                  <RemoveButton label={`Remove image ${i + 1}`} onClick={() => images.remove(i)} />
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <ImageUploadButton kind="products" onUploaded={addUploadedImage} disabled={images.fields.length >= 12} />
                <AddButton onClick={() => images.append({ url: "", alt: "" })} disabled={images.fields.length >= 12}>
                  <ImagePlusIcon aria-hidden /> Add by URL
                </AddButton>
              </div>
              <p className="text-xs text-muted-foreground">JPG, PNG, WebP or AVIF up to 10 MB. You can also drop files on the upload button.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Variants</CardTitle>
              <p className="text-sm text-muted-foreground">
                Prices in taka. Set an original price to show the variant on sale. Removed variants are deactivated, not deleted.
              </p>
            </CardHeader>
            <CardContent className="grid gap-4">
              <VariantGenerator
                colors={colorOptions}
                sizes={sizeOptions}
                skuPrefix={(slug ?? "").split("-").slice(0, 2).join("-").toUpperCase()}
                existing={variantValues ?? []}
                onGenerate={(generated) => {
                  // Replace the untouched starter row instead of leaving a blank variant behind.
                  const rows = getValues("variants");
                  if (rows.length === 1 && !rows[0]!.id && !rows[0]!.sku && !rows[0]!.color && !rows[0]!.size && !rows[0]!.price) {
                    variants.remove(0);
                  }
                  variants.append(generated);
                }}
              />
              {variantsError && (
                <p role="alert" className="text-sm text-destructive">
                  {variantsError}
                </p>
              )}
              {variants.fields.map((field, i) => (
                <VariantEditor
                  key={field.key}
                  index={i}
                  control={control}
                  register={register}
                  errors={errors}
                  isExisting={Boolean(field.id)}
                  attributes={attributes}
                  attributesLoading={attributesLoading}
                  onRemove={() => variants.remove(i)}
                />
              ))}
              <AddButton onClick={() => variants.append(emptyVariant())} disabled={variants.fields.length >= 100}>
                <PlusIcon aria-hidden /> Add variant
              </AddButton>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Specifications</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {specs.fields.map((field, i) => (
                <div key={field.id} className="flex items-start gap-3">
                  <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_2fr]">
                    <Field label="Label" htmlFor={`specifications.${i}.label`} error={errors.specifications?.[i]?.label?.message}>
                      <Input id={`specifications.${i}.label`} placeholder="Material" {...register(`specifications.${i}.label`)} />
                    </Field>
                    <Field label="Value" htmlFor={`specifications.${i}.value`} error={errors.specifications?.[i]?.value?.message}>
                      <Input id={`specifications.${i}.value`} placeholder="100% cotton" {...register(`specifications.${i}.value`)} />
                    </Field>
                  </div>
                  <RemoveButton label={`Remove specification ${i + 1}`} onClick={() => specs.remove(i)} />
                </div>
              ))}
              <AddButton onClick={() => specs.append({ label: "", value: "" })} disabled={specs.fields.length >= 30}>
                <PlusIcon aria-hidden /> Add specification
              </AddButton>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Size chart</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <label className="flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" className={checkboxClass} {...register("hasSizeChart")} />
                This product has a size chart
              </label>
              {hasSizeChart && (
                <>
                  {sizeChart.fields.map((field, i) => (
                    <div key={field.id} className="flex items-start gap-3">
                      <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_3fr]">
                        <Field label="Size" htmlFor={`sizeChart.${i}.size`} error={errors.sizeChart?.[i]?.size?.message}>
                          <Input id={`sizeChart.${i}.size`} placeholder="M" {...register(`sizeChart.${i}.size`)} />
                        </Field>
                        <Field
                          label="Measurements"
                          htmlFor={`sizeChart.${i}.measurements`}
                          error={errors.sizeChart?.[i]?.measurements?.message}
                        >
                          <Input
                            id={`sizeChart.${i}.measurements`}
                            placeholder="Chest 40 in · Length 28 in"
                            {...register(`sizeChart.${i}.measurements`)}
                          />
                        </Field>
                      </div>
                      <RemoveButton label={`Remove size row ${i + 1}`} onClick={() => sizeChart.remove(i)} />
                    </div>
                  ))}
                  <AddButton onClick={() => sizeChart.append({ size: "", measurements: "" })} disabled={sizeChart.fields.length >= 20}>
                    <PlusIcon aria-hidden /> Add size row
                  </AddButton>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Visibility</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <label className="flex min-h-10 items-start gap-2 text-sm">
                <input type="checkbox" className={`${checkboxClass} mt-0.5`} {...register("isActive")} />
                <span>
                  <span className="font-medium">Published</span>
                  <span className="block text-xs text-muted-foreground">Visible in the storefront.</span>
                </span>
              </label>
              <label className="flex min-h-10 items-start gap-2 text-sm">
                <input type="checkbox" className={`${checkboxClass} mt-0.5`} {...register("isBestseller")} />
                <span>
                  <span className="font-medium">Bestseller</span>
                  <span className="block text-xs text-muted-foreground">Shows the bestseller badge.</span>
                </span>
              </label>
              <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting || (mode === "edit" && !isDirty)}>
                {isSubmitting ? <Spinner label="Saving" /> : mode === "create" ? "Create product" : "Save changes"}
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* The editor is long on small screens: keep Save within reach once there's something to save. */}
      {isDirty && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur xl:hidden"
        >
          <p className="text-sm font-medium text-zinc-700">Unsaved changes</p>
          <Button type="submit" size="lg" className="shrink-0" disabled={isSubmitting}>
            {isSubmitting ? <Spinner label="Saving" /> : mode === "create" ? "Create product" : "Save changes"}
          </Button>
        </div>
      )}
    </form>
  );
}

function VariantEditor({
  index,
  control,
  register,
  errors,
  isExisting,
  attributes,
  attributesLoading,
  onRemove,
}: {
  index: number;
  attributes: Attribute[] | undefined;
  attributesLoading: boolean;
  control: Control<ProductFormValues, unknown, ProductFormOutput>;
  register: UseFormRegister<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
  isExisting: boolean;
  onRemove: () => void;
}) {
  const vImages = useFieldArray({ control, name: `variants.${index}.images` });
  const imageValues = useWatch({ control, name: `variants.${index}.images` });
  const e = errors.variants?.[index];
  const p = `variants.${index}` as const;
  const [showImages, setShowImages] = useState(vImages.fields.length > 0);
  const [color, size] = useWatch({ control, name: [`variants.${index}.color`, `variants.${index}.size`] });
  const colorOptions = attributeOptions(attributes, "color", color);
  const sizeOptions = attributeOptions(attributes, "size", size);
  const swatch = color ? { name: color, hex: colorOptions.find((o) => o.value === color)?.hex ?? null } : null;

  return (
    <fieldset className="grid gap-3 rounded-xl border border-border p-4">
      <legend className="px-1 text-sm font-semibold">
        Variant {index + 1}
        {isExisting && <span className="ml-2 text-xs font-normal text-muted-foreground">(saved)</span>}
      </legend>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="SKU" htmlFor={`${p}.sku`} error={e?.sku?.message}>
          <Input id={`${p}.sku`} className="font-mono uppercase" aria-invalid={!!e?.sku} {...register(`${p}.sku`)} />
        </Field>
        <AttributeField
          label="Colour"
          id={`${p}.color`}
          error={e?.color?.message}
          options={colorOptions}
          loading={attributesLoading}
          placeholder="No colour"
          allowEmpty
          swatch={swatch}
          register={register(`${p}.color`)}
        />
        <AttributeField
          label="Size"
          id={`${p}.size`}
          error={e?.size?.message}
          options={sizeOptions}
          loading={attributesLoading}
          placeholder="No size"
          allowEmpty
          register={register(`${p}.size`)}
        />
        <Field label="Price (৳)" htmlFor={`${p}.price`} error={e?.price?.message}>
          <Input id={`${p}.price`} inputMode="decimal" className="tabular-nums" aria-invalid={!!e?.price} {...register(`${p}.price`)} />
        </Field>
        <Field label="Original price (৳)" htmlFor={`${p}.compareAtPrice`} error={e?.compareAtPrice?.message} hint="Optional — for sales">
          <Input
            id={`${p}.compareAtPrice`}
            inputMode="decimal"
            className="tabular-nums"
            aria-invalid={!!e?.compareAtPrice}
            {...register(`${p}.compareAtPrice`)}
          />
        </Field>
        <Field label="Stock" htmlFor={`${p}.stock`} error={e?.stock?.message}>
          <Input id={`${p}.stock`} inputMode="numeric" className="tabular-nums" aria-invalid={!!e?.stock} {...register(`${p}.stock`)} />
        </Field>
      </div>

      {showImages && (
        <div className="grid gap-2">
          <Label>Variant images</Label>
          {vImages.fields.map((field, j) => (
            <div key={field.id} className="flex items-start gap-3">
              <Thumb src={imageValues?.[j]?.url} alt="" className="mt-0.5 size-10" />
              <div className="grid flex-1 gap-2 sm:grid-cols-[2fr_1fr]">
                <Input
                  type="url"
                  aria-label={`Variant ${index + 1} image ${j + 1} URL`}
                  aria-invalid={!!e?.images?.[j]?.url}
                  placeholder="https://..."
                  {...register(`${p}.images.${j}.url`)}
                />
                <Input aria-label={`Variant ${index + 1} image ${j + 1} alt text`} placeholder="Alt text" {...register(`${p}.images.${j}.alt`)} />
              </div>
              <RemoveButton label={`Remove variant image ${j + 1}`} onClick={() => vImages.remove(j)} />
            </div>
          ))}
          {e?.images?.some?.((x) => x?.url) && (
            <p role="alert" className="text-xs text-destructive">
              Enter valid image URLs.
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" className={checkboxClass} {...register(`${p}.isActive`)} />
            Active
          </label>
          <ImageUploadButton
            kind="variants"
            size="sm"
            label="Upload variant image"
            disabled={vImages.fields.length >= 10}
            onUploaded={(url) => {
              setShowImages(true);
              vImages.append({ url, alt: [color, size].filter(Boolean).join(" ") });
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowImages(true);
              vImages.append({ url: "", alt: "" });
            }}
            disabled={vImages.fields.length >= 10}
          >
            <ImagePlusIcon aria-hidden /> By URL
          </Button>
        </div>
        <Button type="button" variant="destructive" size="sm" onClick={onRemove}>
          <Trash2Icon aria-hidden /> Remove variant
        </Button>
      </div>
    </fieldset>
  );
}

function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Button type="button" variant="outline" size="lg" className="justify-self-start" onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon-lg" className="mt-6" onClick={onClick} aria-label={label}>
      <Trash2Icon className="text-muted-foreground" />
    </Button>
  );
}

/** Select bound to react-hook-form, fed by Admin → Attributes. */
function AttributeField({
  label,
  id,
  error,
  options,
  loading,
  placeholder,
  allowEmpty = false,
  disabled,
  swatch,
  register,
}: {
  label: string;
  id: string;
  error?: string;
  options: AttributeOption[];
  loading: boolean;
  placeholder: string;
  allowEmpty?: boolean;
  disabled?: boolean;
  /** Selected colour, shown as a square swatch inside the select. */
  swatch?: { name: string; hex: string | null } | null;
  register: ReturnType<UseFormRegister<ProductFormValues>>;
}) {
  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="relative">
        {swatch && (
          <span className="pointer-events-none absolute top-1/2 left-2.5 flex -translate-y-1/2">
            <ColorSwatch hex={swatch.hex} name={swatch.name} size="sm" />
          </span>
        )}
        <NativeSelect
          id={id}
          aria-invalid={!!error}
          disabled={disabled || loading}
          className={swatch ? "pl-9" : undefined}
          {...register}
        >
          <option value="" disabled={!allowEmpty}>
            {loading ? "Loading…" : placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      </div>
    </Field>
  );
}
