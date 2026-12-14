import JsBarcode from "jsbarcode";

/**
 * Code 128 barcode as an HTML table of bars, not SVG or an image: Gmail and
 * Outlook strip SVG and data-URI images, while table cells with a background
 * colour render in every email client and print sharply. JsBarcode does the
 * encoding (character set, check digit, start/stop codes); we only draw it.
 */
export function code128Modules(text: string): string {
  const target: { encodings?: { data: string }[] } = {};
  JsBarcode(target, text, { format: "CODE128" });
  return (target.encodings ?? []).map((e) => e.data).join("");
}

/** Consecutive identical modules merged into runs: [isBar, moduleCount][]. */
function runs(modules: string): [boolean, number][] {
  const out: [boolean, number][] = [];
  for (const m of modules) {
    const bar = m === "1";
    const last = out.at(-1);
    if (last && last[0] === bar) last[1]++;
    else out.push([bar, 1]);
  }
  return out;
}

export function barcodeTableHtml(
  text: string,
  { moduleWidth = 2, height = 48, quietZone = 10 }: { moduleWidth?: number; height?: number; quietZone?: number } = {},
): string {
  const cell = (bar: boolean, modules: number) => {
    const w = modules * moduleWidth;
    const color = bar ? "#000000" : "#ffffff";
    return `<td width="${w}" height="${height}" bgcolor="${color}" style="width:${w}px;min-width:${w}px;height:${height}px;padding:0;background:${color};font-size:0;line-height:0;">&nbsp;</td>`;
  };
  const cells = [cell(false, quietZone), ...runs(code128Modules(text)).map(([bar, n]) => cell(bar, n)), cell(false, quietZone)];
  return `<table role="img" aria-label="Barcode ${text}" class="barcode" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0;"><tr>${cells.join("")}</tr></table>`;
}
