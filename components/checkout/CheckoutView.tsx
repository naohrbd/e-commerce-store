"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon, BanknoteIcon, CreditCardIcon, LockIcon, ShoppingBagIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Textarea } from "@/components/ui/input";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { AddressFields, addressToFormValues, cleanAddress } from "@/components/account/AddressFields";
import { AddressBlock } from "@/components/account/AddressBlock";
import { OrderItemsList } from "@/components/account/OrderItemsList";
import { PromoCodeForm } from "@/components/cart/PromoCodeForm";
import { CheckoutTotals } from "@/components/checkout/CheckoutTotals";
import { useGetCartQuery } from "@/redux/api/cartApi";
import { usePlaceOrderMutation } from "@/redux/api/ordersApi";
import { useGetProfileQuery } from "@/redux/api/profileApi";
import { apiErrorCode, apiErrorMessage } from "@/redux/api/baseApi";
import { checkoutSchema, shippingAddressSchema } from "@/lib/validation";
import { DELIVERY_METHODS, FREE_SHIPPING_THRESHOLD, type DeliveryMethod } from "@/lib/shop-config";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const formSchema = shippingAddressSchema.extend({
  note: checkoutSchema.shape.note,
  saveAddress: checkoutSchema.shape.saveAddress,
});

const EMPTY = {
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  area: "",
  postalCode: "",
  note: "",
  saveAddress: false,
};

/** Server 409s meaning "your cart is no longer what you reviewed" → new attempt, new key. */
const CART_CONFLICTS = new Set(["cart_changed", "out_of_stock", "promo_invalid", "cart_empty"]);

const NEW_ADDRESS = "new";
const FORM_ID = "checkout-form";

const radioCard =
  "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-white/60 p-4 transition-colors hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40 dark:bg-white/5";

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  const id = `checkout-step-${step}`;
  return (
    <section aria-labelledby={id} className="surface grid gap-4 rounded-2xl p-5 sm:p-6">
      <h2 id={id} className="flex items-center gap-3 text-lg font-semibold">
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">
          {step}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]" aria-busy>
      <div className="grid gap-6">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
      <Skeleton className="h-[28rem] rounded-2xl" />
    </div>
  );
}

