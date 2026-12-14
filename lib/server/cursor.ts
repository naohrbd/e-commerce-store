import "server-only";
import { ObjectId } from "mongodb";
import { badRequest } from "@/lib/server/http";

/**
 * Opaque keyset-pagination cursor: the last row's sort value + _id.
 * _id is the tie-breaker, which makes the order total and stable — no
 * duplicates or gaps even when many rows share the same price/rating.
 */
export interface Cursor {
  v: number | string | null;
  id: string;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function decodeCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (
      parsed &&
      typeof parsed.id === "string" &&
      ObjectId.isValid(parsed.id) &&
      ["number", "string"].includes(typeof parsed.v)
    ) {
      return parsed as Cursor;
    }
  } catch {
    // fall through
  }
  throw badRequest("Invalid cursor");
}

/** Builds the `$or` filter that resumes strictly after the cursor row. */
export function afterCursor(field: string, direction: 1 | -1, cursor: Cursor) {
  const op = direction === 1 ? "$gt" : "$lt";
  const id = new ObjectId(cursor.id);
  const value = field === "createdAt" ? new Date(cursor.v as string) : cursor.v;
  return {
    $or: [{ [field]: { [op]: value } }, { [field]: value, _id: { [op]: id } }],
  };
}
