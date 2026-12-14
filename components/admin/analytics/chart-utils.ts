"use client";

import { useEffect, useState } from "react";

/**
 * Shared bits for the analytics charts (light admin surface).
 *
 * Colours come from the dataviz reference palette:
 * - categorical slot 1 (blue) / slot 2 (orange) for the two-series traffic chart
 *   and for map bubbles over the blue choropleth (pair validated: CVD ΔE 24.7);
 * - the documented blue sequential ramp (steps 150→700) for magnitude
 *   (choropleth + heat map), with a neutral zinc tint for "none".
 */
export const C = {
  blue: "#2a78d6",
  orange: "#eb6834",
  surface: "#ffffff",
  grid: "#e4e4e7", // zinc-200 hairline
  baseline: "#a1a1aa", // zinc-400
  muted: "#71717a", // zinc-500 axis text
  empty: "#f4f4f5", // zinc-100 — "no data" fill, deliberately not on the ramp
};

/** Five sequential steps (blue 150, 300, 400, 550, 700), light → dark. */
export const SEQ = ["#b7d3f6", "#6da7ec", "#3987e5", "#1c5cab", "#0d366b"] as const;

export const count = new Intl.NumberFormat("en-BD");
export const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
export const percent = (v: number, digits = 0) =>
  new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: digits }).format(v);

/**
 * Element width via ResizeObserver (0 until measured). Returns a callback ref so
 * it re-attaches when the element remounts (e.g. after a table/chart toggle).
 */
export function useWidth<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, width] as const;
}

/** Clean 1/2/2.5/5 × 10^n tick values from 0 to ≥ max (integer counts). */
export function niceTicks(max: number, target = 4): number[] {
  const m = Math.max(max, 4);
  const raw = m / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 2.5, 5, 10].find((s) => s * pow >= raw) ?? 10) * pow);
  const top = Math.ceil(m / step) * step;
  const ticks: number[] = [];
  for (let i = 0; i * step <= top + step * 1e-6; i++) ticks.push(Math.round(i * step));
  return ticks;
}

/** Bar path with a 4px rounded data-end (top) and a square baseline. */
export function barPath(x: number, y: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  if (w < 6 || r < 1) return `M${x},${y + h}V${y}H${x + w}V${y + h}Z`;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Rounds to a "nice" 1/2/5 × 10^n number (≥ 1). */
function niceRound(v: number) {
  if (v <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow;
}

export interface Bins {
  /** Lower bounds of each bin (first is 1). Values ≥ lower[i] fall in bin i. */
  lower: number[];
  colors: readonly string[];
  colorOf: (v: number) => string;
  /** Legend labels, e.g. "1–4", "5–19", "20+". */
  labels: string[];
}

/**
 * Threshold scale for positive counts. Log-spaced by default (traffic is very
 * skewed — one country / one evening dominates); linear for flatter data.
 * Zero always maps to the neutral "none" tint, never to the ramp.
 */
export function makeBins(max: number, mode: "log" | "linear" = "log"): Bins {
  const lower = [1];
  if (max > 1) {
    for (let i = 1; i < SEQ.length; i++) {
      const raw = mode === "log" ? max ** (i / SEQ.length) : (max * i) / SEQ.length;
      const next = Math.ceil(mode === "log" ? niceRound(raw) : raw);
      if (next > lower.at(-1)! && next <= max) lower.push(next);
    }
  }
  // Use the darkest steps when there are few bins so contrast stays high.
  const colors = SEQ.slice(SEQ.length - lower.length);
  const colorOf = (v: number) => {
    if (!(v > 0)) return C.empty;
    let i = 0;
    while (i + 1 < lower.length && v >= lower[i + 1]!) i++;
    return colors[i]!;
  };
  const labels = lower.map((lo, i) => {
    const hi = i + 1 < lower.length ? lower[i + 1]! - 1 : null;
    if (hi === null) return lo === max ? count.format(lo) : `${count.format(lo)}+`;
    return hi === lo ? count.format(lo) : `${count.format(lo)}–${count.format(hi)}`;
  });
  return { lower, colors, colorOf, labels };
}

/** "Bangladesh" from "BD" (falls back to the code for unknown/invalid regions). */
export const regionNames = (() => {
  let names: Intl.DisplayNames | null = null;
  return (code: string) => {
    try {
      names ??= new Intl.DisplayNames(["en"], { type: "region" });
      return names.of(code.toUpperCase()) ?? code;
    } catch {
      return code;
    }
  };
})();

/** 🇧🇩 from "BD" via regional indicator symbols ("" for anything that isn't two letters). */
export function flagEmoji(code: string) {
  const cc = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return "";
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Bangladesh divisions by ISO 3166-2 code (Vercel sends the code, e.g. "C"). */
const BD_DIVISIONS: Record<string, string> = {
  A: "Barishal",
  B: "Chattogram",
  C: "Dhaka",
  D: "Khulna",
  E: "Rajshahi",
  F: "Rangpur",
  G: "Sylhet",
  H: "Mymensingh",
};

/**
 * Human-readable region: Bangladesh division names from their codes; for
 * other countries, short ISO codes ("NY", "ENG", "01") are dropped since
 * they mean little next to the city name.
 */
export function regionLabel(country: string, region: string | null | undefined, city?: string): string | null {
  if (!region) return null;
  const name = country === "BD" ? (BD_DIVISIONS[region.toUpperCase()] ?? region) : region;
  if (country !== "BD" && /^[A-Z0-9]{1,3}$/.test(name)) return null;
  if (city && name.toLowerCase() === city.toLowerCase()) return null;
  return country === "BD" ? `${name} Division` : name;
}
