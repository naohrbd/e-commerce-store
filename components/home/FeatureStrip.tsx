import {
  GiftIcon,
  HeadsetIcon,
  type LucideIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  TruckIcon,
  WalletIcon,
} from "lucide-react";
import type { FeatureIcon } from "@/lib/home-sections";
import type { HomeSection } from "@/lib/validation";

const ICONS: Record<FeatureIcon, LucideIcon> = {
  truck: TruckIcon,
  shield: ShieldCheckIcon,
  refresh: RefreshCwIcon,
  wallet: WalletIcon,
  headset: HeadsetIcon,
  gift: GiftIcon,
  sparkles: SparklesIcon,
  star: StarIcon,
};

type Props = Extract<HomeSection, { type: "features" }>;

/** Short selling points (delivery, payment, returns…). */
export function FeatureStrip({ items }: Props) {
  if (!items.length) return null;
  return (
    <section aria-label="Why shop with us">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, i) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={i} className="surface flex items-start gap-3 rounded-2xl p-4">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="grid gap-0.5">
                <span className="text-sm font-semibold">{item.title}</span>
                {item.text && <span className="text-sm text-muted-foreground">{item.text}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
