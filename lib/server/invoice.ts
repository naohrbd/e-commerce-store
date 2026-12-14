import "server-only";
import { getEnv } from "@/env";
import { renderInvoice, type RenderedInvoice } from "@/lib/invoice/template";
import { getStoreProfile, getThemeId } from "@/lib/server/repos/site-design";
import { toOrder } from "@/lib/server/serialize";
import type { OrderDoc } from "@/lib/server/db-types";
import { THEMES } from "@/lib/themes";

/**
 * Renders an order's invoice with the store profile (admin → Settings →
 * Store profile) and the active theme colour.
 */
export async function buildInvoice(order: OrderDoc): Promise<RenderedInvoice> {
  const env = getEnv();
  const [store, themeId] = await Promise.all([getStoreProfile(), getThemeId()]);
  return renderInvoice(toOrder(order), {
    store: {
      name: store.name,
      url: env.APP_URL,
      // Emails need an absolute URL; site paths resolve against APP_URL.
      logoUrl: store.logoUrl ? new URL(store.logoUrl, env.APP_URL).toString() : undefined,
      address: store.address || undefined,
      phone: store.phone || undefined,
      email: store.email || env.MAIL_REPLY_TO,
      registration: store.registration || undefined,
      note: store.invoiceNote || undefined,
    },
    accent: THEMES[themeId].swatches[0],
  });
}

/**
 * The invoice as a standalone HTML response (for printing). Served from the
 * API behind auth; a strict CSP means the document can't run scripts or load
 * anything even if it's opened directly.
 */
export function invoiceResponse(invoice: RenderedInvoice): Response {
  return new Response(invoice.html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; base-uri 'none'; form-action 'none'",
      "x-content-type-options": "nosniff",
    },
  });
}
