import type { Attribute, AttributeType } from "@/types";

export interface AttributeOption {
  value: string;
  label: string;
  hex: string | null;
}

/**
 * Options for a product-editor select: active attributes of a type, plus the
 * current value if it's inactive or unknown — so editing an older product
 * never silently drops what it already has.
 */
export function attributeOptions(
  all: Attribute[] | undefined,
  type: AttributeType,
  current: string | null | undefined,
  parentId?: string | null,
): AttributeOption[] {
  const items = (all ?? []).filter(
    (a) => a.type === type && (type !== "subcategory" || a.parentId === parentId),
  );
  const options = items
    .filter((a) => a.isActive)
    .map((a) => ({ value: a.name, label: a.name, hex: a.hex }));
  if (current && !options.some((o) => o.value.toLowerCase() === current.toLowerCase())) {
    const match = items.find((a) => a.name.toLowerCase() === current.toLowerCase());
    options.unshift({
      value: current,
      label: `${current} (${match ? "inactive" : "not in attributes"})`,
      hex: match?.hex ?? null,
    });
  }
  return options;
}

export function findAttribute(all: Attribute[] | undefined, type: AttributeType, name: string | null | undefined) {
  if (!name) return undefined;
  return all?.find((a) => a.type === type && a.name.toLowerCase() === name.toLowerCase());
}

/** SKU segment from an attribute name: "Bottle Green" → "BOTTLEGR". */
export function skuCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 8);
}
