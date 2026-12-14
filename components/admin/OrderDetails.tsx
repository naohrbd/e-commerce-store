"use client";

import { useState } from "react";
import { Dialog as D } from "@base-ui/react/dialog";
import {
  BanknoteIcon,
  CheckIcon,
  CircleXIcon,
  CopyIcon,
  MailIcon,
  MessageSquareIcon,
  PhoneIcon,
  RotateCcwIcon,
  TruckIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/skeleton";
import { Thumb } from "@/components/admin/Thumb";
import { VariantText } from "@/components/admin/VariantText";
import { useEmailInvoiceMutation, useLazyGetAdminInvoiceQuery, useUpdateAdminOrderMutation } from "@/redux/api/adminApi";
import { ConfirmModal } from "@/components/admin/AdminStates";
import { PrintInvoiceButton } from "@/components/common/PrintInvoiceButton";
import {
  CustomerAvatar,
  ORDER_STATUS_META,
  OrderProgress,
  OrderStatusBadge,
  PAYMENT_METHOD_LABEL,
  PaymentStatusBadge,
  timeAgo,
} from "@/components/admin/orders/order-ui";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { useAuth } from "@/redux/features/auth/useAuth";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { DELIVERY_METHODS, ORDER_STATUSES, type OrderStatus, type PaymentStatus } from "@/lib/shop-config";
import { formatDate, formatMoney } from "@/lib/format";
import type { AdminOrder } from "@/types";

const FINAL: OrderStatus[] = ["delivered", "cancelled"];
const label = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/**
 * Order workspace in a right-hand drawer: progress, items and totals,
 * customer & delivery, invoice (print / email), fulfilment and payment
 * actions, and the status timeline.
 */
export function OrderDetailsDrawer({
  order,
  onClose,
  onUpdated,
}: {
  order: AdminOrder;
  onClose: () => void;
  onUpdated: (order: AdminOrder) => void;
}) {
  const a = order.shippingAddress;
  const delivery = DELIVERY_METHODS[order.deliveryMethod];
  const [loadInvoice] = useLazyGetAdminInvoiceQuery();
  const { can } = useAuth();
  const units = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <D.Root open onOpenChange={(open) => !open && onClose()}>
      <D.Portal>
        <D.Backdrop className="fixed inset-0 z-50 bg-zinc-950/30 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <D.Popup className="fixed inset-y-0 right-0 z-50 flex w-[min(44rem,100vw)] flex-col bg-zinc-50 shadow-2xl transition-transform duration-200 ease-out outline-none data-ending-style:translate-x-full data-starting-style:translate-x-full">
          <header className="border-b border-zinc-200 bg-white px-5 pt-4 pb-3 sm:px-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase">Order</p>
                <div className="flex items-center gap-1.5">
                  <D.Title className="font-mono text-xl font-semibold text-zinc-900">{order.orderNumber}</D.Title>
                  <CopyButton value={order.orderNumber} label="Copy order number" />
                </div>
                <D.Description className="text-sm text-zinc-500">
                  Placed {formatDate(order.createdAt)} · {timeAgo(order.createdAt)}
                </D.Description>
              </div>
              <D.Close
                aria-label="Close"
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <XIcon className="size-5" />
              </D.Close>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
              <span className="text-xs text-zinc-500">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</span>
              <div className="ml-auto flex flex-wrap gap-2">
                <PrintInvoiceButton load={() => loadInvoice(order.id).unwrap()} size="sm" label="Print invoice" />
                {can("orders:fulfil") && <EmailInvoiceButton order={order} />}
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="grid gap-4">
              <Card>
                <OrderProgress status={order.status} history={order.statusHistory} />
                {order.status === "cancelled" && (
                  <p className="mt-3 rounded-lg bg-zinc-100 px-3 py-2 text-center text-xs text-zinc-600">This order was cancelled and its items returned to stock.</p>
                )}
              </Card>

              <Card title="Items" aside={`${units} ${units === 1 ? "item" : "items"}`}>
                <ul className="-mx-1 divide-y divide-zinc-100">
                  {order.items.map((item) => (
                    <li key={item.variantId} className="flex items-center gap-3 px-1 py-2.5 text-sm">
                      <Thumb src={item.image?.url} alt={item.image?.alt ?? ""} className="size-12 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 font-medium text-zinc-900">{item.name}</p>
                        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-500">
                          {(item.color || item.size) && (
                            <>
                              <VariantText color={item.color} size={item.size} />
                              <span aria-hidden>·</span>
                            </>
                          )}
                          <span className="font-mono">{item.sku}</span>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col-reverse items-end gap-x-3 sm:flex-row sm:items-center">
                        <p className="text-right text-xs whitespace-nowrap text-zinc-500 tabular-nums">
                          {item.quantity} × {formatMoney(item.unitPrice)}
                        </p>
                        <p className="text-right font-semibold whitespace-nowrap text-zinc-900 tabular-nums sm:w-24">{formatMoney(item.lineTotal)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <dl className="mt-3 ml-auto grid w-full max-w-xs grid-cols-2 gap-x-4 gap-y-1 border-t border-zinc-100 pt-3 text-sm tabular-nums">
                  <dt className="text-zinc-500">Subtotal</dt>
                  <dd className="text-right">{formatMoney(order.subtotal)}</dd>
                  {order.discount > 0 && (
                    <>
                      <dt className="text-zinc-500">Discount{order.promo && ` (${order.promo.code})`}</dt>
                      <dd className="text-right text-emerald-700">−{formatMoney(order.discount)}</dd>
                    </>
                  )}
                  <dt className="text-zinc-500">Delivery</dt>
                  <dd className="text-right">{order.deliveryFee === 0 ? "Free" : formatMoney(order.deliveryFee)}</dd>
                  <dt className="pt-1 font-semibold text-zinc-900">Total</dt>
                  <dd className="pt-1 text-right text-base font-bold text-zinc-900">{formatMoney(order.total)}</dd>
                </dl>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2">
                <Card title="Customer">
                  <div className="flex items-center gap-3">
                    <CustomerAvatar name={order.contact.name} seed={order.userId} />
                    <p className="font-medium text-zinc-900">{order.contact.name}</p>
                  </div>
                  <ul className="mt-3 grid gap-1.5 text-sm">
                    {order.contact.email && (
                      <li className="flex items-center gap-2 text-zinc-600">
                        <MailIcon className="size-4 shrink-0 text-zinc-400" aria-hidden />
                        <a href={`mailto:${order.contact.email}`} className="truncate hover:text-primary hover:underline">
                          {order.contact.email}
                        </a>
                      </li>
                    )}
                    {order.contact.phone && (
                      <li className="flex items-center gap-2 text-zinc-600">
                        <PhoneIcon className="size-4 shrink-0 text-zinc-400" aria-hidden />
                        <a href={`tel:${order.contact.phone}`} className="hover:text-primary hover:underline">
                          {order.contact.phone}
                        </a>
                      </li>
                    )}
                  </ul>
                </Card>
                <Card title="Delivery">
                  <address className="grid gap-0.5 text-sm text-zinc-600 not-italic">
                    <span className="font-medium text-zinc-900">{a.fullName}</span>
                    <span>
                      {a.line1}
                      {a.line2 && `, ${a.line2}`}
                    </span>
                    <span>{[a.area, a.city, a.postalCode].filter(Boolean).join(", ")}</span>
                    <span>{a.phone}</span>
                  </address>
                  <p className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
                    <TruckIcon className="size-4 text-zinc-400" aria-hidden />
                    {delivery?.label ?? order.deliveryMethod}
                    {delivery && <span>· {delivery.eta}</span>}
                  </p>
                </Card>
              </div>

              {order.note && (
                <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <MessageSquareIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <p>
                    <span className="font-medium">Customer note: </span>
                    {order.note}
                  </p>
                </div>
              )}

              <OrderActions key={order.updatedAt} order={order} onUpdated={onUpdated} />

              <Card title="Timeline">
                <ol className="relative grid gap-4 pl-5 before:absolute before:top-1.5 before:bottom-1.5 before:left-[5px] before:w-px before:bg-zinc-200">
                  {[...order.statusHistory].reverse().map((h, i) => (
                    <li key={`${h.at}-${i}`} className="relative text-sm">
                      <span
                        aria-hidden
                        className={cn("absolute top-1.5 -left-5 size-2.5 rounded-full ring-4 ring-white", ORDER_STATUS_META[h.status].dot)}
                      />
                      <p className="font-medium text-zinc-900">{ORDER_STATUS_META[h.status].label}</p>
                      <p className="text-xs text-zinc-500">{formatDate(h.at)}</p>
                      {h.note && <p className="mt-1 rounded-md bg-zinc-50 px-2 py-1 text-xs text-zinc-600">{h.note}</p>}
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </div>
        </D.Popup>
      </D.Portal>
    </D.Root>
  );
}

function Card({ title, aside, children }: { title?: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs">
      {title && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
          {aside && <span className="text-xs text-zinc-500">{aside}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {copied ? <CheckIcon className="size-4 text-emerald-600" aria-hidden /> : <CopyIcon className="size-4" aria-hidden />}
    </button>
  );
}

/** Emails the invoice to the order's own contact address (after a confirmation). */
function EmailInvoiceButton({ order }: { order: AdminOrder }) {
  const [confirming, setConfirming] = useState(false);
  const [send, { isLoading }] = useEmailInvoiceMutation();
  const dispatch = useAppDispatch();
  const to = order.contact.email;

  async function onConfirm() {
    try {
      const res = await send(order.id).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Invoice emailed", description: `Sent to ${res.sentTo}` }));
      setConfirming(false);
    } catch (err) {
      dispatch(toastAdded({ kind: "error", title: "Couldn't email the invoice", description: apiErrorMessage(err) }));
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!to}
        title={order.invoiceSentAt ? `Last emailed ${formatDate(order.invoiceSentAt)}` : undefined}
        onClick={() => setConfirming(true)}
      >
        <MailIcon aria-hidden /> {order.invoiceSentAt ? "Resend invoice" : "Email invoice"}
      </Button>
      <ConfirmModal
        open={confirming}
        onOpenChange={(open) => !isLoading && setConfirming(open)}
        title="Email the invoice?"
        description={`The invoice for ${order.orderNumber} will be sent to ${to}.${
          order.invoiceSentAt ? ` It was last emailed ${timeAgo(order.invoiceSentAt)}.` : ""
        }`}
        confirmLabel="Send invoice"
        pending={isLoading}
        onConfirm={onConfirm}
      />
    </>
  );
}

type OrderUpdate = { status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string; reference?: string };

/**
 * One mutation instance per form/dialog so its error stays local and can be
 * shown inline (failed mutations are also toasted globally).
 */
function useOrderUpdate(order: AdminOrder, onUpdated: (order: AdminOrder) => void) {
  const [updateOrder, state] = useUpdateAdminOrderMutation();
  const dispatch = useAppDispatch();
  async function send(update: OrderUpdate, successTitle = "Order updated"): Promise<boolean> {
    try {
      const updated = await updateOrder({ id: order.id, ...update }).unwrap();
      dispatch(toastAdded({ kind: "success", title: successTitle, description: updated.orderNumber }));
      onUpdated(updated);
      return true;
    } catch {
      return false;
    }
  }
  return { send, isLoading: state.isLoading, error: state.error, reset: state.reset };
}

function InlineError({ error, fallback }: { error: unknown; fallback: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      {apiErrorMessage(error, fallback)}
    </p>
  );
}

/** Fulfilment status (orders:fulfil) and payment actions (orders:payments), each gated separately. */
function OrderActions({ order, onUpdated }: { order: AdminOrder; onUpdated: (order: AdminOrder) => void }) {
  const { can } = useAuth();
  return (
    <div className="grid gap-3">
      {can("orders:fulfil") && <FulfilmentForm order={order} onUpdated={onUpdated} />}
      <PaymentSection order={order} onUpdated={onUpdated} canManage={can("orders:payments")} />
    </div>
  );
}

function FulfilmentForm({ order, onUpdated }: { order: AdminOrder; onUpdated: (order: AdminOrder) => void }) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [note, setNote] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const { send, isLoading, error } = useOrderUpdate(order, onUpdated);
  const locked = FINAL.includes(order.status);
  const changed = status !== order.status;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!changed) return;
    if (status === "cancelled" && !confirmingCancel) {
      setConfirmingCancel(true);
      return;
    }
    void send({ status, note: note.trim() || undefined }).then((ok) => {
      if (!ok) setConfirmingCancel(false);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4">
      <h3 className="text-sm font-semibold">Fulfilment</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Order status"
          htmlFor="update-status"
          hint={locked ? `A ${order.status} order can't change status.` : undefined}
        >
          <NativeSelect
            id="update-status"
            value={status}
            disabled={locked || isLoading}
            onChange={(e) => {
              setStatus(e.target.value as OrderStatus);
              setConfirmingCancel(false);
            }}
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Note (optional)" htmlFor="update-note" hint="Saved in the status history.">
          <Textarea
            id="update-note"
            rows={1}
            maxLength={300}
            value={note}
            disabled={locked}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </div>

      {confirmingCancel && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          Cancelling returns every item to stock and can&apos;t be undone.
          {order.paymentStatus === "paid" && " The payment is not refunded automatically — an admin must issue the refund."} Press
          &ldquo;Confirm cancellation&rdquo; to continue.
        </p>
      )}
      <InlineError error={error} fallback="Couldn't update the order." />

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" size="lg" variant={confirmingCancel ? "destructive" : "default"} disabled={!changed || isLoading}>
          {isLoading ? <Spinner label="Saving" /> : confirmingCancel ? "Confirm cancellation" : "Update status"}
        </Button>
      </div>
    </form>
  );
}

type PaymentDialog = "paid" | "failed" | "pending" | "refund" | null;

function PaymentSection({
  order,
  onUpdated,
  canManage,
}: {
  order: AdminOrder;
  onUpdated: (order: AdminOrder) => void;
  canManage: boolean;
}) {
  const [dialog, setDialog] = useState<PaymentDialog>(null);
  const ps = order.paymentStatus;
  const close = () => setDialog(null);

  return (
    <section aria-labelledby="order-payment" className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="order-payment" className="text-sm font-semibold">
          Payment
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <PaymentStatusBadge status={ps} />
          <span>{PAYMENT_METHOD_LABEL[order.paymentMethod]}</span>
          {order.paymentRef && <span className="font-mono">Ref: {order.paymentRef}</span>}
        </div>
      </div>

      {!canManage ? (
        <p className="text-xs text-muted-foreground">Payments and refunds are handled by an admin.</p>
      ) : ps === "refunded" ? (
        <p className="text-xs text-muted-foreground">This order has been refunded. No further payment changes are possible.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {(ps === "pending" || ps === "failed") && (
            <Button size="lg" onClick={() => setDialog("paid")}>
              <BanknoteIcon aria-hidden /> Mark as paid
            </Button>
          )}
          {ps === "pending" && (
            <Button variant="outline" size="lg" onClick={() => setDialog("failed")}>
              <CircleXIcon aria-hidden /> Mark payment failed
            </Button>
          )}
          {ps === "failed" && (
            <Button variant="outline" size="lg" onClick={() => setDialog("pending")}>
              <RotateCcwIcon aria-hidden /> Reset to pending
            </Button>
          )}
          {ps === "paid" && (
            <Button variant="destructive" size="lg" onClick={() => setDialog("refund")}>
              <Undo2Icon aria-hidden /> Issue refund
            </Button>
          )}
        </div>
      )}

      {canManage && (
        <>
          {dialog === "paid" && <MarkPaidDialog order={order} onUpdated={onUpdated} onClose={close} />}
          {(dialog === "failed" || dialog === "pending") && (
            <PaymentStatusDialog order={order} to={dialog} onUpdated={onUpdated} onClose={close} />
          )}
          {dialog === "refund" && <RefundDialog order={order} onUpdated={onUpdated} onClose={close} />}
        </>
      )}
    </section>
  );
}

function DialogButtons({
  onCancel,
  pending,
  confirmLabel,
  destructive = false,
  disabled = false,
}: {
  onCancel: () => void;
  pending: boolean;
  confirmLabel: string;
  destructive?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button type="submit" size="lg" variant={destructive ? "destructive" : "default"} disabled={pending || disabled}>
        {pending ? <Spinner label="Working" /> : confirmLabel}
      </Button>
    </div>
  );
}

function MarkPaidDialog({ order, onUpdated, onClose }: { order: AdminOrder; onUpdated: (o: AdminOrder) => void; onClose: () => void }) {
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const { send, isLoading, error } = useOrderUpdate(order, onUpdated);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    void send(
      { paymentStatus: "paid", reference: reference.trim() || undefined, note: note.trim() || undefined },
      "Payment recorded",
    ).then((ok) => ok && onClose());
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isLoading && onClose()}
      title="Mark as paid"
      description={`Records ${formatMoney(order.total)} received for ${order.orderNumber} as a payment in the finance ledger.`}
    >
      <form onSubmit={submit} className="grid gap-3">
        {order.paymentMethod === "cod" && (
          <p className="text-sm text-muted-foreground">Only confirm once the cash has actually been collected (or remitted by the courier).</p>
        )}
        <Field label="Reference (optional)" htmlFor="paid-reference" hint="Receipt, courier slip or transaction number.">
          <Input id="paid-reference" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Note (optional)" htmlFor="paid-note">
          <Textarea id="paid-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <InlineError error={error} fallback="Couldn't record the payment." />
        <DialogButtons onCancel={onClose} pending={isLoading} confirmLabel="Mark as paid" />
      </form>
    </Modal>
  );
}

function PaymentStatusDialog({
  order,
  to,
  onUpdated,
  onClose,
}: {
  order: AdminOrder;
  to: "failed" | "pending";
  onUpdated: (o: AdminOrder) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const { send, isLoading, error } = useOrderUpdate(order, onUpdated);
  const failing = to === "failed";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    void send({ paymentStatus: to, note: note.trim() || undefined }, failing ? "Payment marked failed" : "Payment reset to pending").then(
      (ok) => ok && onClose(),
    );
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isLoading && onClose()}
      title={failing ? "Mark payment failed?" : "Reset payment to pending?"}
      description={
        failing
          ? `Use this when payment for ${order.orderNumber} couldn't be collected. You can reset it to pending or mark it paid later.`
          : `${order.orderNumber} will be awaiting payment again.`
      }
    >
      <form onSubmit={submit} className="grid gap-3">
        <Field label="Note (optional)" htmlFor="payment-status-note">
          <Textarea id="payment-status-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <InlineError error={error} fallback="Couldn't update the payment." />
        <DialogButtons
          onCancel={onClose}
          pending={isLoading}
          confirmLabel={failing ? "Mark failed" : "Reset to pending"}
          destructive={failing}
        />
      </form>
    </Modal>
  );
}

function RefundDialog({ order, onUpdated, onClose }: { order: AdminOrder; onUpdated: (o: AdminOrder) => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const canCancel = !FINAL.includes(order.status);
  const [alsoCancel, setAlsoCancel] = useState(canCancel);
  const { send, isLoading, error } = useOrderUpdate(order, onUpdated);
  const trimmed = reason.trim();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    void send(
      { paymentStatus: "refunded", note: trimmed, ...(canCancel && alsoCancel ? { status: "cancelled" as const } : {}) },
      "Refund issued",
    ).then((ok) => ok && onClose());
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isLoading && onClose()}
      title={`Refund ${formatMoney(order.total)}?`}
      description={`A refund entry of −${formatMoney(order.total)} is recorded in the finance ledger for ${order.orderNumber}. This can't be undone.`}
    >
      <form onSubmit={submit} className="grid gap-3">
        <Field label="Reason" htmlFor="refund-reason" hint="Required. Saved with the ledger entry.">
          <Textarea
            id="refund-reason"
            rows={3}
            required
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {canCancel ? (
          <label htmlFor="refund-cancel" className="flex items-start gap-2 text-sm">
            <input
              id="refund-cancel"
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              checked={alsoCancel}
              onChange={(e) => setAlsoCancel(e.target.checked)}
            />
            <span>
              Also cancel the order and restock items
              <span className="block text-xs text-muted-foreground">Every item goes back into stock. Leave unticked if the goods are already with the customer.</span>
            </span>
          </label>
        ) : (
          <p className="text-xs text-muted-foreground">This order is {order.status}, so its fulfilment status stays as it is.</p>
        )}
        <InlineError error={error} fallback="Couldn't issue the refund." />
        <DialogButtons onCancel={onClose} pending={isLoading} confirmLabel="Issue refund" destructive disabled={!trimmed} />
      </form>
    </Modal>
  );
}
