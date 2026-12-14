"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogOutIcon, MonitorSmartphoneIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/common/UserAvatar";
import { useGetProfileQuery, useUpdateProfileMutation } from "@/redux/api/profileApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAuth } from "@/redux/features/auth/useAuth";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { profileUpdateSchema } from "@/lib/validation";
import { formatDate } from "@/lib/format";

export function ProfileView() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { signOut } = useAuth();
  const { data: profile, isLoading, isError, error, refetch } = useGetProfileQuery();
  const [updateProfile, { isLoading: saving }] = useUpdateProfileMutation();
  const [signingOut, setSigningOut] = useState<"this" | "all" | null>(null);

  // `values` keeps the form in sync with the cached profile (incl. after saving).
  const values = useMemo(
    () => (profile ? { name: profile.name, phone: profile.phone ?? "" } : undefined),
    [profile],
  );
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(profileUpdateSchema), defaultValues: { name: "", phone: "" }, values });

  const onSubmit = handleSubmit(async (input) => {
    try {
      await updateProfile({ name: input.name, phone: input.phone ?? "" }).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Profile updated" }));
    } catch (err) {
      setError("root", { message: apiErrorMessage(err, "Couldn't save your profile") });
    }
  });

  const onSignOut = async (allDevices: boolean) => {
    setSigningOut(allDevices ? "all" : "this");
    try {
      await signOut(allDevices);
    } finally {
      router.replace("/");
    }
  };

  if (isLoading) {
    return (
      <div className="grid gap-6" aria-busy>
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div role="alert" className="surface grid max-w-md gap-3 rounded-2xl p-6">
        <p className="font-medium">We couldn&apos;t load your profile.</p>
        <p className="text-sm text-muted-foreground">{apiErrorMessage(error)}</p>
        <Button variant="outline" className="justify-self-start" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="grid content-start gap-6">
        <Card>
          <CardContent className="flex items-center gap-4">
            <UserAvatar name={profile.name} photoURL={profile.photoURL} className="size-16 text-lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{profile.name}</p>
              <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
              <p className="text-xs text-muted-foreground">Member since {formatDate(profile.createdAt)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Personal details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
              <Field label="Display name" htmlFor="profile-name" error={errors.name?.message}>
                <Input
                  id="profile-name"
                  autoComplete="name"
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? "profile-name-error" : undefined}
                  {...register("name")}
                />
              </Field>
              <Field
                label="Mobile number (optional)"
                htmlFor="profile-phone"
                error={errors.phone?.message}
                hint="Used to contact you about deliveries."
              >
                <Input
                  id="profile-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="017XXXXXXXX"
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={errors.phone ? "profile-phone-error" : undefined}
                  {...register("phone")}
                />
              </Field>
              <Field label="Email" htmlFor="profile-email" hint="Managed by your Google account." className="sm:col-span-2">
                <Input id="profile-email" type="email" value={profile.email} readOnly disabled />
              </Field>
              {errors.root?.message && (
                <p role="alert" className="text-sm text-destructive sm:col-span-2">
                  {errors.root.message}
                </p>
              )}
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" disabled={saving || !isDirty}>
                  {saving ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="content-start">
        <CardHeader>
          <CardTitle>Sessions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Button variant="outline" size="lg" disabled={signingOut !== null} onClick={() => onSignOut(false)}>
            <LogOutIcon /> {signingOut === "this" ? "Signing out…" : "Sign out"}
          </Button>
          <Button variant="destructive" size="lg" disabled={signingOut !== null} onClick={() => onSignOut(true)}>
            <MonitorSmartphoneIcon /> {signingOut === "all" ? "Signing out…" : "Sign out of all devices"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Signing out of all devices revokes every active session — on phones, tablets and other browsers — and
            you&apos;ll need to sign in again everywhere.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
