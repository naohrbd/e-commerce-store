import { api } from "@/redux/api/baseApi";
import { userUpdated } from "@/redux/features/auth/authSlice";
import type { AddressInput, ProfileUpdateInput } from "@/lib/validation";
import type { UserProfile } from "@/types";

export const profileApi = api.injectEndpoints({
  endpoints: (build) => {
    /** Every profile mutation returns the full profile — write it straight to the cache. */
    const syncProfile = async (
      _arg: unknown,
      { dispatch, queryFulfilled }: { dispatch: (a: unknown) => unknown; queryFulfilled: Promise<{ data: UserProfile }> },
    ) => {
      try {
        const { data } = await queryFulfilled;
        dispatch(profileApi.util.upsertQueryData("getProfile", undefined, data));
        dispatch(userUpdated({ name: data.name, photoURL: data.photoURL }));
      } catch {
        /* handled by caller */
      }
    };

    return {
      getProfile: build.query<UserProfile, void>({
        query: () => "/profile",
        providesTags: ["Profile"],
      }),
      updateProfile: build.mutation<UserProfile, ProfileUpdateInput>({
        query: (body) => ({ url: "/profile", method: "PATCH", body }),
        onQueryStarted: syncProfile,
      }),
      addAddress: build.mutation<UserProfile, AddressInput>({
        query: (body) => ({ url: "/profile/addresses", method: "POST", body }),
        onQueryStarted: syncProfile,
      }),
      updateAddress: build.mutation<UserProfile, { id: string; body: AddressInput }>({
        query: ({ id, body }) => ({ url: `/profile/addresses/${id}`, method: "PATCH", body }),
        onQueryStarted: syncProfile,
      }),
      deleteAddress: build.mutation<UserProfile, string>({
        query: (id) => ({ url: `/profile/addresses/${id}`, method: "DELETE" }),
        onQueryStarted: syncProfile,
      }),
    };
  },
});

export const {
  useGetProfileQuery,
  useUpdateProfileMutation,
  useAddAddressMutation,
  useUpdateAddressMutation,
  useDeleteAddressMutation,
} = profileApi;
