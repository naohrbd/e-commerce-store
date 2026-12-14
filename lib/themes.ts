/**
 * Site themes — the single source of truth for every colour combination the
 * admin can pick. Shared by the server (root layout renders the CSS and the
 * active `data-theme`) and the admin (preview cards render a mini store inside
 * a `data-theme` wrapper, so previews use exactly the same tokens).
 *
 * A theme sets the shadcn tokens (primary, ring, accent…), the storefront's
 * background glow, the brand hue used by the glass/surface shadows and the
 * radius — and re-tints Tailwind's zinc scale, which the admin
 * panel is built on, so the whole project changes together.
 */
export const THEME_IDS = ["indigo", "ocean", "evergreen", "sunset", "rose", "graphite"] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = "indigo";

export interface ThemeDef {
  id: ThemeId;
  name: string;
  description: string;
  /** Hue (oklch) for tinted shadows and glass borders. */
  hue: number;
  primary: string;
  primaryForeground: string;
  /** Light brand tint for dark surfaces (admin sidebar). */
  primaryOnDark: string;
  ring: string;
  /** Light tinted background for hovers/selected states, with readable text on top. */
  accent: string;
  accentForeground: string;
  /** Storefront background: three soft glows over a base colour. */
  glow: [string, string, string];
  base: string;
  /** Neutral (zinc) re-tint: hue and chroma. Chroma 0 = pure grey. */
  neutral: { hue: number; chroma: number };
  radius: string;
  /** Browser UI colour (<meta name="theme-color">); hex for widest support. */
  metaColor: string;
  /** Palette shown on the theme card. */
  swatches: string[];
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  indigo: {
    id: "indigo",
    name: "Indigo Dream",
    description: "The original look: indigo with soft violet and aqua glows.",
    hue: 276,
    primary: "oklch(0.54 0.24 276)",
    primaryForeground: "oklch(0.99 0 0)",
    primaryOnDark: "oklch(0.78 0.12 276)",
    ring: "oklch(0.6 0.2 276)",
    accent: "oklch(0.96 0.025 276)",
    accentForeground: "oklch(0.35 0.15 276)",
    glow: ["oklch(0.85 0.12 276 / 0.55)", "oklch(0.88 0.1 330 / 0.45)", "oklch(0.9 0.09 200 / 0.45)"],
    base: "oklch(0.975 0.008 276)",
    neutral: { hue: 286, chroma: 0.005 },
    radius: "0.625rem",
    metaColor: "#f5f4fb",
    swatches: ["#4f46e5", "#a78bfa", "#f0abfc", "#67e8f9", "#f5f4fb"],
  },
  ocean: {
    id: "ocean",
    name: "Ocean Breeze",
    description: "Calm sea blues with a fresh aqua glow. Clean and trustworthy.",
    hue: 240,
    primary: "oklch(0.52 0.15 245)",
    primaryForeground: "oklch(0.99 0 0)",
    primaryOnDark: "oklch(0.8 0.1 235)",
    ring: "oklch(0.6 0.14 240)",
    accent: "oklch(0.96 0.025 235)",
    accentForeground: "oklch(0.36 0.11 245)",
    glow: ["oklch(0.86 0.09 235 / 0.55)", "oklch(0.9 0.08 195 / 0.5)", "oklch(0.92 0.06 170 / 0.45)"],
    base: "oklch(0.975 0.008 230)",
    neutral: { hue: 245, chroma: 0.012 },
    radius: "0.625rem",
    metaColor: "#f1f6fb",
    swatches: ["#1f6fbf", "#38bdf8", "#5eead4", "#bae6fd", "#f1f6fb"],
  },
  evergreen: {
    id: "evergreen",
    name: "Evergreen",
    description: "Deep forest green with mint and sage. Natural and calm.",
    hue: 160,
    primary: "oklch(0.5 0.12 160)",
    primaryForeground: "oklch(0.99 0 0)",
    primaryOnDark: "oklch(0.82 0.12 160)",
    ring: "oklch(0.58 0.12 160)",
    accent: "oklch(0.96 0.03 160)",
    accentForeground: "oklch(0.35 0.09 160)",
    glow: ["oklch(0.88 0.08 160 / 0.5)", "oklch(0.92 0.08 120 / 0.45)", "oklch(0.9 0.06 200 / 0.4)"],
    base: "oklch(0.976 0.01 150)",
    neutral: { hue: 160, chroma: 0.01 },
    radius: "0.75rem",
    metaColor: "#f2f8f4",
    swatches: ["#18805a", "#4ade80", "#bef264", "#a7f3d0", "#f2f8f4"],
  },
  sunset: {
    id: "sunset",
    name: "Sunset Coral",
    description: "Warm coral and terracotta with a golden glow. Bold and inviting.",
    hue: 38,
    primary: "oklch(0.56 0.17 38)",
    primaryForeground: "oklch(0.99 0 0)",
    primaryOnDark: "oklch(0.82 0.11 50)",
    ring: "oklch(0.64 0.16 40)",
    accent: "oklch(0.96 0.03 50)",
    accentForeground: "oklch(0.42 0.13 38)",
    glow: ["oklch(0.88 0.1 45 / 0.55)", "oklch(0.9 0.09 10 / 0.4)", "oklch(0.93 0.09 85 / 0.5)"],
    base: "oklch(0.978 0.01 60)",
    neutral: { hue: 50, chroma: 0.008 },
    radius: "0.875rem",
    metaColor: "#fbf6f1",
    swatches: ["#c2501f", "#fb923c", "#fcd34d", "#fda4af", "#fbf6f1"],
  },
  rose: {
    id: "rose",
    name: "Rose Blush",
    description: "Raspberry rose with blush and lilac. Soft and fashionable.",
    hue: 2,
    primary: "oklch(0.55 0.19 2)",
    primaryForeground: "oklch(0.99 0 0)",
    primaryOnDark: "oklch(0.8 0.11 355)",
    ring: "oklch(0.63 0.17 2)",
    accent: "oklch(0.96 0.025 350)",
    accentForeground: "oklch(0.42 0.15 2)",
    glow: ["oklch(0.88 0.08 355 / 0.55)", "oklch(0.9 0.07 310 / 0.45)", "oklch(0.93 0.06 40 / 0.45)"],
    base: "oklch(0.977 0.009 350)",
    neutral: { hue: 345, chroma: 0.008 },
    radius: "1rem",
    metaColor: "#fbf3f6",
    swatches: ["#c2255c", "#f472b6", "#d8b4fe", "#fecdd3", "#fbf3f6"],
  },
  graphite: {
    id: "graphite",
    name: "Graphite",
    description: "Minimal monochrome with near-black accents and sharper corners.",
    hue: 260,
    primary: "oklch(0.24 0.01 260)",
    primaryForeground: "oklch(0.99 0 0)",
    primaryOnDark: "oklch(0.92 0 0)",
    ring: "oklch(0.45 0.01 260)",
    accent: "oklch(0.955 0.003 260)",
    accentForeground: "oklch(0.24 0.01 260)",
    glow: ["oklch(0.92 0.005 260 / 0.6)", "oklch(0.94 0.004 60 / 0.5)", "oklch(0.93 0.004 220 / 0.45)"],
    base: "oklch(0.975 0.002 260)",
    neutral: { hue: 260, chroma: 0.003 },
    radius: "0.375rem",
    metaColor: "#f6f6f7",
    swatches: ["#1f2023", "#52525b", "#a1a1aa", "#e4e4e7", "#f6f6f7"],
  },
};

