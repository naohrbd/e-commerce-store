"use client";

import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { selectAuth } from "@/redux/features/auth/authSlice";
import { signInWithGoogle, signOut } from "@/redux/features/auth/authThunks";
import { can as roleCan, isStaff as roleIsStaff, type Permission } from "@/lib/permissions";

/** Convenience hook for components: session state + actions. */
export function useAuth() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const role = auth.user?.role ?? null;

  return {
    user: auth.user,
    status: auth.status,
    isAuthenticated: auth.status === "authenticated",
    role,
    isAdmin: role === "admin",
    /** Can open the admin panel (admin or moderator). */
    isStaff: roleIsStaff(role),
    /** UI-only permission check — the server enforces the same map. */
    can: useCallback((permission: Permission) => roleCan(role, permission), [role]),
    isResolving: auth.status === "idle" || auth.status === "loading",
    signingIn: auth.signingIn,
    error: auth.error,
    signIn: useCallback(() => dispatch(signInWithGoogle()).unwrap(), [dispatch]),
    signOut: useCallback((allDevices = false) => dispatch(signOut({ allDevices })), [dispatch]),
  };
}
