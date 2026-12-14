/**
 * Shop-local calendar helpers for finance screens.
 *
 * Reports are bucketed by Asia/Dhaka days, so "today" must be computed in that
 * time zone — never from the browser's local midnight via toISOString(). All
 * other arithmetic works on plain YYYY-MM-DD strings treated as UTC calendar
 * dates, which has no DST/offset surprises.
 */

export const SHOP_TZ = "Asia/Dhaka";
export const MAX_RANGE_DAYS = 366;
const DAY = 86_400_000;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const shopDayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: SHOP_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in the shop's time zone, as YYYY-MM-DD. */
export function shopToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(shopDayFormat.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

const toUtc = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function isValidDay(value: string | null | undefined): value is string {
  return Boolean(value && DATE_RE.test(value) && !Number.isNaN(toUtc(value)) && fromUtc(toUtc(value)) === value);
}

export function addDays(ymd: string, days: number): string {
  return fromUtc(toUtc(ymd) + days * DAY);
}

/** Inclusive number of days in a range (from === to → 1). */
/** Calendar month arithmetic on YYYY-MM-DD, clamping to the target month's last day. */
export function addMonths(ymd: string, months: number): string {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function rangeLength(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY) + 1;
}

export interface DayRange {
  from: string;
  to: string;
}

export const RANGE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "15d", label: "Last 15 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "1m", label: "Last 1 month" },
  { id: "90d", label: "Last 90 days" },
  { id: "month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "1y", label: "Last 1 year" },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["id"];
export const DEFAULT_PRESET: RangePreset = "30d";

export function isPreset(value: string | null | undefined): value is RangePreset {
  return RANGE_PRESETS.some((p) => p.id === value);
}

export function presetRange(preset: RangePreset, today: string): DayRange {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "15d":
      return { from: addDays(today, -14), to: today };
    case "1m":
      // Same calendar day last month + 1, e.g. 28 Sep – 27 Oct (clamped for short months).
      return { from: addDays(addMonths(today, -1), 1), to: today };
    case "1y":
      return { from: addDays(addMonths(today, -12), 1), to: today };
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "90d":
      return { from: addDays(today, -89), to: today };
    case "month":
      return { from: `${today.slice(0, 8)}01`, to: today };
    case "last-month": {
      const lastDay = addDays(`${today.slice(0, 8)}01`, -1);
      return { from: `${lastDay.slice(0, 8)}01`, to: lastDay };
    }
  }
}

/** Returns an error message, or null when the custom range is acceptable. */
export function validateRange(from: string, to: string): string | null {
  if (!isValidDay(from) || !isValidDay(to)) return "Choose both a start and an end date.";
  if (from > to) return "The start date must be on or before the end date.";
  if (rangeLength(from, to) > MAX_RANGE_DAYS) return `Choose a range of ${MAX_RANGE_DAYS} days or less.`;
  return null;
}

export type ResolvedRange = DayRange & { preset: RangePreset | "custom"; label: string };

export interface RangeParamOptions {
  /** URL key prefix, so several independent ranges can share one URL (e.g. "loc" → locRange/locFrom/locTo). */
  prefix?: string;
  /** Presets accepted for this range (others in the URL fall back to the default). */
  presets?: readonly RangePreset[];
  defaultPreset?: RangePreset;
}

/** URL keys for a (possibly prefixed) range. */
export function rangeKeys(prefix = "") {
  const k = (name: string) => (prefix ? `${prefix}${name[0]!.toUpperCase()}${name.slice(1)}` : name);
  return { range: k("range"), from: k("from"), to: k("to") };
}

/** Reads `?range=30d` or `?from=…&to=…` (optionally prefixed) from the URL; falls back to the default preset. */
export function rangeFromParams(params: URLSearchParams, today: string, opts: RangeParamOptions = {}): ResolvedRange {
  const keys = rangeKeys(opts.prefix);
  const from = params.get(keys.from);
  const to = params.get(keys.to);
  if (from && to && validateRange(from, to) === null) {
    return { from, to, preset: "custom", label: `${formatDay(from)} – ${formatDay(to)}` };
  }
  const raw = params.get(keys.range);
  const allowed = (p: string | null): p is RangePreset => isPreset(p) && (!opts.presets || opts.presets.includes(p));
  const preset = allowed(raw) ? raw : (opts.defaultPreset ?? DEFAULT_PRESET);
  const label = RANGE_PRESETS.find((p) => p.id === preset)!.label;
  return { ...presetRange(preset, today), preset, label };
}

const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shortDayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const weekdayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "3 Oct 2026" — formats a YYYY-MM-DD calendar day without time-zone shifting. */
export const formatDay = (ymd: string) => dayLabel.format(new Date(toUtc(ymd)));
/** "3 Oct" */
export const formatShortDay = (ymd: string) => shortDayLabel.format(new Date(toUtc(ymd)));
/** "Sat, 3 Oct 2026" */
export const formatLongDay = (ymd: string) => weekdayLabel.format(new Date(toUtc(ymd)));
