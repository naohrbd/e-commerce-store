import { api } from "@/redux/api/baseApi";
import type { DeliveryMethod } from "@/lib/shop-config";
import type { Cart } from "@/types";

type WithDelivery<T> = T & { delivery?: DeliveryMethod };

/**
 * The server prices the cart on every response, so mutations simply write the
 * returned cart into the cache (no refetch round-trip). Quantity changes are
 * applied optimistically and rolled back if the server rejects them.
 */
export const cartApi = api.injectEndpoints({
  endpoints: (build) => {
    const writeCart =
      (delivery: DeliveryMethod = "standard") =>
      async (
        _arg: unknown,
        { dispatch, queryFulfilled }: { dispatch: (a: unknown) => unknown; queryFulfilled: Promise<{ data: Cart }> },
      ) => {
        try {
          const { data } = await queryFulfilled;
          dispatch(cartApi.util.upsertQueryData("getCart", delivery, data));
        } catch {
          /* error surfaced by the component / toast listener */
        }
      };

    return {
      getCart: build.query<Cart, DeliveryMethod | void>({
        query: (delivery) => ({ url: "/cart", params: { delivery: delivery ?? "standard" } }),
        // `void` and "standard" must share one cache entry.
        serializeQueryArgs: ({ queryArgs }) => queryArgs ?? "standard",
        providesTags: ["Cart"],
      }),

      addToCart: build.mutation<Cart, WithDelivery<{ variantId: string; quantity: number }>>({
        query: ({ delivery, ...body }) => ({ url: "/cart/items", method: "POST", body, params: { delivery: delivery ?? "standard" } }),
        onQueryStarted: (arg, api) => writeCart(arg.delivery)(arg, api),
      }),

      updateCartItem: build.mutation<Cart, WithDelivery<{ variantId: string; quantity: number }>>({
        query: ({ variantId, quantity, delivery }) => ({
          url: `/cart/items/${variantId}`,
          method: "PATCH",
          body: { quantity },
          params: { delivery: delivery ?? "standard" },
        }),
        async onQueryStarted({ variantId, quantity, delivery = "standard" }, { dispatch, queryFulfilled }) {
          const patch = dispatch(
            cartApi.util.updateQueryData("getCart", delivery, (draft) => {
              const line = draft.lines.find((l) => l.variantId === variantId);
              if (!line) return;
              const diff = quantity - line.quantity;
              line.quantity = quantity;
              line.lineTotal = line.unitPrice * quantity;
              draft.totals.itemCount += diff;
              draft.totals.subtotal += line.unitPrice * diff;
              draft.totals.total += line.unitPrice * diff;
              if (quantity === 0) draft.lines = draft.lines.filter((l) => l.variantId !== variantId);
            }),
          );
          try {
            const { data } = await queryFulfilled;
            dispatch(cartApi.util.upsertQueryData("getCart", delivery, data));
          } catch {
            patch.undo();
          }
        },
      }),

      removeCartItem: build.mutation<Cart, WithDelivery<{ variantId: string }>>({
        query: ({ variantId, delivery }) => ({
          url: `/cart/items/${variantId}`,
          method: "DELETE",
          params: { delivery: delivery ?? "standard" },
        }),
        async onQueryStarted({ variantId, delivery = "standard" }, { dispatch, queryFulfilled }) {
          const patch = dispatch(
            cartApi.util.updateQueryData("getCart", delivery, (draft) => {
              const line = draft.lines.find((l) => l.variantId === variantId);
              if (!line) return;
              draft.lines = draft.lines.filter((l) => l.variantId !== variantId);
              draft.totals.itemCount -= line.quantity;
            }),
          );
          try {
            const { data } = await queryFulfilled;
            dispatch(cartApi.util.upsertQueryData("getCart", delivery, data));
          } catch {
            patch.undo();
          }
        },
      }),

      applyPromo: build.mutation<Cart, WithDelivery<{ code: string }>>({
        query: ({ code, delivery }) => ({ url: "/cart/promo", method: "POST", body: { code }, params: { delivery: delivery ?? "standard" } }),
        onQueryStarted: (arg, api) => writeCart(arg.delivery)(arg, api),
        // Other delivery-method cache entries need re-pricing too.
        invalidatesTags: (result) => (result ? ["Cart"] : []),
      }),

      removePromo: build.mutation<Cart, WithDelivery<object>>({
        query: ({ delivery }) => ({ url: "/cart/promo", method: "DELETE", params: { delivery: delivery ?? "standard" } }),
        onQueryStarted: (arg, api) => writeCart(arg.delivery)(arg, api),
        invalidatesTags: (result) => (result ? ["Cart"] : []),
      }),
    };
  },
});

export const {
  useGetCartQuery,
  useAddToCartMutation,
  useUpdateCartItemMutation,
  useRemoveCartItemMutation,
  useApplyPromoMutation,
  useRemovePromoMutation,
} = cartApi;

/** Memoised selector for the header badge, reading the shared cart cache. */
export const selectCartResult = cartApi.endpoints.getCart.select("standard");
