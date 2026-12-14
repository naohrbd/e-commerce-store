import { api } from "@/redux/api/baseApi";
import type { CatalogFacets, ProductDetail, ProductListParams, ProductListResponse } from "@/types";

import { toProductSearchParams } from "@/components/products/catalog-params";

// Pure helper lives in catalog-params so server components can use it without Redux.
export { toProductSearchParams };

export const catalogApi = api.injectEndpoints({
  endpoints: (build) => ({
    /**
     * Cursor-paginated infinite query. Each distinct filter set is its own
     * cache entry, so a slow response for an old search can never overwrite
     * the results of a newer one, and pages can't be duplicated.
     */
    getProducts: build.infiniteQuery<ProductListResponse, ProductListParams, string | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
        // No maxPages: the grid keeps every loaded page so items never vanish above the fold.
      },
      query: ({ queryArg, pageParam }) => ({
        url: "/products",
        params: { ...toProductSearchParams(queryArg), ...(pageParam ? { cursor: pageParam } : {}) },
      }),
      keepUnusedDataFor: 300,
    }),
    getFacets: build.query<CatalogFacets, void>({
      query: () => "/products/facets",
      providesTags: ["Facets"],
      keepUnusedDataFor: 3600,
    }),
    getProduct: build.query<ProductDetail, string>({
      query: (slug) => `/products/${encodeURIComponent(slug)}`,
    }),
  }),
});

export const { useGetProductsInfiniteQuery, useGetFacetsQuery, useGetProductQuery } = catalogApi;
