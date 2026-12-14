import { api } from "@/redux/api/baseApi";
import type { OrderStatus, PaymentStatus } from "@/lib/shop-config";
import type { AttributeInput, AttributePatch, HomeLayout, ProductInput, PromotionInput, StoreProfile } from "@/lib/validation";
import type { ThemeId } from "@/lib/themes";
import type {
  AdminOrder,
  AdminOrderSummary,
  AdminOverview,
  AnalyticsSummary,
  AdminProductPage,
  AdminUser,
  AdminUserList,
  Attribute,
  FinanceSummary,
  LedgerPage,
  Paginated,
  ProductCard,
  ProductDetail,
  Promotion,
} from "@/types";
import type { AdminUserUpdate } from "@/lib/validation";
import type { Role } from "@/lib/permissions";

export interface AdminProductRow extends ProductCard {
  isActive: boolean;
  skus: string[];
  updatedAt: string;
}

/** Cloudinary subfolder; "content" = home page images (needs design:manage). */
export type UploadKind = "products" | "variants" | "content";

export interface SignedUpload {
  uploadUrl: string;
  apiKey: string;
  signature: string;
  params: Record<string, string>;
}

export interface AdminProductFilters {
  q?: string;
  status?: "all" | "active" | "draft";
  category?: string;
  subcategory?: string;
  brand?: string;
  color?: string;
  stock?: "all" | "in" | "low" | "out";
  sort?: "updated" | "newest" | "name" | "price_asc" | "price_desc" | "stock_asc";
  page?: number;
  pageSize?: 10 | 25 | 50;
}

export interface AdminUserFilters {
  role?: Role;
  status?: "active" | "disabled";
  q?: string;
}

export interface LedgerFilters {
  type?: "payment" | "refund";
  from?: string;
  to?: string;
  q?: string;
}

export interface AdminOrderFilters {
  status?: OrderStatus;
  q?: string;
  from?: string;
  to?: string;
}

const clean = (o: object) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));

/**
 * Admin endpoints. Hiding these in the UI is not security — every route
 * behind them calls requireAdmin(), which re-checks the role in the database.
 */
