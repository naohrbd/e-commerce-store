/**
 * DTOs exchanged between the API routes and the client. These are the
 * serialised (JSON) shapes — ids are strings and dates are ISO strings.
 * Money is always integer minor units.
 */
import type {
  DeliveryMethod,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductSort,
} from "@/lib/shop-config";

export type { Role } from "@/lib/permissions";
import type { Role } from "@/lib/permissions";

export interface Address {
  id: string;
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  area?: string;
  postalCode?: string;
  isDefault: boolean;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  photoURL: string | null;
  role: Role;
}

export interface UserProfile extends SessionUser {
  phone: string | null;
  addresses: Address[];
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  /** Epoch milliseconds when the access token expires. */
  expiresAt: number;
  user: SessionUser;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

// ---------- Catalog ----------

export interface ProductImage {
  url: string;
  alt: string;
}

export type ProductBadge = "new" | "sale" | "bestseller" | "out_of_stock";

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  image: ProductImage | null;
  minPrice: number;
  /** Highest original price among discounted variants, if any are on sale. */
  compareAtPrice: number | null;
  discountPercent: number;
  ratingAvg: number;
  ratingCount: number;
  inStock: boolean;
  badges: ProductBadge[];
  colors: string[];
  sizes: string[];
}

export interface ProductVariant {
  id: string;
  sku: string;
  color: string | null;
  size: string | null;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  images: ProductImage[];
  isActive: boolean;
}

export interface ProductDetail extends ProductCard {
  description: string;
  subcategory: string | null;
  tags: string[];
  images: ProductImage[];
  specifications: { label: string; value: string }[];
  sizeChart: { size: string; measurements: string }[] | null;
  shippingInfo: string | null;
  variants: ProductVariant[];
  /** Swatch colours keyed by colour name, for this product's variants. */
  colorSwatches: Record<string, string>;
  isActive: boolean;
  isBestseller: boolean;
  createdAt: string;
}

export interface ProductListParams {
  q?: string;
  category?: string;
  subcategory?: string;
  brand?: string[];
  color?: string[];
  size?: string[];
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  inStock?: boolean;
  onSale?: boolean;
  sort?: ProductSort;
}

export interface ProductListResponse {
  items: ProductCard[];
  nextCursor: string | null;
}

export interface CatalogFacets {
  categories: { name: string; subcategories: string[] }[];
  brands: string[];
  colors: string[];
  sizes: string[];
  priceRange: { min: number; max: number };
  /** Swatch colours keyed by colour name (admin-managed). */
  colorHex: Record<string, string>;
}

// ---------- Cart ----------

export type CartLineIssue = "unavailable" | "out_of_stock" | "insufficient_stock" | "price_changed";

export interface CartLine {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image: ProductImage | null;
  sku: string;
  color: string | null;
  size: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
  stock: number;
  issues: CartLineIssue[];
}

export interface PromoResult {
  code: string;
  valid: boolean;
  message: string;
  discount: number;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  deliveryMethod: DeliveryMethod;
  freeShippingThreshold: number;
}

export interface Cart {
  id: string;
  lines: CartLine[];
  promo: PromoResult | null;
  totals: CartTotals;
  hasIssues: boolean;
}

// ---------- Orders ----------

export interface OrderItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  image: ProductImage | null;
  sku: string;
  color: string | null;
  size: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  area?: string;
  postalCode?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  contact: { name: string; email: string; phone: string };
  deliveryMethod: DeliveryMethod;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  currency: string;
  promo: { code: string; discount: number } | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: string; note?: string }[];
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  total: number;
  itemCount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}

// ---------- Admin ----------

export interface AdminOrder extends Order {
  userId: string;
  /** Last time the invoice was emailed to the customer. */
  invoiceSentAt: string | null;
}

export interface AdminOrderSummary {
  counts: Record<OrderStatus, number>;
  total: number;
  /** Cash on delivery still to collect on shipped/delivered orders. */
  toCollect: { amount: number; orders: number };
}

export type AttributeType = "brand" | "category" | "subcategory" | "color" | "size";

export interface Attribute {
  id: string;
  type: AttributeType;
  name: string;
  parentId: string | null;
  hex: string | null;
  sortOrder: number;
  isActive: boolean;
  /** Products (brand/category/subcategory) or variants (color/size) using it. */
  usageCount: number;
}

export interface Promotion {
  id: string;
  code: string;
  description: string;
  type: "percentage" | "fixed";
  value: number;
  maxDiscount: number | null;
  minSubtotal: number | null;
  eligibleProductIds: string[];
  eligibleCategories: string[];
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  redemptionCount: number;
  createdAt: string;
}

// ---------- Admin: users ----------

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  photoURL: string | null;
  phone: string | null;
  role: Role;
  disabled: boolean;
  /** Listed in ADMIN_EMAILS: always admin, can't be demoted or disabled from the UI. */
  isOwner: boolean;
  orderCount: number;
  /** Sum of non-cancelled order totals (minor units). */
  totalSpent: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminUserList extends Paginated<AdminUser> {
  counts: Record<Role | "all", number>;
}

// ---------- Admin: overview & finance ----------

