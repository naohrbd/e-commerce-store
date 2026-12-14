"use client";

import { createContext, useContext } from "react";
import { DEFAULT_STORE_PROFILE, publicStoreInfo, type PublicStoreInfo } from "@/lib/store-profile";

const StoreInfoContext = createContext<PublicStoreInfo>(publicStoreInfo(DEFAULT_STORE_PROFILE));

/** Provides the store name and logo (from the admin's store profile) to client components. */
export function StoreInfoProvider({ value, children }: { value: PublicStoreInfo; children: React.ReactNode }) {
  return <StoreInfoContext.Provider value={value}>{children}</StoreInfoContext.Provider>;
}

export const useStoreInfo = () => useContext(StoreInfoContext);