export const adminApi = api.injectEndpoints({
  endpoints: (build) => ({
    listAdminProducts: build.query<AdminProductPage, AdminProductFilters>({
      query: (filters) => ({ url: "/admin/products", params: clean(filters) }),
      providesTags: ["AdminProducts"],
    }),
    /** Toggle a colour (or all variants) on/off — the product manager's swatch grid. */
    setVariantsActive: build.mutation<{ ok: true }, { id: string; color?: string; isActive: boolean }>({
      query: ({ id, ...body }) => ({ url: `/admin/products/${id}/variants/status`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { id }) => ["AdminProducts", { type: "AdminProducts", id }, "Facets", "Overview"],
    }),
    getAdminProduct: build.query<ProductDetail, string>({
      query: (id) => `/admin/products/${id}`,
      providesTags: (_r, _e, id) => [{ type: "AdminProducts", id }],
    }),
    createProduct: build.mutation<ProductDetail, ProductInput>({
      query: (body) => ({ url: "/admin/products", method: "POST", body }),
      invalidatesTags: ["AdminProducts", "Facets"],
    }),
    updateProduct: build.mutation<ProductDetail, { id: string; body: Partial<ProductInput> }>({
      query: ({ id, body }) => ({ url: `/admin/products/${id}`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { id }) => ["AdminProducts", { type: "AdminProducts", id }, "Facets"],
    }),
    deleteProduct: build.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/admin/products/${id}`, method: "DELETE" }),
      invalidatesTags: ["AdminProducts", "Facets"],
    }),

    listAdminOrders: build.infiniteQuery<Paginated<AdminOrder>, AdminOrderFilters, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.nextCursor },
      query: ({ queryArg, pageParam }) => ({
        url: "/admin/orders",
        params: clean({ ...queryArg, cursor: pageParam ?? undefined }),
      }),
      providesTags: ["AdminOrders"],
    }),
    getAdminOrderSummary: build.query<AdminOrderSummary, Omit<AdminOrderFilters, "status">>({
      query: (filters) => ({ url: "/admin/orders/summary", params: clean(filters) }),
      providesTags: ["AdminOrders"],
    }),
    updateAdminOrder: build.mutation<
      AdminOrder,
      { id: string; status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string; reference?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/admin/orders/${id}`, method: "PATCH", body }),
      // Payments/refunds/cancellations move money and stock figures too.
      invalidatesTags: ["AdminOrders", "Finance", "Overview"],
    }),

    /** Printable invoice HTML (see lib/invoice/template.ts). */
    getAdminInvoice: build.query<string, string>({
      query: (id) => ({ url: `/admin/orders/${id}/invoice`, responseHandler: "text" }),
      keepUnusedDataFor: 0,
    }),
    emailInvoice: build.mutation<{ sentTo: string; sentAt: string; messageId: string | null }, string>({
      query: (id) => ({ url: `/admin/orders/${id}/invoice/email`, method: "POST" }),
      invalidatesTags: ["AdminOrders"],
    }),

    listPromotions: build.query<Promotion[], void>({
      query: () => "/admin/promotions",
      providesTags: ["Promotions"],
    }),
    createPromotion: build.mutation<Promotion, PromotionInput>({
      query: (body) => ({ url: "/admin/promotions", method: "POST", body }),
      invalidatesTags: ["Promotions"],
    }),
    updatePromotion: build.mutation<Promotion, { id: string; body: PromotionInput }>({
      query: ({ id, body }) => ({ url: `/admin/promotions/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Promotions"],
    }),
    deactivatePromotion: build.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/admin/promotions/${id}`, method: "DELETE" }),
      invalidatesTags: ["Promotions"],
    }),

    // Attributes: renames cascade to products, so product lists & facets refetch too.
    listAttributes: build.query<Attribute[], void>({
      query: () => "/admin/attributes",
      providesTags: ["Attributes"],
    }),
    createAttribute: build.mutation<Attribute, AttributeInput>({
      query: (body) => ({ url: "/admin/attributes", method: "POST", body }),
      invalidatesTags: ["Attributes", "Facets"],
    }),
    updateAttribute: build.mutation<Attribute, { id: string; body: AttributePatch }>({
      query: ({ id, body }) => ({ url: `/admin/attributes/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Attributes", "AdminProducts", "Facets"],
    }),
    deleteAttribute: build.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/admin/attributes/${id}`, method: "DELETE" }),
      invalidatesTags: ["Attributes", "Facets"],
    }),
    importAttributes: build.mutation<{ created: number }, void>({
      query: () => ({ url: "/admin/attributes/import", method: "POST" }),
      invalidatesTags: ["Attributes"],
    }),

    // ---- Overview (any staff) ----
    getAdminOverview: build.query<AdminOverview, void>({
      query: () => "/admin/overview",
      providesTags: ["Overview"],
    }),

    // ---- Users (admin only: users:read / users:manage) ----
    listUsers: build.infiniteQuery<AdminUserList, AdminUserFilters, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.nextCursor },
      query: ({ queryArg, pageParam }) => ({
        url: "/admin/users",
        params: clean({ ...queryArg, cursor: pageParam ?? undefined }),
      }),
      providesTags: ["Users"],
    }),
    updateUser: build.mutation<AdminUser, { id: string } & AdminUserUpdate>({
      query: ({ id, ...body }) => ({ url: `/admin/users/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Users"],
    }),

    // ---- Finance (admin only: finance:read) ----
    getFinanceSummary: build.query<FinanceSummary, { from: string; to: string }>({
      query: (range) => ({ url: "/admin/finance/summary", params: range }),
      providesTags: ["Finance"],
    }),
    listLedger: build.infiniteQuery<LedgerPage, LedgerFilters, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.nextCursor },
      query: ({ queryArg, pageParam }) => ({
        url: "/admin/finance/transactions",
        params: clean({ ...queryArg, cursor: pageParam ?? undefined }),
      }),
      providesTags: ["Finance"],
    }),
    /** CSV text (auth goes through the normal reauth pipeline, so no token in URLs). */
    exportFinanceCsv: build.mutation<string, { kind: "orders" | "transactions"; from: string; to: string }>({
      query: (params) => ({ url: "/admin/finance/export", params, responseHandler: "text" }),
    }),

    // ---- Visitor analytics (admin only: analytics:read) ----
    getAnalyticsSummary: build.query<AnalyticsSummary, { from: string; to: string }>({
      query: (range) => ({ url: "/admin/analytics/summary", params: range }),
      providesTags: ["Analytics"],
      keepUnusedDataFor: 120,
    }),

    signImageUpload: build.mutation<SignedUpload, { kind: UploadKind }>({
      query: (body) => ({ url: "/admin/uploads/sign", method: "POST", body }),
    }),

    // ---- Store profile (admin only)
    getStoreProfile: build.query<StoreProfile, void>({
      query: () => "/admin/settings/store",
      providesTags: ["Design"],
    }),
    updateStoreProfile: build.mutation<StoreProfile, StoreProfile>({
      query: (body) => ({ url: "/admin/settings/store", method: "PUT", body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(adminApi.util.upsertQueryData("getStoreProfile", undefined, data));
      },
    }),

    // ---- Store design (admin only)
    getSiteTheme: build.query<{ themeId: ThemeId }, void>({
      query: () => "/admin/design/theme",
      providesTags: ["Design"],
    }),
    updateSiteTheme: build.mutation<{ themeId: ThemeId }, { themeId: ThemeId }>({
      query: (body) => ({ url: "/admin/design/theme", method: "PUT", body }),
      // Update the cached value directly: no refetch flash on the theme cards.
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(adminApi.util.upsertQueryData("getSiteTheme", undefined, data));
      },
    }),
    getHomeLayout: build.query<HomeLayout, void>({
      query: () => "/admin/design/home",
      providesTags: ["Design"],
    }),
    updateHomeLayout: build.mutation<HomeLayout, HomeLayout>({
      query: (body) => ({ url: "/admin/design/home", method: "PUT", body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(adminApi.util.upsertQueryData("getHomeLayout", undefined, data));
      },
    }),
  }),
});

export const {
  useListAdminProductsQuery,
  useSetVariantsActiveMutation,
  useGetAdminProductQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useListAdminOrdersInfiniteQuery,
  useUpdateAdminOrderMutation,
  useGetAdminOrderSummaryQuery,
  useLazyGetAdminInvoiceQuery,
  useEmailInvoiceMutation,
  useListPromotionsQuery,
  useCreatePromotionMutation,
  useUpdatePromotionMutation,
  useDeactivatePromotionMutation,
  useListAttributesQuery,
  useCreateAttributeMutation,
  useUpdateAttributeMutation,
  useDeleteAttributeMutation,
  useImportAttributesMutation,
  useSignImageUploadMutation,
  useGetAdminOverviewQuery,
  useListUsersInfiniteQuery,
  useUpdateUserMutation,
  useGetFinanceSummaryQuery,
  useListLedgerInfiniteQuery,
  useExportFinanceCsvMutation,
  useGetAnalyticsSummaryQuery,
  useGetSiteThemeQuery,
  useGetStoreProfileQuery,
  useUpdateStoreProfileMutation,
  useUpdateSiteThemeMutation,
  useGetHomeLayoutQuery,
  useUpdateHomeLayoutMutation,
} = adminApi;