export function CheckoutView() {
  const router = useRouter();
  const [method, setMethod] = useState<DeliveryMethod>("standard");
  // The server prices the cart for the chosen delivery method.
  const { data: cart, isLoading: cartLoading, isFetching: cartFetching, isError: cartError, refetch } =
    useGetCartQuery(method);
  const { data: profile, isLoading: profileLoading } = useGetProfileQuery();
  const [placeOrder, { isLoading: placing }] = usePlaceOrderMutation();

  const [picked, setPicked] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<{ message: string; cartConflict: boolean } | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  // One idempotency key per checkout attempt: created lazily on the first
  // submit and reused for retries / double clicks so the server returns the
  // same order instead of creating a duplicate. Cleared only when the cart changes.
  const idempotencyKey = useRef<string | null>(null);
  const inFlight = useRef(false);
  const prefilled = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm({ resolver: zodResolver(formSchema), defaultValues: EMPTY });

  const addresses = profile?.addresses ?? [];
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const selection = picked ?? defaultAddress?.id ?? NEW_ADDRESS;

  // Prefill once from the default saved address (or the profile's name/phone).
  useEffect(() => {
    if (!profile || prefilled.current) return;
    prefilled.current = true;
    const saved = profile.addresses.find((a) => a.isDefault) ?? profile.addresses[0];
    reset({
      ...getValues(),
      ...(saved ? addressToFormValues(saved) : { fullName: profile.name, phone: profile.phone ?? "" }),
    });
  }, [profile, reset, getValues]);

  const pickAddress = (id: string) => {
    setPicked(id);
    const saved = addresses.find((a) => a.id === id);
    const { note } = getValues();
    reset({
      ...EMPTY,
      note,
      ...(saved
        ? addressToFormValues(saved)
        : { fullName: profile?.name ?? "", phone: profile?.phone ?? "" }),
    });
  };

  type FormValues = Parameters<Parameters<typeof handleSubmit>[0]>[0];
  const submit = async ({ note, saveAddress, ...address }: FormValues) => {
    if (!cart || cart.hasIssues || cart.lines.length === 0 || inFlight.current) return;
    inFlight.current = true;
    setSubmitError(null);
    idempotencyKey.current ??= crypto.randomUUID();
    try {
      const order = await placeOrder({
        idempotencyKey: idempotencyKey.current,
        shippingAddress: cleanAddress(address),
        deliveryMethod: method,
        paymentMethod: "cod",
        note: note || undefined,
        saveAddress: selection === NEW_ADDRESS ? Boolean(saveAddress) : undefined,
      }).unwrap();
      setPlacedOrderId(order.id);
      router.replace(`/checkout/success?order=${encodeURIComponent(order.id)}`);
    } catch (err) {
      const code = apiErrorCode(err);
      const cartConflict = Boolean(code && CART_CONFLICTS.has(code));
      if (cartConflict) {
        // The cart changed: the next attempt is a new order, so it needs a new key.
        idempotencyKey.current = null;
        refetch();
      }
      setSubmitError({ message: apiErrorMessage(err, "We couldn't place your order. Please try again."), cartConflict });
    } finally {
      inFlight.current = false;
    }
  };
  // handleSubmit is invoked inside the event handler so refs are only touched on submit.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => handleSubmit(submit)(e);

  if (placedOrderId) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Spinner className="size-6" label="Opening your order" />
        <p>Order placed — taking you to your confirmation…</p>
      </div>
    );
  }

  if (cartLoading || profileLoading) return <CheckoutSkeleton />;

  if (cartError || !cart) {
    return (
      <div role="alert" className="surface mx-auto grid max-w-md gap-3 rounded-2xl p-8 text-center">
        <p className="font-medium">We couldn&apos;t load your cart.</p>
        <Button variant="outline" className="mx-auto" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="surface mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl px-6 py-16 text-center">
        <ShoppingBagIcon className="size-12 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Your cart is empty</h2>
        <p className="text-sm text-muted-foreground">Add a few items before checking out.</p>
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Continue shopping
        </Link>
      </div>
    );
  }

  const canPlace = !cart.hasIssues && !placing && !cartFetching;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className="grid gap-6">
        <Section step={1} title="Delivery address">
          {addresses.length > 0 && (
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Choose a saved address</legend>
              {addresses.map((a) => (
                <label key={a.id} className={radioCard}>
                  <input
                    type="radio"
                    name="address-choice"
                    value={a.id}
                    checked={selection === a.id}
                    onChange={() => pickAddress(a.id)}
                    className="mt-1 size-4 accent-primary"
                  />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      {a.label || a.fullName}
                      {a.isDefault && <Badge variant="secondary">Default</Badge>}
                    </span>
                    <AddressBlock address={a} className="text-muted-foreground" />
                  </div>
                </label>
              ))}
              <label className={radioCard}>
                <input
                  type="radio"
                  name="address-choice"
                  value={NEW_ADDRESS}
                  checked={selection === NEW_ADDRESS}
                  onChange={() => pickAddress(NEW_ADDRESS)}
                  className="mt-1 size-4 accent-primary"
                />
                <span className="text-sm font-semibold">Use a new address</span>
              </label>
            </fieldset>
          )}

          <div className="grid gap-4">
            {addresses.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {selection === NEW_ADDRESS
                  ? "Enter the address for this order."
                  : "You can adjust these details for this order — your saved address won't change."}
              </p>
            )}
            <AddressFields idPrefix="ship" register={register} errors={errors} disabled={placing} />
            {selection === NEW_ADDRESS && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-primary" {...register("saveAddress")} />
                Save this address to my account
              </label>
            )}
          </div>
        </Section>

        <Section step={2} title="Delivery method">
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="sr-only">Delivery method</legend>
            {(Object.keys(DELIVERY_METHODS) as DeliveryMethod[]).map((key) => {
              const m = DELIVERY_METHODS[key];
              return (
                <label key={key} className={radioCard}>
                  <input
                    type="radio"
                    name="delivery"
                    value={key}
                    checked={method === key}
                    onChange={() => {
                      setMethod(key);
                      setSubmitError(null);
                    }}
                    className="mt-1 size-4 accent-primary"
                  />
                  <div className="grid gap-0.5">
                    <span className="text-sm font-semibold">{m.label}</span>
                    <span className="text-xs text-muted-foreground">{m.eta}</span>
                    <span className="text-sm font-medium tabular-nums">{formatMoney(m.fee)}</span>
                    {key === "standard" && (
                      <span className="text-xs text-success">Free on orders over {formatMoney(FREE_SHIPPING_THRESHOLD)}</span>
                    )}
                  </div>
                </label>
              );
            })}
          </fieldset>
        </Section>

        <Section step={3} title="Payment">
          <fieldset className="grid gap-2">
            <legend className="sr-only">Payment method</legend>
            <label className={radioCard}>
              <input type="radio" name="payment" value="cod" checked readOnly className="mt-1 size-4 accent-primary" />
              <BanknoteIcon className="mt-0.5 size-5 text-primary" />
              <div className="grid gap-0.5">
                <span className="text-sm font-semibold">Cash on Delivery</span>
                <span className="text-xs text-muted-foreground">Pay in cash when your order arrives.</span>
              </div>
            </label>
            <label className={cn(radioCard, "cursor-not-allowed opacity-60 hover:border-border")}>
              <input type="radio" name="payment" value="online" disabled className="mt-1 size-4" />
              <CreditCardIcon className="mt-0.5 size-5" />
              <div className="grid gap-0.5">
                <span className="text-sm font-semibold">Card / mobile banking</span>
                <span className="text-xs text-muted-foreground">Online payment coming soon.</span>
              </div>
            </label>
          </fieldset>
          <Field
            label="Order note (optional)"
            htmlFor="checkout-note"
            error={errors.note?.message}
            hint="Delivery instructions, e.g. call before arriving."
          >
            <Textarea
              id="checkout-note"
              maxLength={500}
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={errors.note ? "checkout-note-error" : undefined}
              disabled={placing}
              {...register("note")}
            />
          </Field>
        </Section>
      </form>

      <aside aria-labelledby="review-heading" className="glass grid gap-5 rounded-2xl p-5 lg:sticky lg:top-24">
        <div className="flex items-center justify-between">
          <h2 id="review-heading" className="text-lg font-semibold">
            Review your order
          </h2>
          <Link href="/cart" className="text-sm text-primary hover:underline">
            Edit cart
          </Link>
        </div>

        {cart.hasIssues && (
          <div role="alert" className="flex gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            <p>
              Some items changed (stock or price).{" "}
              <Link href="/cart" className="font-semibold underline">
                Review your cart
              </Link>{" "}
              before placing the order.
            </p>
          </div>
        )}

        <div className="max-h-80 overflow-y-auto pr-1">
          <OrderItemsList items={cart.lines} />
        </div>

        <PromoCodeForm promo={cart.promo} delivery={method} idPrefix="checkout-promo" />

        <div className={cn("transition-opacity", cartFetching && "opacity-60")} aria-busy={cartFetching}>
          <CheckoutTotals totals={cart.totals} />
        </div>

        {submitError && (
          <div role="alert" className="grid gap-1 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <p className="font-medium">{submitError.message}</p>
            {submitError.cartConflict && (
              <Link href="/cart" className="font-semibold underline">
                Go back to your cart
              </Link>
            )}
          </div>
        )}

        <Button type="submit" form={FORM_ID} size="xl" className="w-full" disabled={!canPlace} aria-busy={placing}>
          {placing ? (
            <>
              <Spinner className="size-5" label="Placing order" /> Placing order…
            </>
          ) : (
            <>
              <LockIcon /> Place order · {formatMoney(cart.totals.total)}
            </>
          )}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          You&apos;ll pay {formatMoney(cart.totals.total)} in cash on delivery. Final amounts are confirmed by our server.
        </p>
      </aside>
    </div>
  );
}
