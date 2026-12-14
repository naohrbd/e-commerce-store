import Link from "next/link";
import { CartButton } from "@/components/layout/CartButton";
import { HeaderSearch } from "@/components/layout/HeaderSearch";
import { UserMenu } from "@/components/layout/UserMenu";
import { StoreLogo } from "@/components/common/StoreLogo";
import { getStoreProfile } from "@/lib/server/repos/site-design";
import { publicStoreInfo } from "@/lib/store-profile";

export async function Header() {
  // Cached store profile (admin → Settings → Store profile).
  const store = publicStoreInfo(await getStoreProfile());
  return (
    <>
      <header className="site-container sticky top-0 z-40 pt-3">
        <div className="glass-strong flex h-16 items-center gap-3 rounded-2xl px-4 sm:gap-6">
          <Link href="/" className="shrink-0 rounded-md text-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`${store.name} home`}>
            <StoreLogo store={store} height={38} />
          </Link>
          <div className="hidden flex-1 justify-center md:flex">
            <HeaderSearch />
          </div>
          <nav className="ml-auto flex items-center gap-2" aria-label="Account">
            <CartButton />
            <UserMenu />
          </nav>
        </div>
      </header>
      {/* On phones the search scrolls away, so the sticky header stays slim. */}
      <div className="site-container mt-2 md:hidden">
        <HeaderSearch />
      </div>
    </>
  );
}
