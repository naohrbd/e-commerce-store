/**
 * Admins type prices in taka (decimals allowed); the API stores integer minor
 * units (poisha). These helpers are the only place that conversion happens.
 */
export const TAKA_PATTERN = /^\d+(?:\.\d{1,2})?$/;
export const TAKA_MESSAGE = "Enter an amount in taka, e.g. 1290 or 1290.50";

export function takaToMinor(value: string): number {
  return Math.round(Number(value) * 100);
}

export function minorToTaka(minor: number | null | undefined): string {
  if (minor === null || minor === undefined) return "";
  return String(minor / 100);
}
