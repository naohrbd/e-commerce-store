/**
 * Best-effort swatch colours for common fashion colour names, used to
 * pre-fill `hex` when attributes are imported from an existing catalog.
 * Admins can change any of these afterwards.
 */
const NAMED: Record<string, string> = {
  black: "#111111",
  white: "#ffffff",
  "off white": "#f4f1ea",
  ivory: "#fffff0",
  cream: "#f3e9d2",
  sand: "#d8c3a5",
  beige: "#e8dcc4",
  mocha: "#7b5b45",
  brown: "#6b4423",
  tan: "#c8a27a",
  camel: "#c19a6b",
  terracotta: "#c4623f",
  rust: "#b7410e",
  red: "#c62828",
  cherry: "#8e1b2c",
  maroon: "#6d1a2a",
  pink: "#f4a7b9",
  blush: "#f1c6c6",
  "blush floral": "#f1c6c6",
  coral: "#ff7f50",
  orange: "#f57c00",
  mustard: "#d4a017",
  yellow: "#f9d342",
  champagne: "#f1e2c4",
  gold: "#c9a227",
  olive: "#6b6e3a",
  sage: "#a3b18a",
  green: "#2e7d32",
  "bottle green": "#0b4d32",
  emerald: "#047857",
  teal: "#0f766e",
  sky: "#8ecae6",
  "light blue": "#a7c7e7",
  "dusty blue": "#7d9cb8",
  blue: "#1e40af",
  navy: "#1f2a44",
  "navy floral": "#1f2a44",
  indigo: "#3f3d8f",
  "dark indigo": "#2b2a5a",
  "light wash": "#9fb7d1",
  "mid wash": "#5b7fa6",
  purple: "#6b21a8",
  lavender: "#c4b5fd",
  grey: "#9e9e9e",
  gray: "#9e9e9e",
  "heather grey": "#b0b3b8",
  charcoal: "#36454f",
  silver: "#c0c0c0",
  "washed black": "#2f2f2f",
};

export function guessColorHex(name: string): string | null {
  const key = name.trim().toLowerCase();
  if (NAMED[key]) return NAMED[key];
  // "Matte Black" → black, "Ocean Blue" → blue
  const last = key.split(/\s+/).at(-1) ?? "";
  return NAMED[last] ?? null;
}
