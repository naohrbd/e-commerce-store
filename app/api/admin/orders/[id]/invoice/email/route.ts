import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { ApiError, handler, json, notFound } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { rateLimit } from "@/lib/server/rate-limit";
import { buildInvoice } from "@/lib/server/invoice";
import { sendEmail } from "@/lib/server/email/brevo";
import { objectId } from "@/lib/validation";

/**
 * POST /api/admin/orders/:id/invoice/email — emails the invoice (via Brevo)
 * to the order's contact address. The recipient is never taken from the
 * request, so this can't be used to send mail to arbitrary addresses.
 */
export const POST = handler<RouteContext<"/api/admin/orders/[id]/invoice/email">>(async (req: NextRequest, ctx) => {
  const { user } = await requirePermission(req, "orders:fulfil");
  const id = objectId.parse((await ctx.params).id);
  rateLimit(`invoice-email:${user._id.toHexString()}`, 30, 10 * 60_000);
  rateLimit(`invoice-email-order:${id}`, 3, 10 * 60_000);

  const { orders } = await collections();
  const order = await orders.findOne({ _id: new ObjectId(id) });
  if (!order) throw notFound("Order not found");
  const to = order.contact.email;
  if (!to) throw new ApiError(422, "no_email", "This order has no customer email address.");

  const invoice = await buildInvoice(order);
  const { messageId } = await sendEmail({
    to: { email: to, name: order.contact.name || order.shippingAddress.fullName },
    subject: invoice.subject,
    html: invoice.html,
    text: invoice.text,
    tags: ["invoice"],
  });

  const sentAt = new Date();
  await orders.updateOne({ _id: order._id }, { $set: { invoiceSentAt: sentAt } });
  return json({ sentTo: to, sentAt: sentAt.toISOString(), messageId });
});