export const THEME_LIST: ThemeDef[] = THEME_IDS.map((id) => THEMES[id]);

export function parseThemeId(value: unknown): ThemeId {
  return (THEME_IDS as readonly unknown[]).includes(value) ? (value as ThemeId) : DEFAULT_THEME;
}

/** Tailwind's zinc lightness ladder; each theme keeps it and only changes hue/chroma. */
const NEUTRAL_STEPS: [step: number, lightness: number, chromaScale: number][] = [
  [50, 0.985, 0.4],
  [100, 0.967, 0.6],
  [200, 0.92, 0.8],
  [300, 0.871, 1],
  [400, 0.705, 1.4],
  [500, 0.552, 1.6],
  [600, 0.442, 1.6],
  [700, 0.37, 1.6],
  [800, 0.274, 1.4],
  [900, 0.21, 1.2],
  [950, 0.141, 1],
];

function themeVars(t: ThemeDef): string {
  const vars: Record<string, string> = {
    "--brand-hue": String(t.hue),
    "--primary": t.primary,
    "--primary-foreground": t.primaryForeground,
    "--primary-on-dark": t.primaryOnDark,
    "--ring": t.ring,
    "--accent": t.accent,
    "--accent-foreground": t.accentForeground,
    "--bg-glow-1": t.glow[0],
    "--bg-glow-2": t.glow[1],
    "--bg-glow-3": t.glow[2],
    "--bg-base": t.base,
    "--radius": t.radius,
  };
  for (const [step, l, scale] of NEUTRAL_STEPS) {
    vars[`--color-zinc-${step}`] = `oklch(${l} ${(t.neutral.chroma * scale).toFixed(4)} ${t.neutral.hue})`;
  }
  return Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

/**
 * CSS that forces one theme on the page regardless of `data-theme` — used by the
 * storefront preview, which mustn't touch the React-owned <html> attributes.
 * Doubled :root out-ranks the `:root[data-theme]` rules.
 */
export function themeOverrideCss(id: ThemeId): string {
  return `:root:root:root{${themeVars(THEMES[id])}}`;
}

/**
 * CSS for every theme. `:root[data-theme]` themes the whole page; a plain
 * `[data-theme]` wrapper themes just its subtree (used by the admin previews).
 * Values are static strings from this file, never user input.
 */
export function themeStylesheet(): string {
  return THEME_LIST.map((t) => `:root[data-theme="${t.id}"],[data-theme="${t.id}"]{${themeVars(t)}}`).join("\n");
}
