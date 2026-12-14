import { formatMoney } from "@/lib/format";
import { DELIVERY_METHODS, type PaymentMethod, type PaymentStatus } from "@/lib/shop-config";
import type { Order } from "@/types";
import { barcodeTableHtml } from "./barcode";

/**
 * Order invoice: one template for both printing and email.
 *
 * Built for email clients first: table layout, inline styles, no SVG, no
 * external CSS, a 640px card. The same HTML prints well (A4, the <style>
 * block's print rules, background colours forced so the barcode prints).
 * Every value from the order is HTML-escaped; nothing here is trusted markup.
 */

export interface InvoiceStore {
  name: string;
  url: string;
  /** https logo URL (shown instead of the name in the header). */
  logoUrl?: string;
  address?: string;
  phone?: string;
  email?: string;
  /** Trade licence / BIN / VAT registration. */
  registration?: string;
  /** Extra footer text, e.g. return policy. */
  note?: string;
}

export interface InvoiceOptions {
  store: InvoiceStore;
  /** Brand colour (hex) for headings and accents — the active site theme. */
  accent?: string;
}

export interface RenderedInvoice {
  subject: string;
  html: string;
  text: string;
}

const TIME_ZONE = "Asia/Dhaka";

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { cod: "Cash on delivery" };
const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Unpaid",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};
const PAYMENT_STATUS_COLOR: Record<PaymentStatus, { fg: string; bg: string }> = {
  pending: { fg: "#92400e", bg: "#fef3c7" },
  paid: { fg: "#065f46", bg: "#d1fae5" },
  failed: { fg: "#991b1b", bg: "#fee2e2" },
  refunded: { fg: "#3f3f46", bg: "#e4e4e7" },
};

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]!);

const formatInvoiceDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: TIME_ZONE }).format(new Date(iso));

const SAFE_HEX = /^#[0-9a-f]{6}$/i;