export interface AdminOverview {
  ordersByStatus: Record<OrderStatus, number>;
  /** Orders waiting for staff action (pending / confirmed / processing). */
  toFulfil: number;
  lowStock: { productId: string; name: string; slug: string; sku: string; color: string | null; size: string | null; stock: number }[];
  outOfStockProducts: number;
  activeProducts: number;
  recentOrders: OrderSummary[];
}

export interface FinanceKpis {
  /** Order value of non-cancelled orders placed in the period. */
  grossSales: number;
  orders: number;
  averageOrderValue: number;
  discounts: number;
  deliveryFees: number;
  /** Ledger: money actually received in the period. */
  collected: number;
  /** Ledger: money returned in the period (positive number). */
  refunded: number;
  netCollected: number;
  cancelledOrders: number;
}

export interface FinanceSummary {
  range: { from: string; to: string };
  kpis: FinanceKpis;
  /** Same KPIs for the preceding period of equal length, for deltas. */
  previous: FinanceKpis;
  /** Receivables right now (not period-bound): COD orders not yet paid. */
  outstanding: { codToCollect: number; codOrders: number; failedPayments: number; failedOrders: number };
  daily: { date: string; grossSales: number; orders: number; collected: number; refunded: number }[];
  byPaymentStatus: { status: PaymentStatus; orders: number; amount: number }[];
  byPaymentMethod: { method: string; orders: number; amount: number }[];
  topProducts: { productId: string; name: string; units: number; revenue: number }[];
  promotions: { code: string; orders: number; discount: number }[];
}

export interface LedgerEntry {
  id: string;
  type: "payment" | "refund";
  amount: number;
  currency: string;
  orderId: string;
  orderNumber: string;
  method: string;
  reference: string | null;
  note: string | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
}

export interface LedgerPage extends Paginated<LedgerEntry> {
  totals: { payments: number; refunds: number; net: number; count: number };
}

// ---------- Reviews ----------

export interface ReviewReply {
  body: string;
  authorName: string;
  authorRole: "moderator" | "admin";
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  title: string | null;
  body: string;
  authorName: string;
  authorPhoto: string | null;
  variantLabel: string | null;
  /** Always true today (reviews require a delivered order) — kept explicit for the UI badge. */
  verifiedPurchase: boolean;
  reply: ReviewReply | null;
  createdAt: string;
  updatedAt: string;
  edited: boolean;
}

export interface ReviewSummary {
  average: number;
  count: number;
  /** Count of published reviews per star, index 0 = 1★ … index 4 = 5★. */
  distribution: [number, number, number, number, number];
}

export interface ReviewPage extends Paginated<Review> {
  summary: ReviewSummary;
}

export type ReviewEligibility =
  | { eligible: true; review: Review | null }
  | { eligible: false; reason: "not_signed_in" | "not_purchased" | "not_delivered"; review: null };

export interface AdminReview extends Review {
  status: "published" | "hidden";
  product: { id: string; name: string; slug: string; image: ProductImage | null };
  customer: { id: string; email: string | null };
  orderNumber: string | null;
  moderatedAt: string | null;
}

export interface AdminReviewList extends Paginated<AdminReview> {
  counts: { all: number; published: number; hidden: number; unreplied: number };
}

// ---------- Analytics ----------

export interface AnalyticsKpis {
  pageviews: number;
  /** Sum of daily unique visitors (the visitor id rotates daily by design). */
  visitors: number;
  pagesPerVisitor: number;
  countries: number;
}

export interface AnalyticsSummary {
  range: { from: string; to: string };
  kpis: AnalyticsKpis;
  previous: AnalyticsKpis;
  /** Distinct visitors in the last 5 minutes. */
  activeNow: number;
  daily: { date: string; pageviews: number; visitors: number }[];
  countries: { code: string; pageviews: number; visitors: number }[];
  /** City points for the map (rounded coordinates). */
  cities: { city: string; region: string | null; country: string; lat: number; lon: number; pageviews: number; visitors: number }[];
  pages: { path: string; pageviews: number; visitors: number }[];
  referrers: { host: string; pageviews: number; visitors: number }[];
  devices: { device: string; visitors: number }[];
  browsers: { browser: string; visitors: number }[];
  os: { os: string; visitors: number }[];
  /** Page views by shop-local weekday (0 = Sunday) and hour (0–23). */
  heatmap: { weekday: number; hour: number; pageviews: number }[];
  /** Share of page views with no known location (e.g. local development). */
  unknownLocation: number;
}

// ---------- Admin: product manager ----------

export interface AdminProductColor {
  name: string;
  /** Admin-defined swatch colour (Attributes → Colours), if any. */
  hex: string | null;
  /** True when at least one variant of this colour is active (sellable). */
  active: boolean;
  variants: number;
  stock: number;
}

export interface AdminProductListItem {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string | null;
  image: ProductImage | null;
  isActive: boolean;
  isBestseller: boolean;
  priceMin: number;
  priceMax: number;
  compareAtPrice: number | null;
  totalStock: number;
  variantCount: number;
  activeVariantCount: number;
  colors: AdminProductColor[];
  sizes: string[];
  skus: string[];
  ratingAvg: number;
  ratingCount: number;
  updatedAt: string;
}

export interface AdminProductPage {
  items: AdminProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}
