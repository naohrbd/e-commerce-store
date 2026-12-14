/**
 * Development seed: wipes and re-creates the catalog (products + variants) and
 * upserts a few promotions. Users, sessions, carts and orders are left alone.
 *
 *   node --env-file=.env scripts/seed.mts [--force]
 *
 * Runs directly on Node 24 (native type stripping), so only erasable TypeScript
 * syntax is used and nothing is imported from the app (no `@/` aliases).
 * Money is integer minor units (poisha): 1290_00 === ৳1,290.
 */
import { MongoClient, ObjectId } from "mongodb";

// ---------- Guard rails ----------

const force = process.argv.includes("--force");
if (process.env.NODE_ENV === "production" && !force) {
  console.error("Refusing to seed with NODE_ENV=production. Pass --force if you really mean it.");
  process.exit(1);
}
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB;
if (!uri || !dbName) {
  console.error("MONGODB_URI and MONGODB_DB must be set (e.g. node --env-file=.env scripts/seed.mts).");
  process.exit(1);
}

// ---------- Types (mirror lib/server/db-types.ts) ----------

interface Image {
  url: string;
  alt: string;
}

interface VariantDoc {
  _id: ObjectId;
  productId: ObjectId;
  sku: string;
  color: string | null;
  size: string | null;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  images: Image[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface ProductDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  subcategory: string | null;
  tags: string[];
  images: Image[];
  specifications: { label: string; value: string }[];
  sizeChart: { size: string; measurements: string }[] | null;
  shippingInfo: string | null;
  isActive: boolean;
  isBestseller: boolean;
  ratingAvg: number;
  ratingCount: number;
  popularity: number;
  minPrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
  colors: string[];
  sizes: string[];
  skus: string[];
  inStock: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface PromotionSeed {
  code: string;
  description: string;
  type: "percentage" | "fixed";
  value: number;
  maxDiscount: number | null;
  minSubtotal: number | null;
  eligibleProductIds: ObjectId[];
  eligibleCategories: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  usageLimit: number | null;
  perCustomerLimit: number | null;
}

/** Seed description of one product; variants are the colors × sizes cross product. */
interface ProductSeed {
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  sku: string;
  tags: string[];
  photos: string[];
  description: string;
  specifications: [string, string][];
  sizeChart?: keyof typeof SIZE_CHARTS;
  colors: string[];
  sizes: string[];
  price: number;
  compareAtPrice?: number;
  /** Only these colors are on sale (default: every variant when compareAtPrice is set). */
  saleColors?: string[];
  /** Per-size price bumps, e.g. larger watch faces cost more. */
  sizePremium?: Record<string, number>;
  outOfStock?: boolean;
  bestseller?: boolean;
  rating: number;
  ratingCount: number;
  popularity: number;
  daysAgo: number;
  draft?: boolean;
}

// ---------- Reference data ----------

const img = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&q=80`;

const SIZE_CHARTS = {
  menTops: [
    { size: "S", measurements: "Chest 36–38 in · Length 27 in" },
    { size: "M", measurements: "Chest 38–40 in · Length 28 in" },
    { size: "L", measurements: "Chest 40–42 in · Length 29 in" },
    { size: "XL", measurements: "Chest 42–44 in · Length 30 in" },
  ],
  womenTops: [
    { size: "XS", measurements: "Bust 31–32 in · Waist 24–25 in" },
    { size: "S", measurements: "Bust 33–34 in · Waist 26–27 in" },
    { size: "M", measurements: "Bust 35–36 in · Waist 28–29 in" },
    { size: "L", measurements: "Bust 37–39 in · Waist 30–32 in" },
  ],
  jeans: [
    { size: "28", measurements: "Waist 28 in · Inseam 31 in" },
    { size: "30", measurements: "Waist 30 in · Inseam 32 in" },
    { size: "32", measurements: "Waist 32 in · Inseam 32 in" },
    { size: "34", measurements: "Waist 34 in · Inseam 32 in" },
    { size: "36", measurements: "Waist 36 in · Inseam 33 in" },
  ],
  womenJeans: [
    { size: "26", measurements: "Waist 26 in · Hip 36 in · Inseam 28 in" },
    { size: "28", measurements: "Waist 28 in · Hip 38 in · Inseam 28 in" },
    { size: "30", measurements: "Waist 30 in · Hip 40 in · Inseam 29 in" },
    { size: "32", measurements: "Waist 32 in · Hip 42 in · Inseam 29 in" },
  ],
  shoes: [
    { size: "40", measurements: "EU 40 · UK 6.5 · Foot 25.4 cm" },
    { size: "41", measurements: "EU 41 · UK 7 · Foot 26.0 cm" },
    { size: "42", measurements: "EU 42 · UK 8 · Foot 26.7 cm" },
    { size: "43", measurements: "EU 43 · UK 9 · Foot 27.3 cm" },
    { size: "44", measurements: "EU 44 · UK 9.5 · Foot 28.0 cm" },
  ],
  womenShoes: [
    { size: "36", measurements: "EU 36 · UK 3.5 · Foot 23.0 cm" },
    { size: "37", measurements: "EU 37 · UK 4 · Foot 23.7 cm" },
    { size: "38", measurements: "EU 38 · UK 5 · Foot 24.3 cm" },
    { size: "39", measurements: "EU 39 · UK 6 · Foot 25.0 cm" },
  ],
} as const;

const SHIPPING_APPAREL =
  "Ships in 1–2 business days. Standard delivery 3–5 days nationwide, express 1–2 days in Dhaka. Free standard delivery on orders over ৳3,000. Easy 7-day exchange on unworn items with tags.";
const SHIPPING_ACCESSORY =
  "Ships in 1–2 business days in protective packaging. Standard delivery 3–5 days, express 1–2 days in Dhaka. 7-day returns in original packaging.";

const MEN_SIZES = ["S", "M", "L", "XL"];
const WOMEN_SIZES = ["XS", "S", "M", "L"];

const PRODUCTS: ProductSeed[] = [
  // ----- Men -----
  {
    name: "Essential Cotton Crew Tee",
    brand: "Northline",
    category: "Men",
    subcategory: "T-Shirts",
    sku: "NL-TEE",
    tags: ["cotton", "basics", "casual"],
    photos: ["1521572163474-6864f9cf17ab", "1583743814966-8936f5b7be1a", "1618354691373-d851c5c3a990"],
    description:
      "A wardrobe staple cut from soft 180 GSM combed cotton. Regular fit, ribbed crew neck and a pre-shrunk finish that keeps its shape wash after wash.",
    specifications: [["Material", "100% combed cotton, 180 GSM"], ["Fit", "Regular"], ["Neck", "Ribbed crew"], ["Care", "Machine wash cold"]],
    sizeChart: "menTops",
    colors: ["White", "Black", "Navy"],
    sizes: MEN_SIZES,
    price: 590_00,
    bestseller: true,
    rating: 4.6,
    ratingCount: 312,
    popularity: 1840,
    daysAgo: 58,
  },
  {
    name: "Oversized Graphic Tee",
    brand: "Urban Drift",
    category: "Men",
    subcategory: "T-Shirts",
    sku: "UD-GTEE",
    tags: ["streetwear", "oversized", "graphic"],
    photos: ["1503341504253-dff4815485f1", "1576566588028-4147f3842f27"],
    description:
      "Boxy, dropped-shoulder tee with a screen-printed back graphic. Heavyweight jersey for that structured streetwear drape.",
    specifications: [["Material", "100% cotton, 220 GSM"], ["Fit", "Oversized"], ["Print", "Water-based screen print"]],
    sizeChart: "menTops",
    colors: ["Washed Black", "Sand"],
    sizes: MEN_SIZES,
    price: 890_00,
    compareAtPrice: 1190_00,
    rating: 4.3,
    ratingCount: 87,
    popularity: 640,
    daysAgo: 12,
  },
  {
    name: "Classic Piqué Polo",
    brand: "Northline",
    category: "Men",
    subcategory: "T-Shirts",
    sku: "NL-POLO",
    tags: ["polo", "smart casual", "cotton"],
    photos: ["1622445275576-721325763afe", "1586790170083-2f9ceadc732d"],
    description: "Breathable cotton piqué polo with a two-button placket and flat-knit collar. Smart enough for the office, easy enough for weekends.",
    specifications: [["Material", "100% cotton piqué"], ["Fit", "Tailored"], ["Collar", "Flat-knit"]],
    sizeChart: "menTops",
    colors: ["Navy", "Bottle Green", "White"],
    sizes: MEN_SIZES,
    price: 1290_00,
    rating: 4.4,
    ratingCount: 156,
    popularity: 920,
    daysAgo: 45,
  },
  {
    name: "Oxford Button-Down Shirt",
    brand: "Harbor & Co",
    category: "Men",
    subcategory: "Shirts",
    sku: "HC-OXF",
    tags: ["oxford", "office", "cotton"],
    photos: ["1596755094514-f87e34085b2c", "1602810318383-e386cc2a3ccf", "1598033129183-c4f50c736f10"],
    description:
      "Our signature oxford in a soft brushed weave. Button-down collar, chest pocket and a curved hem that works tucked or untucked.",
    specifications: [["Material", "100% cotton oxford"], ["Fit", "Slim"], ["Collar", "Button-down"], ["Cuffs", "Single-button, adjustable"]],
    sizeChart: "menTops",
    colors: ["Light Blue", "White", "Pink"],
    sizes: MEN_SIZES,
    price: 1890_00,
    bestseller: true,
    rating: 4.7,
    ratingCount: 241,
    popularity: 1320,
    daysAgo: 52,
  },
  {
    name: "Linen Summer Shirt",
    brand: "Harbor & Co",
    category: "Men",
    subcategory: "Shirts",
    sku: "HC-LIN",
    tags: ["linen", "summer", "breathable"],
    photos: ["1620012253295-c15cc3e65df4", "1607345366928-199ea26cfe3e"],
    description: "Lightweight linen-cotton blend with a relaxed camp collar — made for humid afternoons. Gets softer with every wash.",
    specifications: [["Material", "55% linen, 45% cotton"], ["Fit", "Relaxed"], ["Collar", "Camp"]],
    sizeChart: "menTops",
    colors: ["Sage", "Off White", "Sky"],
    sizes: MEN_SIZES,
    price: 2190_00,
    compareAtPrice: 2790_00,
    saleColors: ["Sage", "Sky"],
    rating: 4.5,
    ratingCount: 64,
    popularity: 410,
    daysAgo: 6,
  },
  {
    name: "Slim Fit Stretch Jeans",
    brand: "Indigo Lab",
    category: "Men",
    subcategory: "Jeans",
    sku: "IL-SLIM",
    tags: ["denim", "stretch", "slim"],
    photos: ["1542272604-787c3835535d", "1541099649105-f69ad21f3246"],
    description: "Mid-rise slim jeans in 12 oz stretch denim. Tapered from the knee for a clean line that pairs with sneakers or boots.",
    specifications: [["Material", "98% cotton, 2% elastane"], ["Weight", "12 oz"], ["Rise", "Mid"], ["Fit", "Slim, tapered"]],
    sizeChart: "jeans",
    colors: ["Dark Indigo", "Mid Wash"],
    sizes: ["28", "30", "32", "34", "36"],
    price: 2490_00,
    bestseller: true,
    rating: 4.5,
    ratingCount: 428,
    popularity: 2100,
    daysAgo: 40,
  },
  {
    name: "Relaxed Straight Jeans",
    brand: "Indigo Lab",
    category: "Men",
    subcategory: "Jeans",
    sku: "IL-STR",
    tags: ["denim", "relaxed", "vintage"],
    photos: ["1604176354204-9268737828e4", "1473966968600-fa801b869a1a"],
    description: "A roomy straight leg with a vintage light wash and subtle fading. Rigid denim that breaks in to you.",
    specifications: [["Material", "100% cotton rigid denim"], ["Weight", "13.5 oz"], ["Fit", "Relaxed straight"]],
    sizeChart: "jeans",
    colors: ["Light Wash", "Black"],
    sizes: ["30", "32", "34", "36"],
    price: 2690_00,
    compareAtPrice: 3290_00,
    rating: 4.2,
    ratingCount: 58,
    popularity: 380,
    daysAgo: 21,
  },
  {
    name: "Fleece Pullover Hoodie",
    brand: "Urban Drift",
    category: "Men",
    subcategory: "Hoodies",
    sku: "UD-HOOD",
    tags: ["hoodie", "fleece", "winter"],
    photos: ["1556821840-3a63f95609a7", "1620799140408-edc6dcb6d633"],
    description: "Brushed-back fleece hoodie with a double-layer hood, kangaroo pocket and ribbed cuffs. Cosy without the bulk.",
    specifications: [["Material", "80% cotton, 20% polyester fleece"], ["Weight", "320 GSM"], ["Fit", "Regular"]],
    sizeChart: "menTops",
    colors: ["Heather Grey", "Black", "Olive"],
    sizes: MEN_SIZES,
    price: 2290_00,
    rating: 4.6,
    ratingCount: 190,
    popularity: 1150,
    daysAgo: 33,
  },
  {
    name: "Leather Biker Jacket",
    brand: "Harbor & Co",
    category: "Men",
    subcategory: "Jackets",
    sku: "HC-BIKER",
    tags: ["leather", "jacket", "outerwear"],
    photos: ["1551028719-00167b16eac5", "1591047139829-d91aecb6caea"],
    description: "Full-grain lambskin biker jacket with an asymmetric zip, quilted shoulders and a satin lining. Coming soon — still in sampling.",
    specifications: [["Material", "Genuine lambskin leather"], ["Lining", "100% polyester satin"], ["Closure", "Asymmetric YKK zip"]],
    sizeChart: "menTops",
    colors: ["Black"],
    sizes: ["M", "L", "XL"],
    price: 14_990_00,
    rating: 0,
    ratingCount: 0,
    popularity: 0,
    daysAgo: 3,
    draft: true,
  },

  // ----- Women -----
  {
    name: "Floral Midi Wrap Dress",
    brand: "Maya Studio",
    category: "Women",
    subcategory: "Dresses",
    sku: "MS-WRAP",
    tags: ["floral", "midi", "wrap", "summer"],
    photos: ["1595777457583-95e059d581b8", "1572804013309-59a88b7e92f1", "1515372039744-b8f02a3ae446"],
    description: "A flattering true wrap silhouette in a fluid floral print. Flutter sleeves, adjustable tie waist and a swishy midi hem.",
    specifications: [["Material", "100% viscose"], ["Length", "Midi"], ["Closure", "Tie wrap"], ["Care", "Hand wash"]],
    sizeChart: "womenTops",
    colors: ["Blush Floral", "Navy Floral"],
    sizes: WOMEN_SIZES,
    price: 3490_00,
    compareAtPrice: 4290_00,
    bestseller: true,
    rating: 4.8,
    ratingCount: 276,
    popularity: 1660,
    daysAgo: 27,
  },
  {
    name: "Satin Slip Dress",
    brand: "Maya Studio",
    category: "Women",
    subcategory: "Dresses",
    sku: "MS-SLIP",
    tags: ["satin", "evening", "slip"],
    photos: ["1539008835657-9e8e9680c956", "1566174053879-31528523f8ae"],
    description: "Bias-cut satin slip with adjustable spaghetti straps and a cowl neckline. Layer it over a tee or wear it solo for evenings.",
    specifications: [["Material", "Polyester satin"], ["Cut", "Bias"], ["Length", "Midi"]],
    sizeChart: "womenTops",
    colors: ["Champagne", "Emerald"],
    sizes: WOMEN_SIZES,
    price: 2990_00,
    outOfStock: true,
    rating: 4.4,
    ratingCount: 112,
    popularity: 870,
    daysAgo: 49,
  },
  {
    name: "Tiered Cotton Maxi Dress",
    brand: "Saffron",
    category: "Women",
    subcategory: "Dresses",
    sku: "SF-MAXI",
    tags: ["maxi", "cotton", "boho"],
    photos: ["1485968579580-b6d095142e6e", "1434389677669-e08b4cac3105"],
    description: "Airy cotton voile maxi with tiered skirt panels, a smocked back and hidden side pockets.",
    specifications: [["Material", "100% cotton voile"], ["Lining", "Cotton, skirt only"], ["Pockets", "Two side pockets"]],
    sizeChart: "womenTops",
    colors: ["Terracotta", "Ivory"],
    sizes: WOMEN_SIZES,
    price: 2790_00,
    rating: 4.5,
    ratingCount: 73,
    popularity: 520,
    daysAgo: 9,
  },
  {
    name: "Ribbed Knit Top",
    brand: "Saffron",
    category: "Women",
    subcategory: "Tops",
    sku: "SF-RIB",
    tags: ["knit", "fitted", "basics"],
    photos: ["1525507119028-ed4c629a60a3", "1564257631407-4deb1f99d992"],
    description: "Second-skin ribbed top with a square neckline. Stretchy, soft and easy to tuck into high-waisted jeans.",
    specifications: [["Material", "95% cotton, 5% elastane rib"], ["Fit", "Fitted"], ["Neck", "Square"]],
    sizeChart: "womenTops",
    colors: ["Black", "Cream", "Mocha"],
    sizes: WOMEN_SIZES,
    price: 990_00,
    compareAtPrice: 1290_00,
    saleColors: ["Mocha"],
    rating: 4.3,
    ratingCount: 140,
    popularity: 990,
    daysAgo: 36,
  },
  {
    name: "Relaxed Linen Blouse",
    brand: "Maya Studio",
    category: "Women",
    subcategory: "Tops",
    sku: "MS-BLOU",
    tags: ["linen", "office", "summer"],
    photos: ["1594633312681-425c7b97ccd1", "1583496661160-fb5886a0aaaa"],
    description: "Relaxed button-through blouse in washed linen with a soft notch collar and rolled-sleeve tabs.",
    specifications: [["Material", "100% linen"], ["Fit", "Relaxed"], ["Sleeves", "Long with roll-up tabs"]],
    sizeChart: "womenTops",
    colors: ["White", "Dusty Blue"],
    sizes: WOMEN_SIZES,
    price: 1990_00,
    rating: 4.6,
    ratingCount: 48,
    popularity: 300,
    daysAgo: 4,
  },
  {
    name: "High-Rise Mom Jeans",
    brand: "Indigo Lab",
    category: "Women",
    subcategory: "Jeans",
    sku: "IL-MOM",
    tags: ["denim", "high-rise", "vintage"],
    photos: ["1541099649105-f69ad21f3246", "1584370848010-d7fe6bc767ec"],
    description: "A high-rise, tapered mom fit in authentic rigid denim with a light vintage wash and raw hem.",
    specifications: [["Material", "100% cotton"], ["Rise", "High"], ["Fit", "Mom, tapered"]],
    sizeChart: "womenJeans",
    colors: ["Vintage Blue", "Ecru"],
    sizes: ["26", "28", "30", "32"],
    price: 2590_00,
    bestseller: true,
    rating: 4.7,
    ratingCount: 205,
    popularity: 1410,
    daysAgo: 55,
  },
  {
    name: "Chunky Knit Cardigan",
    brand: "Saffron",
    category: "Women",
    subcategory: "Knitwear",
    sku: "SF-CARD",
    tags: ["knitwear", "winter", "cosy"],
    photos: ["1594223274512-ad4803739b7c", "1434389677669-e08b4cac3105"],
    description: "Oversized cable-knit cardigan with horn-effect buttons and deep patch pockets. Your new cold-morning favourite.",
    specifications: [["Material", "60% acrylic, 40% wool"], ["Fit", "Oversized"], ["Closure", "Button front"]],
    sizeChart: "womenTops",
    colors: ["Oatmeal", "Forest"],
    sizes: ["S", "M", "L"],
    price: 3290_00,
    compareAtPrice: 3990_00,
    rating: 4.5,
    ratingCount: 61,
    popularity: 350,
    daysAgo: 15,
  },

  // ----- Accessories -----
  {
    name: "Leather Tote Bag",
    brand: "Carry Goods",
    category: "Accessories",
    subcategory: "Bags",
    sku: "CG-TOTE",
    tags: ["leather", "tote", "work"],
    photos: ["1584370848010-d7fe6bc767ec", "1548036328-c9fa89d128fa", "1590874103328-eac38a683ce7"],
    description: "Structured full-grain leather tote that fits a 14\" laptop. Zip inner pocket, magnetic closure and reinforced handles.",
    specifications: [["Material", "Full-grain cowhide leather"], ["Dimensions", "38 × 30 × 14 cm"], ["Laptop", "Fits up to 14\""]],
    colors: ["Tan", "Black"],
    sizes: [],
    price: 5990_00,
    bestseller: true,
    rating: 4.8,
    ratingCount: 133,
    popularity: 760,
    daysAgo: 44,
  },
  {
    name: "Canvas Everyday Backpack",
    brand: "Carry Goods",
    category: "Accessories",
    subcategory: "Bags",
    sku: "CG-PACK",
    tags: ["backpack", "canvas", "travel"],
    photos: ["1553062407-98eeb64c6a62", "1622560480605-d83c853bc5c3"],
    description: "Water-resistant waxed canvas backpack with a padded laptop sleeve, leather trims and a hidden back pocket.",
    specifications: [["Material", "Waxed cotton canvas"], ["Capacity", "22 L"], ["Laptop", "Fits up to 15.6\""]],
    colors: ["Olive", "Charcoal", "Navy"],
    sizes: [],
    price: 3490_00,
    compareAtPrice: 4190_00,
    rating: 4.6,
    ratingCount: 97,
    popularity: 610,
    daysAgo: 24,
  },
  {
    name: "Mini Crossbody Bag",
    brand: "Maya Studio",
    category: "Accessories",
    subcategory: "Bags",
    sku: "MS-XBODY",
    tags: ["crossbody", "mini", "evening"],
    photos: ["1590874103328-eac38a683ce7", "1548036328-c9fa89d128fa"],
    description: "Compact vegan-leather crossbody with an adjustable chain strap — just enough room for a phone, cards and keys.",
    specifications: [["Material", "Vegan leather (PU)"], ["Dimensions", "19 × 12 × 6 cm"], ["Strap", "Adjustable chain, 120 cm"]],
    colors: ["Black", "Cherry", "Cream"],
    sizes: [],
    price: 1890_00,
    rating: 4.2,
    ratingCount: 39,
    popularity: 260,
    daysAgo: 2,
  },
  {
    name: "Classic Leather Strap Watch",
    brand: "Tempo",
    category: "Accessories",
    subcategory: "Watches",
    sku: "TP-CLASSIC",
    tags: ["watch", "leather", "gift"],
    photos: ["1524592094714-0f0654e20314", "1522312346375-d1a52e2b99b3", "1523275335684-37898b6baf30"],
    description: "Clean dial, slim stainless-steel case and a genuine leather strap. Japanese quartz movement, 5 ATM water resistance.",
    specifications: [["Movement", "Japanese quartz"], ["Case", "Stainless steel"], ["Water resistance", "5 ATM"], ["Warranty", "2 years"]],
    colors: ["Brown / Silver", "Black / Gold"],
    sizes: ["38mm", "42mm"],
    price: 6490_00,
    sizePremium: { "42mm": 500_00 },
    rating: 4.7,
    ratingCount: 188,
    popularity: 840,
    daysAgo: 50,
  },
  {
    name: "Minimalist Mesh Watch",
    brand: "Tempo",
    category: "Accessories",
    subcategory: "Watches",
    sku: "TP-MESH",
    tags: ["watch", "minimal", "steel"],
    photos: ["1523275335684-37898b6baf30", "1524592094714-0f0654e20314"],
    description: "Ultra-thin 7 mm case on a Milanese mesh bracelet with a sliding clasp. Sapphire-coated crystal resists scratches.",
    specifications: [["Movement", "Japanese quartz"], ["Thickness", "7 mm"], ["Bracelet", "Milanese mesh, adjustable"]],
    colors: ["Silver", "Rose Gold", "Black"],
    sizes: [],
    price: 7990_00,
    compareAtPrice: 9990_00,
    rating: 4.5,
    ratingCount: 76,
    popularity: 430,
    daysAgo: 18,
  },
  {
    name: "Polarised Aviator Sunglasses",
    brand: "Sunday Optics",
    category: "Accessories",
    subcategory: "Sunglasses",
    sku: "SO-AVI",
    tags: ["sunglasses", "polarised", "summer"],
    photos: ["1511499767150-a48a237f0083", "1572635196237-14b3f281503f"],
    description: "Lightweight metal aviators with polarised UV400 lenses that cut glare on bright days. Comes with a hard case.",
    specifications: [["Lens", "Polarised, UV400"], ["Frame", "Metal alloy"], ["Includes", "Hard case and cloth"]],
    colors: ["Gold / Green", "Gunmetal / Grey"],
    sizes: [],
    price: 1490_00,
    rating: 4.1,
    ratingCount: 52,
    popularity: 330,
    daysAgo: 11,
  },

  // ----- Footwear -----
  {
    name: "Everyday Canvas Sneakers",
    brand: "Stride",
    category: "Footwear",
    subcategory: "Sneakers",
    sku: "ST-CANV",
    tags: ["sneakers", "canvas", "casual"],
    photos: ["1549298916-b41d501d3772", "1460353581641-37baddab0fa2"],
    description: "Low-top canvas sneakers with a cushioned insole and vulcanised rubber sole. The pair you'll reach for every day.",
    specifications: [["Upper", "Cotton canvas"], ["Sole", "Vulcanised rubber"], ["Insole", "Cushioned EVA"]],
    sizeChart: "shoes",
    colors: ["White", "Black"],
    sizes: ["40", "41", "42", "43", "44"],
    price: 1990_00,
    bestseller: true,
    rating: 4.4,
    ratingCount: 365,
    popularity: 1980,
    daysAgo: 60,
  },
  {
    name: "Knit Running Sneakers",
    brand: "Stride",
    category: "Footwear",
    subcategory: "Sneakers",
    sku: "ST-RUN",
    tags: ["running", "knit", "lightweight"],
    photos: ["1542291026-7eec264c27ff", "1600185365483-26d7a4cc7519", "1595950653106-6c9ebd614d3a"],
    description: "Breathable engineered-knit upper on a responsive foam midsole. Built for daily runs and long days on your feet.",
    specifications: [["Upper", "Engineered knit"], ["Midsole", "Responsive EVA foam"], ["Drop", "8 mm"], ["Weight", "260 g (size 42)"]],
    sizeChart: "shoes",
    colors: ["Red", "Grey", "Black"],
    sizes: ["40", "41", "42", "43", "44"],
    price: 4490_00,
    compareAtPrice: 5490_00,
    saleColors: ["Red"],
    rating: 4.6,
    ratingCount: 221,
    popularity: 1270,
    daysAgo: 8,
  },
  {
    name: "Leather Court Sneakers",
    brand: "Stride",
    category: "Footwear",
    subcategory: "Sneakers",
    sku: "ST-COURT",
    tags: ["leather", "minimal", "sneakers"],
    photos: ["1560343090-f0409e92791a", "1600185365483-26d7a4cc7519"],
    description: "Minimal court sneakers in smooth leather with a padded collar and a stitched cupsole that ages beautifully.",
    specifications: [["Upper", "Full-grain leather"], ["Lining", "Leather"], ["Sole", "Stitched rubber cupsole"]],
    sizeChart: "shoes",
    colors: ["White", "White / Green"],
    sizes: ["40", "41", "42", "43"],
    price: 5490_00,
    rating: 4.7,
    ratingCount: 94,
    popularity: 560,
    daysAgo: 31,
  },
  {
    name: "Block Heel Strap Sandals",
    brand: "Maya Studio",
    category: "Footwear",
    subcategory: "Heels",
    sku: "MS-BLOCK",
    tags: ["heels", "sandals", "party"],
    photos: ["1543163521-1bf539c55dd2", "1515347619252-60a4bf4fff4f"],
    description: "Comfortable 6 cm block heels with a padded footbed and adjustable ankle strap. Easy to dance in all night.",
    specifications: [["Heel", "6 cm block"], ["Upper", "Faux suede"], ["Footbed", "Padded"]],
    sizeChart: "womenShoes",
    colors: ["Nude", "Black"],
    sizes: ["36", "37", "38", "39"],
    price: 2490_00,
    compareAtPrice: 2990_00,
    rating: 4.3,
    ratingCount: 67,
    popularity: 410,
    daysAgo: 26,
  },
];

const PROMOTIONS: PromotionSeed[] = [
  {
    code: "WELCOME10",
    description: "10% off your first order (up to ৳500).",
    type: "percentage",
    value: 10,
    maxDiscount: 500_00,
    minSubtotal: null,
    eligibleProductIds: [],
    eligibleCategories: [],
    startsAt: null,
    endsAt: null,
    isActive: true,
    usageLimit: null,
    perCustomerLimit: 1,
  },
  {
    code: "FLAT200",
    description: "৳200 off orders of ৳2,000 or more.",
    type: "fixed",
    value: 200_00,
    maxDiscount: null,
    minSubtotal: 2000_00,
    eligibleProductIds: [],
    eligibleCategories: [],
    startsAt: null,
    endsAt: null,
    isActive: true,
    usageLimit: null,
    perCustomerLimit: null,
  },
  {
    code: "SUMMER25",
    description: "25% off women's styles — limited to the first 100 orders.",
    type: "percentage",
    value: 25,
    maxDiscount: null,
    minSubtotal: null,
    eligibleProductIds: [],
    eligibleCategories: ["Women"],
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    isActive: true,
    usageLimit: 100,
    perCustomerLimit: null,
  },
];

// ---------- Builders ----------

/** Deterministic PRNG so re-seeding yields the same stock levels. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20_26);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const code = (value: string) =>
  value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 8);

/** Same logic as syncProductAggregates() in lib/server/repos/catalog.ts. */
function aggregates(all: VariantDoc[]) {
  const vs = all.filter((v) => v.isActive);
  const prices = vs.map((v) => v.price);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const discounted = vs.filter((v) => v.compareAtPrice && v.compareAtPrice > v.price);
  const discountPercent = discounted.length
    ? Math.max(...discounted.map((v) => Math.round((1 - v.price / (v.compareAtPrice as number)) * 100)))
    : 0;
  const cheapestSale = discounted.sort((a, b) => a.price - b.price)[0];
  return {
    minPrice,
    compareAtPrice: cheapestSale?.compareAtPrice ?? null,
    discountPercent,
    colors: [...new Set(vs.map((v) => v.color).filter((c): c is string => Boolean(c)))],
    sizes: [...new Set(vs.map((v) => v.size).filter((s): s is string => Boolean(s)))],
    skus: vs.map((v) => v.sku),
    inStock: vs.some((v) => v.stock > 0),
  };
}

function build(seed: ProductSeed, now: Date): { product: ProductDoc; variants: VariantDoc[] } {
  const productId = new ObjectId();
  // Spread creation times through the day so "newest" ordering is stable.
  const createdAt = new Date(now.getTime() - seed.daysAgo * 86_400_000 - Math.floor(rand() * 3_600_000));
  const images = seed.photos.map((id, i) => ({ url: img(id), alt: `${seed.name} — view ${i + 1}` }));
  const sizes: (string | null)[] = seed.sizes.length ? seed.sizes : [null];

  const variants: VariantDoc[] = [];
  seed.colors.forEach((color, ci) => {
    for (const size of sizes) {
      const onSale = seed.compareAtPrice !== undefined && (!seed.saleColors || seed.saleColors.includes(color));
      const premium = size ? (seed.sizePremium?.[size] ?? 0) : 0;
      const r = rand();
      // ~12% of variants are sold out; the rest get a realistic spread of stock.
      const stock = seed.outOfStock ? 0 : r < 0.12 ? 0 : 3 + Math.floor(rand() * 45);
      variants.push({
        _id: new ObjectId(),
        productId,
        sku: [seed.sku, code(color), size ? code(size) : null].filter(Boolean).join("-"),
        color,
        size,
        price: seed.price + premium,
        compareAtPrice: onSale ? (seed.compareAtPrice as number) + premium : null,
        stock,
        // Give each colour its own lead photo so swatches can switch images.
        images: [images[ci % images.length]!],
        isActive: true,
        createdAt,
        updatedAt: createdAt,
      });
    }
  });

  const isApparel = Boolean(seed.sizeChart);
  const product: ProductDoc = {
    _id: productId,
    name: seed.name,
    slug: slugify(seed.name),
    description: seed.description,
    brand: seed.brand,
    category: seed.category,
    subcategory: seed.subcategory,
    tags: seed.tags,
    images,
    specifications: seed.specifications.map(([label, value]) => ({ label, value })),
    sizeChart: seed.sizeChart ? SIZE_CHARTS[seed.sizeChart].map((r) => ({ ...r })) : null,
    shippingInfo: isApparel ? SHIPPING_APPAREL : SHIPPING_ACCESSORY,
    isActive: !seed.draft,
    isBestseller: Boolean(seed.bestseller),
    // Ratings come only from real customer reviews (see lib/server/repos/reviews.ts),
    // so seeded products start unrated instead of showing invented numbers.
    ratingAvg: 0,
    ratingCount: 0,
    popularity: seed.popularity,
    ...aggregates(variants),
    createdAt,
    updatedAt: createdAt,
  };
  return { product, variants };
}

// ---------- Run ----------

const client = new MongoClient(uri, { appName: "seed" });
try {
  await client.connect();
  const db = client.db(dbName);
  const products = db.collection<ProductDoc>("products");
  const variants = db.collection<VariantDoc>("productVariants");
  const promotions = db.collection("promotions");

  const now = new Date();
  const built = PRODUCTS.map((p) => build(p, now));
  const allVariants = built.flatMap((b) => b.variants);

  const skuSet = new Set(allVariants.map((v) => v.sku));
  if (skuSet.size !== allVariants.length) throw new Error("Duplicate SKUs in seed data");

  // deleteMany (not drop) keeps the app's indexes in place.
  const removedProducts = await products.deleteMany({});
  const removedVariants = await variants.deleteMany({});
  await products.insertMany(built.map((b) => b.product));
  await variants.insertMany(allVariants);

  for (const promo of PROMOTIONS) {
    await promotions.updateOne(
      { code: promo.code },
      {
        $set: { ...promo, updatedAt: now },
        $setOnInsert: { _id: new ObjectId(), redemptionCount: 0, createdAt: now },
      },
      { upsert: true },
    );
  }

  const live = built.filter((b) => b.product.isActive);
  console.log(`Removed ${removedProducts.deletedCount} products and ${removedVariants.deletedCount} variants.`);
  console.log(`Inserted ${built.length} products (${live.length} active, ${built.length - live.length} draft) and ${allVariants.length} variants.`);
  console.log(`  On sale: ${built.filter((b) => b.product.discountPercent > 0).length}`);
  console.log(`  Out of stock: ${built.filter((b) => !b.product.inStock).length} products, ${allVariants.filter((v) => v.stock === 0).length} variants`);
  console.log(`  Bestsellers: ${built.filter((b) => b.product.isBestseller).length}`);
  console.log(`  New (< 30 days): ${built.filter((b) => now.getTime() - b.product.createdAt.getTime() < 30 * 86_400_000).length}`);
  console.log(`Upserted promotions: ${PROMOTIONS.map((p) => p.code).join(", ")}`);
} catch (err) {
  console.error("Seed failed:", err);
  process.exitCode = 1;
} finally {
  await client.close();
}
