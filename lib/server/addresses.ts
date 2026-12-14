import "server-only";
import type { AddressDoc } from "@/lib/server/db-types";

/** Exactly one default address whenever any addresses exist. */
export function normaliseDefault(addresses: AddressDoc[], preferredId?: string): AddressDoc[] {
  if (addresses.length === 0) return addresses;
  const defaultId =
    preferredId ?? addresses.find((a) => a.isDefault)?.id ?? addresses[0]!.id;
  return addresses.map((a) => ({ ...a, isDefault: a.id === defaultId }));
}
