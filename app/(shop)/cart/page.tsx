import type { Metadata } from "next";
import { CartPageView } from "@/components/cart/CartPageView";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <div className="grid gap-6 pb-12">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your cart</h1>
      <CartPageView />
    </div>
  );
}