export function renderInvoice(order: Order, { store, accent = "#4f46e5" }: InvoiceOptions): RenderedInvoice {
  const brand = SAFE_HEX.test(accent) ? accent : "#4f46e5";
  const e = escapeHtml;
  const a = order.shippingAddress;
  const delivery = DELIVERY_METHODS[order.deliveryMethod];
  const status = PAYMENT_STATUS_COLOR[order.paymentStatus];
  const amountDue = order.paymentStatus === "paid" || order.paymentStatus === "refunded" ? 0 : order.total;
  const subject = `Invoice ${order.orderNumber} from ${store.name}`;

  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const muted = "color:#71717a;";
  const label = `${muted}font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;padding:0 0 6px;`;

  const addressLines = [a.fullName, a.line1, a.line2, [a.area, a.city, a.postalCode].filter(Boolean).join(", "), a.phone]
    .filter((l): l is string => Boolean(l))
    .map((l) => e(l))
    .join("<br>");

  const storeLines = [store.address, store.phone, store.email, store.registration]
    .filter((l): l is string => Boolean(l))
    .map((l) => e(l).replace(/\n/g, "<br>"))
    .join("<br>");
  const logo =
    store.logoUrl && /^https?:\/\//.test(store.logoUrl)
      ? `<img src="${e(store.logoUrl)}" alt="${e(store.name)}" height="40" style="display:block;height:40px;width:auto;max-width:220px;border:0;">`
      : `<div style="font-size:22px;font-weight:800;color:${brand};letter-spacing:-0.01em;">${e(store.name)}</div>`;

  const itemRows = order.items
    .map((item, i) => {
      const variant = [item.color, item.size].filter(Boolean).join(" / ");
      const shade = i % 2 ? "background:#fafafa;" : "";
      return `<tr>
        <td style="padding:12px;border-bottom:1px solid #f4f4f5;${shade}">
          <div style="font-weight:600;color:#18181b;">${e(item.name)}</div>
          <div style="${muted}font-size:12px;padding-top:2px;">${variant ? `${e(variant)} · ` : ""}SKU ${e(item.sku)}</div>
        </td>
        <td align="center" style="padding:12px;border-bottom:1px solid #f4f4f5;${shade}white-space:nowrap;">${item.quantity}</td>
        <td align="right" style="padding:12px;border-bottom:1px solid #f4f4f5;${shade}white-space:nowrap;">${e(formatMoney(item.unitPrice))}</td>
        <td align="right" style="padding:12px;border-bottom:1px solid #f4f4f5;${shade}white-space:nowrap;font-weight:600;color:#18181b;">${e(formatMoney(item.lineTotal))}</td>
      </tr>`;
    })
    .join("");

  const totalRow = (name: string, value: string, strong = false) =>
    `<tr>
      <td style="padding:4px 0;${strong ? "font-size:16px;font-weight:700;color:#18181b;padding-top:10px;border-top:1px solid #e4e4e7;" : muted}">${name}</td>
      <td align="right" style="padding:4px 0;white-space:nowrap;${strong ? `font-size:16px;font-weight:700;color:${brand};padding-top:10px;border-top:1px solid #e4e4e7;` : "color:#18181b;"}">${value}</td>
    </tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${e(subject)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @media print {
    body, .invoice-bg { background: #ffffff !important; }
    .invoice-outer { padding: 0 !important; }
    .invoice-card { box-shadow: none !important; border: 0 !important; max-width: none !important; }
    .no-print { display: none !important; }
  }
  @media (max-width: 600px) {
    .stack, .stack > tbody, .stack > tbody > tr, .stack > tbody > tr > td { display: block !important; width: 100% !important; }
    .stack > tbody > tr > td { padding-bottom: 16px !important; text-align: left !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;${font}color:#3f3f46;font-size:14px;line-height:1.5;">
<table role="presentation" class="invoice-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td class="invoice-outer" align="center" style="padding:24px 12px;">
<table role="presentation" class="invoice-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
  <tr><td style="height:6px;background:${brand};font-size:0;line-height:0;">&nbsp;</td></tr>

  <tr><td style="padding:28px 32px 20px;">
    <table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="top">
          ${logo}
          ${storeLines ? `<div style="${muted}font-size:12px;padding-top:6px;">${storeLines}</div>` : ""}
        </td>
        <td valign="top" align="right">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.14em;${muted}">INVOICE</div>
          <div style="font-size:18px;font-weight:700;color:#18181b;padding-top:2px;">#${e(order.orderNumber)}</div>
          <div style="${muted}font-size:12px;padding-top:2px;">Issued ${e(formatInvoiceDate(order.createdAt))}</div>
          <div style="padding-top:8px;"><span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;color:${status.fg};background:${status.bg};">${PAYMENT_STATUS_LABEL[order.paymentStatus]}</span></div>
        </td>
      </tr>
    </table>
  </td></tr>

  <tr><td style="padding:0 32px 24px;">
    <table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #f4f4f5;border-radius:10px;">
      <tr>
        <td valign="top" width="50%" style="padding:16px;">
          <div style="${label}">Bill &amp; ship to</div>
          <div style="color:#18181b;">${addressLines}</div>
          ${order.contact.email ? `<div style="${muted}font-size:12px;padding-top:4px;">${e(order.contact.email)}</div>` : ""}
        </td>
        <td valign="top" width="50%" style="padding:16px;">
          <div style="${label}">Payment &amp; delivery</div>
          <div style="color:#18181b;">${PAYMENT_METHOD_LABEL[order.paymentMethod]}</div>
          <div style="${muted}font-size:12px;">${e(delivery.label)} · ${e(delivery.eta)}</div>
          ${order.paymentRef ? `<div style="${muted}font-size:12px;">Ref ${e(order.paymentRef)}</div>` : ""}
        </td>
      </tr>
    </table>
  </td></tr>

  <tr><td style="padding:0 32px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-size:13px;">
      <tr>
        <th align="left" style="${label}padding:8px 12px;border-bottom:2px solid #e4e4e7;">Item</th>
        <th align="center" style="${label}padding:8px 12px;border-bottom:2px solid #e4e4e7;">Qty</th>
        <th align="right" style="${label}padding:8px 12px;border-bottom:2px solid #e4e4e7;">Price</th>
        <th align="right" style="${label}padding:8px 12px;border-bottom:2px solid #e4e4e7;">Amount</th>
      </tr>
      ${itemRows}
    </table>
  </td></tr>

  <tr><td style="padding:20px 32px 8px;">
    <table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="bottom" style="padding-right:16px;">
          ${barcodeTableHtml(order.orderNumber)}
          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;letter-spacing:0.2em;color:#18181b;padding:6px 0 0 20px;">${e(order.orderNumber)}</div>
        </td>
        <td valign="top" width="270">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;">
            ${totalRow("Subtotal", e(formatMoney(order.subtotal)))}
            ${order.discount > 0 ? totalRow(`Discount${order.promo ? ` (${e(order.promo.code)})` : ""}`, `−${e(formatMoney(order.discount))}`) : ""}
            ${totalRow("Delivery", order.deliveryFee === 0 ? "Free" : e(formatMoney(order.deliveryFee)))}
            ${totalRow("Total", e(formatMoney(order.total)), true)}
            ${amountDue > 0 ? `<tr><td colspan="2" style="padding-top:8px;font-size:12px;color:#92400e;">Amount due on delivery: <strong>${e(formatMoney(amountDue))}</strong></td></tr>` : ""}
          </table>
        </td>
      </tr>
    </table>
  </td></tr>

  ${order.note ? `<tr><td style="padding:16px 32px 0;"><div style="${label}">Order note</div><div style="font-size:13px;color:#3f3f46;">${e(order.note)}</div></td></tr>` : ""}

  <tr><td style="padding:24px 32px 28px;">
    <div style="border-top:1px solid #f4f4f5;padding-top:16px;font-size:12px;${muted}">
      Thank you for shopping with ${e(store.name)}. Questions about this order? Reply to this email${store.phone ? ` or call ${e(store.phone)}` : ""} and quote <strong style="color:#3f3f46;">#${e(order.orderNumber)}</strong>.
      ${store.note ? `<br><br>${e(store.note)}` : ""}
      <br><a href="${e(store.url)}" style="color:${brand};text-decoration:none;">${e(store.url.replace(/^https?:\/\//, ""))}</a>
    </div>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const line = "-".repeat(44);
  const text = [
    `${store.name} — Invoice #${order.orderNumber}`,
    `Issued ${formatInvoiceDate(order.createdAt)} · ${PAYMENT_STATUS_LABEL[order.paymentStatus]}`,
    "",
    "Bill & ship to:",
    [a.fullName, a.line1, a.line2, [a.area, a.city, a.postalCode].filter(Boolean).join(", "), a.phone].filter(Boolean).join("\n"),
    "",
    line,
    ...order.items.map((i) => {
      const variant = [i.color, i.size].filter(Boolean).join(" / ");
      return `${i.quantity} × ${i.name}${variant ? ` (${variant})` : ""} — ${formatMoney(i.lineTotal)}`;
    }),
    line,
    `Subtotal: ${formatMoney(order.subtotal)}`,
    ...(order.discount > 0 ? [`Discount${order.promo ? ` (${order.promo.code})` : ""}: −${formatMoney(order.discount)}`] : []),
    `Delivery: ${order.deliveryFee === 0 ? "Free" : formatMoney(order.deliveryFee)}`,
    `Total: ${formatMoney(order.total)}`,
    ...(amountDue > 0 ? [`Amount due on delivery: ${formatMoney(amountDue)}`] : []),
    "",
    `Payment: ${PAYMENT_METHOD_LABEL[order.paymentMethod]} · Delivery: ${delivery.label}`,
    "",
    `Thank you for shopping with ${store.name}. ${store.url}`,
    ...(store.note ? ["", store.note] : []),
  ].join("\n");

  return { subject, html, text };
}
