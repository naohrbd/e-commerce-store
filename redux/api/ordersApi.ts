import { api } from "@/redux/api/baseApi";
import type { CheckoutInput } from "@/lib/validation";
import type { Order, OrderSummary, Paginated } from "@/types";

export const ordersApi = api.injectEndpoints({
  endpoints: (build) => ({
    placeOrder: build.mutation<Order, CheckoutInput>({
      query: (body) => ({ url: "/checkout", method: "POST", body }),
      // Cart is checked out and stock changed — drop stale views.
      invalidatesTags: (result) => (result ? ["Cart", "Orders"] : []),
    }),
    getMyOrders: build.infiniteQuery<Paginated<OrderSummary>, void, string | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last) => last.nextCursor,
      },
      query: ({ pageParam }) => ({ url: "/orders", params: pageParam ? { cursor: pageParam } : {} }),
      providesTags: ["Orders"],
    }),
    /** Printable invoice HTML for one of the caller's orders (see lib/invoice/template.ts). */
    getOrderInvoice: build.query<string, string>({
      query: (id) => ({ url: `/orders/${id}/invoice`, responseHandler: "text" }),
      keepUnusedDataFor: 0,
    }),
    getOrder: build.query<Order, string>({
      query: (id) => `/orders/${id}`,
      providesTags: (_r, _e, id) => [{ type: "Order", id }],
    }),
  }),
});

export const {
  usePlaceOrderMutation,
  useGetMyOrdersInfiniteQuery,
  useGetOrderQuery,
  useLazyGetOrderInvoiceQuery,
} = ordersApi;
