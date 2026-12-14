import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Suspense } from "react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { PageviewTracker } from "@/components/analytics/PageviewTracker";
import { ThemePreview } from "@/components/layout/ThemePreview";

/** Customer-facing chrome. The admin panel (app/admin) has its own shell instead. */
export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      <main id="main" className="site-container flex-1 pt-6">
        {children}
      </main>
      <Footer />
      <CartDrawer />
      {/* usePathname suspends on dynamic segments under Cache Components. */}
      <Suspense fallback={null}>
        <PageviewTracker />
        <ThemePreview />
      </Suspense>
    </>
  );
}
