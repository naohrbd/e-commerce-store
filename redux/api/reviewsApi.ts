import { api } from "@/redux/api/baseApi";
import type { ReviewInput } from "@/lib/validation";
import type { AdminReview, AdminReviewList, Review, ReviewEligibility, ReviewPage } from "@/types";

export interface ReviewListArgs {
  slug: string;
  sort?: "newest" | "highest" | "lowest";
  rating?: number;
}

export interface AdminReviewFilters {
  status?: "published" | "hidden";
  rating?: number;
  replied?: "yes" | "no";
  q?: string;
}

const clean = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));

/**
 * Product reviews. Writing one requires a delivered order (enforced by the
 * server); replies and hiding require the reviews:moderate permission.
 */
export const reviewsApi = api.injectEndpoints({
  endpoints: (build) => ({
    listProductReviews: build.infiniteQuery<ReviewPage, ReviewListArgs, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.nextCursor },
      query: ({ queryArg: { slug, ...rest }, pageParam }) => ({
        url: `/products/${encodeURIComponent(slug)}/reviews`,
        params: clean({ ...rest, cursor: pageParam ?? undefined }),
      }),
      providesTags: (_r, _e, { slug }) => [{ type: "Reviews", id: slug }],
    }),
    getMyReview: build.query<ReviewEligibility, string>({
      query: (slug) => `/products/${encodeURIComponent(slug)}/reviews/mine`,
      providesTags: (_r, _e, slug) => [{ type: "MyReview", id: slug }],
    }),
    saveReview: build.mutation<Review, { slug: string } & ReviewInput>({
      query: ({ slug, ...body }) => ({ url: `/products/${encodeURIComponent(slug)}/reviews`, method: "POST", body }),
      invalidatesTags: (_r, _e, { slug }) => [
        { type: "Reviews", id: slug },
        { type: "MyReview", id: slug },
        "AdminReviews",
      ],
    }),
    deleteMyReview: build.mutation<{ ok: true }, string>({
      query: (slug) => ({ url: `/products/${encodeURIComponent(slug)}/reviews/mine`, method: "DELETE" }),
      invalidatesTags: (_r, _e, slug) => [{ type: "Reviews", id: slug }, { type: "MyReview", id: slug }, "AdminReviews"],
    }),

    // ---- staff (reviews:moderate) ----
    listAdminReviews: build.infiniteQuery<AdminReviewList, AdminReviewFilters, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.nextCursor },
      query: ({ queryArg, pageParam }) => ({
        url: "/admin/reviews",
        params: clean({ ...queryArg, cursor: pageParam ?? undefined }),
      }),
      providesTags: ["AdminReviews"],
    }),
    replyToReview: build.mutation<AdminReview, { id: string; body: string; slug?: string }>({
      query: ({ id, body }) => ({ url: `/admin/reviews/${id}/reply`, method: "PUT", body: { body } }),
      invalidatesTags: (_r, _e, { slug }) => ["AdminReviews", ...(slug ? [{ type: "Reviews" as const, id: slug }] : [])],
    }),
    deleteReviewReply: build.mutation<AdminReview, { id: string; slug?: string }>({
      query: ({ id }) => ({ url: `/admin/reviews/${id}/reply`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { slug }) => ["AdminReviews", ...(slug ? [{ type: "Reviews" as const, id: slug }] : [])],
    }),
    setReviewStatus: build.mutation<AdminReview, { id: string; status: "published" | "hidden"; slug?: string }>({
      query: ({ id, status }) => ({ url: `/admin/reviews/${id}`, method: "PATCH", body: { status } }),
      invalidatesTags: (_r, _e, { slug }) => [
        "AdminReviews",
        "AdminProducts",
        ...(slug ? [{ type: "Reviews" as const, id: slug }] : []),
      ],
    }),
  }),
});

export const {
  useListProductReviewsInfiniteQuery,
  useGetMyReviewQuery,
  useSaveReviewMutation,
  useDeleteMyReviewMutation,
  useListAdminReviewsInfiniteQuery,
  useReplyToReviewMutation,
  useDeleteReviewReplyMutation,
  useSetReviewStatusMutation,
} = reviewsApi;
