"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  DownloadIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/skeleton";
import { AdminError, AdminLoading, ConfirmModal, EmptyState } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import {
  useCreateAttributeMutation,
  useDeleteAttributeMutation,
  useImportAttributesMutation,
  useListAttributesQuery,
  useUpdateAttributeMutation,
} from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { cn } from "@/lib/utils";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import type { Attribute, AttributeType } from "@/types";

const TABS = [
  { type: "brand", label: "Brands", singular: "brand" },
  { type: "category", label: "Categories", singular: "category" },
  { type: "color", label: "Colours", singular: "colour" },
  { type: "size", label: "Sizes", singular: "size" },
] as const satisfies readonly { type: AttributeType; label: string; singular: string }[];
type TabType = (typeof TABS)[number]["type"];

const SINGULAR: Record<AttributeType, string> = {
  brand: "brand",
  category: "category",
  subcategory: "subcategory",
  color: "colour",
  size: "size",
};

const usageLabel = (a: Attribute) =>
  `${a.usageCount} ${a.type === "color" || a.type === "size" ? "variant" : "product"}${a.usageCount === 1 ? "" : "s"}`;

/** Admin → Attributes: the vocabulary product editors pick from. */
export function AttributesAdmin() {
  const { data, error, isLoading, refetch } = useListAttributesQuery();
  const [importAttributes, importState] = useImportAttributesMutation();
  const dispatch = useAppDispatch();
  const [tab, setTab] = useState<TabType>("brand");
  const [editing, setEditing] = useState<EditorState | null>(null);
  const [deleting, setDeleting] = useState<Attribute | null>(null);

  const byType = useMemo(() => {
    const map = new Map<AttributeType, Attribute[]>();
    for (const a of data ?? []) map.set(a.type, [...(map.get(a.type) ?? []), a]);
    return map;
  }, [data]);

  async function runImport() {
    try {
      const { created } = await importAttributes().unwrap();
      dispatch(
        toastAdded({
          kind: "success",
          title: created ? `Imported ${created} attribute${created === 1 ? "" : "s"}` : "Everything is already imported",
        }),
      );
    } catch {
      /* toasted globally */
    }
  }

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.type === tab);
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const t = TABS[(next + TABS.length) % TABS.length]!;
    setTab(t.type);
    document.getElementById(`attr-tab-${t.type}`)?.focus();
  };

  const current = TABS.find((t) => t.type === tab)!;

  return (
    <div className="grid gap-5">
      <AdminPageHeader
        title="Attributes"
        description="Brands, categories, colours and sizes that products and variants are built from."
        actions={
          <Button variant="outline" size="lg" onClick={runImport} disabled={importState.isLoading}>
            {importState.isLoading ? <Spinner label="Importing" /> : <DownloadIcon aria-hidden />}
            Import from products
          </Button>
        }
      />

      <div role="tablist" aria-label="Attribute type" className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-xs" onKeyDown={onTabKey}>
        {TABS.map((t) => {
          const count = t.type === "category" ? (byType.get("category")?.length ?? 0) : (byType.get(t.type)?.length ?? 0);
          return (
            <button
              key={t.type}
              id={`attr-tab-${t.type}`}
              role="tab"
              type="button"
              aria-selected={tab === t.type}
              aria-controls={`attr-panel-${t.type}`}
              tabIndex={tab === t.type ? 0 : -1}
              onClick={() => setTab(t.type)}
              className={cn(
                "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                tab === t.type ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
              )}
            >
              {t.label}
              {data && <span className="tabular-nums opacity-70">{count}</span>}
            </button>
          );
        })}
      </div>

      <section id={`attr-panel-${tab}`} role="tabpanel" aria-labelledby={`attr-tab-${tab}`} className="grid gap-4">
        {isLoading ? (
          <AdminLoading label="Loading attributes" />
        ) : error ? (
          <AdminError error={error} onRetry={refetch} />
        ) : (
          <>
            <div className="flex justify-end">
              <Button size="lg" onClick={() => setEditing({ mode: "create", type: tab, parentId: null })}>
                <PlusIcon aria-hidden /> Add {current.singular}
              </Button>
            </div>
            {tab === "category" ? (
              <CategoryTree
                categories={byType.get("category") ?? []}
                subcategories={byType.get("subcategory") ?? []}
                onEdit={(a) => setEditing({ mode: "edit", attribute: a })}
                onDelete={setDeleting}
                onAddSub={(parentId) => setEditing({ mode: "create", type: "subcategory", parentId })}
              />
            ) : (
              <AttributeTable
                type={tab}
                items={byType.get(tab) ?? []}
                onEdit={(a) => setEditing({ mode: "edit", attribute: a })}
                onDelete={setDeleting}
              />
            )}
          </>
        )}
      </section>

      {editing && <AttributeEditor state={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteAttribute attribute={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}

// ------------------------------------------------------------------ lists

function StatusBadge({ active }: { active: boolean }) {
  return active ? <Badge variant="success">Active</Badge> : <Badge variant="secondary">Inactive</Badge>;
}

function RowActions({ attribute, onEdit, onDelete }: { attribute: Attribute; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon-lg" aria-label={`Edit ${attribute.name}`} onClick={onEdit}>
        <PencilIcon />
      </Button>
      <Button variant="ghost" size="icon-lg" aria-label={`Delete ${attribute.name}`} onClick={onDelete}>
        <Trash2Icon className="text-muted-foreground" />
      </Button>
    </div>
  );
}

function AttributeTable({
  type,
  items,
  onEdit,
  onDelete,
}: {
  type: Exclude<TabType, "category">;
  items: Attribute[];
  onEdit: (a: Attribute) => void;
  onDelete: (a: Attribute) => void;
}) {
  const [update] = useUpdateAttributeMutation();
  const [moving, setMoving] = useState(false);

  if (items.length === 0) {
    return (
      <EmptyState title={`No ${SINGULAR[type]}s yet`}>
        Add one, or use “Import from products” to pick up values already in your catalog.
      </EmptyState>
    );
  }

  /** Reorders sizes by renumbering in steps of 10 and saving only the rows that changed. */
  async function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const order = [...items];
    [order[index], order[target]] = [order[target]!, order[index]!];
    setMoving(true);
    try {
      await Promise.all(
        order
          .map((a, i) => ({ a, sortOrder: (i + 1) * 10 }))
          .filter(({ a, sortOrder }) => a.sortOrder !== sortOrder)
          .map(({ a, sortOrder }) => update({ id: a.id, body: { sortOrder } }).unwrap()),
      );
    } catch {
      /* toasted globally */
    } finally {
      setMoving(false);
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs">
      <table className="stack-table w-full text-sm xl:min-w-[36rem]">
        <thead className="border-b border-border text-left text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {type === "size" && <th scope="col" className="w-24 px-4 py-3 font-medium">Order</th>}
            <th scope="col" className="px-4 py-3 font-medium">Name</th>
            {type === "color" && <th scope="col" className="px-4 py-3 font-medium">Swatch</th>}
            <th scope="col" className="px-4 py-3 font-medium">Used by</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((a, i) => (
            <tr key={a.id} className={cn(!a.isActive && "text-muted-foreground")}>
              {type === "size" && (
                <td data-label="Order" className="px-4 py-2">
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`Move ${a.name} up`} disabled={moving || i === 0} onClick={() => move(i, -1)}>
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${a.name} down`}
                      disabled={moving || i === items.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDownIcon />
                    </Button>
                  </div>
                </td>
              )}
              <td className="px-4 py-3 font-medium">{a.name}</td>
              {type === "color" && (
                <td data-label="Swatch" className="px-4 py-3">
                  <span className="inline-flex items-center gap-2">
                    <ColorSwatch hex={a.hex} name={a.name} size="md" />
                    <span className="font-mono text-xs text-muted-foreground">{a.hex ?? "none"}</span>
                  </span>
                </td>
              )}
              <td data-label="Used by" className="px-4 py-3 tabular-nums">{usageLabel(a)}</td>
              <td data-label="Status" className="px-4 py-3">
                <StatusBadge active={a.isActive} />
              </td>
              <td className="px-4 py-2">
                <RowActions attribute={a} onEdit={() => onEdit(a)} onDelete={() => onDelete(a)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryTree({
  categories,
  subcategories,
  onEdit,
  onDelete,
  onAddSub,
}: {
  categories: Attribute[];
  subcategories: Attribute[];
  onEdit: (a: Attribute) => void;
  onDelete: (a: Attribute) => void;
  onAddSub: (parentId: string) => void;
}) {
  if (categories.length === 0) {
    return (
      <EmptyState title="No categories yet">
        Add one, or use “Import from products” to pick up values already in your catalog.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {categories.map((c) => {
        const subs = subcategories.filter((s) => s.parentId === c.id);
        return (
          <article key={c.id} className="grid content-start gap-3 rounded-xl border border-zinc-200 bg-white shadow-xs p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="grid gap-1">
                <h2 className={cn("text-base font-semibold", !c.isActive && "text-muted-foreground")}>{c.name}</h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <StatusBadge active={c.isActive} />
                  <span>{usageLabel(c)}</span>
                </div>
              </div>
              <RowActions attribute={c} onEdit={() => onEdit(c)} onDelete={() => onDelete(c)} />
            </div>
            <ul className="grid gap-1 border-t border-border pt-3" aria-label={`${c.name} subcategories`}>
              {subs.length === 0 && <li className="text-sm text-muted-foreground">No subcategories.</li>}
              {subs.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg pl-2 hover:bg-muted/60">
                  <span className={cn("text-sm", !s.isActive && "text-muted-foreground line-through")}>
                    {s.name}
                    <span className="ml-2 text-xs text-muted-foreground">{usageLabel(s)}</span>
                  </span>
                  <RowActions attribute={s} onEdit={() => onEdit(s)} onDelete={() => onDelete(s)} />
                </li>
              ))}
            </ul>
            <Button variant="outline" size="sm" className="justify-self-start" onClick={() => onAddSub(c.id)}>
              <PlusIcon aria-hidden /> Add subcategory
            </Button>
          </article>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ editor

type EditorState =
  | { mode: "create"; type: AttributeType; parentId: string | null }
  | { mode: "edit"; attribute: Attribute };

const editorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  hex: z
    .string()
    .trim()
    .refine((v) => v === "" || /^#[0-9a-f]{6}$/i.test(v), "Use a hex colour like #1e3a8a"),
  isActive: z.boolean(),
});
type EditorValues = z.infer<typeof editorSchema>;

function AttributeEditor({ state, onClose }: { state: EditorState; onClose: () => void }) {
  const [create, createState] = useCreateAttributeMutation();
  const [update, updateState] = useUpdateAttributeMutation();
  const dispatch = useAppDispatch();
  const [serverError, setServerError] = useState<string | null>(null);

  const type = state.mode === "create" ? state.type : state.attribute.type;
  const existing = state.mode === "edit" ? state.attribute : null;
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<EditorValues>({
    resolver: zodResolver(editorSchema),
    defaultValues: { name: existing?.name ?? "", hex: existing?.hex ?? "", isActive: existing?.isActive ?? true },
  });
  const hex = useWatch({ control, name: "hex" });
  const pending = createState.isLoading || updateState.isLoading;
  const title = `${existing ? "Edit" : "Add"} ${SINGULAR[type]}`;

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const hexValue = type === "color" && values.hex ? values.hex : null;
    try {
      if (existing) {
        await update({
          id: existing.id,
          body: { name: values.name, isActive: values.isActive, ...(type === "color" && { hex: hexValue }) },
        }).unwrap();
        dispatch(toastAdded({ kind: "success", title: `${values.name} saved` }));
      } else {
        await create({
          type,
          name: values.name,
          parentId: state.mode === "create" ? state.parentId : null,
          hex: hexValue,
          isActive: values.isActive,
        }).unwrap();
        dispatch(toastAdded({ kind: "success", title: `${values.name} added` }));
      }
      onClose();
    } catch (err) {
      setServerError(apiErrorMessage(err, "Couldn't save."));
    }
  });

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={title}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {serverError && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {serverError}
          </p>
        )}
        <Field label="Name" htmlFor="attr-name" error={errors.name?.message}>
          <Input id="attr-name" autoFocus aria-invalid={!!errors.name} {...register("name")} />
        </Field>
        {existing && existing.usageCount > 0 && (
          <p className="text-xs text-muted-foreground">
            Renaming updates all {usageLabel(existing)} that use “{existing.name}”.
          </p>
        )}
        {type === "color" && (
          <Field
            label="Swatch colour"
            htmlFor="attr-hex"
            error={errors.hex?.message}
            hint="Shown as the colour swatch in the storefront and admin. Leave empty to guess from the name."
          >
            <div className="flex items-center gap-3">
              <ColorSwatch hex={/^#[0-9a-f]{6}$/i.test(hex) ? hex : null} name="Preview" size="lg" />
              <input
                type="color"
                aria-label="Pick swatch colour"
                value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000"}
                onChange={(e) => setValue("hex", e.target.value, { shouldDirty: true, shouldValidate: true })}
                className="h-10 w-14 cursor-pointer rounded-lg border border-input bg-white p-1"
              />
              <Input id="attr-hex" placeholder="#1e3a8a" className="font-mono" aria-invalid={!!errors.hex} {...register("hex")} />
            </div>
          </Field>
        )}
        <label className="flex min-h-10 items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-primary" {...register("isActive")} />
          <span>
            <span className="font-medium">Active</span>
            <span className="block text-xs text-muted-foreground">
              Inactive {SINGULAR[type]}s can&apos;t be picked for new products, but existing ones keep them.
            </span>
          </span>
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <Spinner label="Saving" /> : existing ? "Save" : "Add"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteAttribute({ attribute, onClose }: { attribute: Attribute; onClose: () => void }) {
  const [remove, { isLoading }] = useDeleteAttributeMutation();
  const [update, updateState] = useUpdateAttributeMutation();
  const dispatch = useAppDispatch();
  const inUse = attribute.usageCount > 0;

  if (inUse) {
    return (
      <ConfirmModal
        open
        onOpenChange={(o) => !o && onClose()}
        title={`“${attribute.name}” is in use`}
        description={`It's used by ${usageLabel(attribute)}, so it can't be deleted. You can deactivate it instead — it stays on existing products but can't be chosen for new ones.`}
        confirmLabel={attribute.isActive ? "Deactivate" : "Already inactive"}
        pending={updateState.isLoading}
        onConfirm={async () => {
          if (!attribute.isActive) return onClose();
          try {
            await update({ id: attribute.id, body: { isActive: false } }).unwrap();
            dispatch(toastAdded({ kind: "success", title: `${attribute.name} deactivated` }));
            onClose();
          } catch {
            /* toasted globally */
          }
        }}
      />
    );
  }

  return (
    <ConfirmModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Delete “${attribute.name}”?`}
      description="This can't be undone."
      confirmLabel="Delete"
      destructive
      pending={isLoading}
      onConfirm={async () => {
        try {
          await remove(attribute.id).unwrap();
          dispatch(toastAdded({ kind: "success", title: `${attribute.name} deleted` }));
          onClose();
        } catch {
          /* toasted globally (e.g. a category that still has subcategories) */
        }
      }}
    />
  );
}
