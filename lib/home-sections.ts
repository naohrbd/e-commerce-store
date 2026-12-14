import type { HomeLayout, HomeSection, HomeSectionType } from "@/lib/validation";

/**
 * Home page sections the admin can arrange, edit and hide. Each type appears
 * once; the stored layout is an ordered list (see homeLayoutSchema for the
 * content of each). Shared by the storefront renderer and the admin editor.
 */
export const HOME_SECTION_TYPES = [
  "announcement",
  "slider",
  "hero",
  "features",
  "categories",
  "bestsellers",
  "new_arrivals",
  "on_sale",
  "catalog",
] as const;

export const FEATURE_ICONS = ["truck", "shield", "refresh", "wallet", "headset", "gift", "sparkles", "star"] as const;
export type FeatureIcon = (typeof FEATURE_ICONS)[number];

export const FEATURE_ICON_LABELS: Record<FeatureIcon, string> = {
  truck: "Delivery truck",
  shield: "Shield",
  refresh: "Returns",
  wallet: "Wallet",
  headset: "Support",
  gift: "Gift",
  sparkles: "Sparkles",
  star: "Star",
};

export const SECTION_META: Record<HomeSectionType, { label: string; description: string }> = {
  announcement: { label: "Announcement bar", description: "A slim strip at the top of the page for offers or news." },
  slider: { label: "Image slider", description: "Full-width rotating banners with a heading and button on each slide." },
  hero: { label: "Hero banner", description: "A large banner with a headline, text, buttons and an image." },
  features: { label: "Store highlights", description: "Up to 4 short selling points, such as delivery or returns." },
  categories: { label: "Featured categories", description: "Image tiles that link to a category." },
  bestsellers: { label: "Bestsellers", description: "The most popular products that are in stock." },
  new_arrivals: { label: "New arrivals", description: "The newest products that are in stock." },
  on_sale: { label: "On sale", description: "Discounted products that are in stock." },
  catalog: {
    label: "All products",
    description:
      "The full catalogue with search and filters. Hide it to keep the home page short; it's always available at /products.",
  },
};

/** Where each product showcase's "View all" goes (/products, pre-filtered). */
export const SHOWCASE_LINKS: Record<"bestsellers" | "new_arrivals" | "on_sale", string> = {
  bestsellers: "/products?sort=popular",
  new_arrivals: "/products",
  on_sale: "/products?onSale=1",
};

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=1800&h=800&fit=crop&q=80`;

/** Starting content, so a fresh store has a complete home page out of the box. */
export const DEFAULT_SECTIONS: { [T in HomeSectionType]: Extract<HomeSection, { type: T }> } = {
  announcement: {
    type: "announcement",
    enabled: true,
    text: "Free standard delivery on orders over ৳3,000. Cash on delivery available nationwide.",
    link: { label: "Shop now", href: "/products" },
  },
  slider: {
    type: "slider",
    enabled: true,
    autoplay: true,
    interval: 6,
    slides: [
      {
        id: "summer-edit",
        image: unsplash("1595777457583-95e059d581b8"),
        alt: "Woman in a light summer dress",
        eyebrow: "New season",
        heading: "The summer edit is here",
        text: "Breathable cottons and easy dresses made for warm days.",
        cta: { label: "Shop women", href: "/products?category=Women" },
        align: "left",
      },
      {
        id: "everyday-tees",
        image: unsplash("1521572163474-6864f9cf17ab"),
        alt: "Plain white t-shirt on a hanger",
        eyebrow: "Everyday essentials",
        heading: "Basics, done better",
        text: "Soft combed-cotton tees and shirts in every colour.",
        cta: { label: "Shop men", href: "/products?category=Men" },
        align: "left",
      },
      {
        id: "sale",
        image: unsplash("1551028719-00167b16eac5"),
        alt: "Leather jacket on a clothes rail",
        eyebrow: "Limited time",
        heading: "Up to 30% off selected styles",
        text: "Jackets, denim and more while stocks last.",
        cta: { label: "Shop the sale", href: "/products?onSale=1" },
        align: "left",
      },
    ],
  },
  hero: {
    type: "hero",
    enabled: true,
    eyebrow: "Made for every day",
    heading: "Style that keeps up with you",
    text: "From office shirts to weekend sneakers, find pieces that fit your life. New styles every week, delivered across Bangladesh.",
    primary: { label: "Shop new arrivals", href: "/products" },
    secondary: { label: "See bestsellers", href: "/products?sort=popular" },
    image: unsplash("1515372039744-b8f02a3ae446"),
    alt: "Model wearing a casual outfit",
    layout: "split",
  },
  features: {
    type: "features",
    enabled: true,
    items: [
      { icon: "truck", title: "Fast delivery", text: "1–2 days in Dhaka, 3–5 days nationwide." },
      { icon: "wallet", title: "Cash on delivery", text: "Pay when your order arrives." },
      { icon: "refresh", title: "Easy returns", text: "7-day returns on unworn items." },
      { icon: "headset", title: "Real support", text: "Talk to us 10am–8pm, every day." },
    ],
  },
  categories: {
    type: "categories",
    enabled: true,
    heading: "Shop by category",
    subheading: "",
    items: [],
  },
  bestsellers: {
    type: "bestsellers",
    enabled: true,
    heading: "Bestsellers",
    subheading: "What everyone is buying right now.",
    limit: 8,
  },
  new_arrivals: {
    type: "new_arrivals",
    enabled: true,
    heading: "New arrivals",
    subheading: "Fresh styles, just landed.",
    limit: 8,
  },
  on_sale: {
    type: "on_sale",
    enabled: false,
    heading: "On sale",
    subheading: "Great styles at better prices.",
    limit: 8,
  },
  catalog: {
    type: "catalog",
    enabled: true,
    heading: "Shop all products",
    subheading: "Fresh arrivals, best sellers and deals, delivered across Bangladesh.",
  },
};

/** Default order on the page. */
const DEFAULT_ORDER: HomeSectionType[] = [
  "announcement",
  "slider",
  "features",
  "categories",
  "bestsellers",
  "hero",
  "new_arrivals",
  "on_sale",
  "catalog",
];

export const DEFAULT_HOME_LAYOUT: HomeLayout = {
  sections: DEFAULT_ORDER.map((t) => DEFAULT_SECTIONS[t]),
};
