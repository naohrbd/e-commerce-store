import "server-only";
import { z } from "zod";
import { resolveSiteUrl } from "@/lib/site";

/**
 * Server-side environment, validated on first use.
 * Never import this from a Client Component — `server-only` enforces that.
 *
 * Values are layered by Next.js according to NODE_ENV (which Next sets itself:
 * `development` for `next dev`, `production` for build/start/Vercel):
 *   process.env (e.g. Vercel dashboard) → .env.$(NODE_ENV).local → .env.local
 *   → .env.$(NODE_ENV) → .env
 * Shared secrets live in .env; per-environment values (APP_URL, upload folder)
 * in .env.development / .env.production.
 */
/** Optional setting where an empty value (e.g. `MAIL_REPLY_TO=` copied from .env.example) means "not set". */
const optional = <T extends z.ZodType>(type: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), type.optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // Resolved per environment in resolveAppUrl() below.
  APP_URL: z.url().optional(),
  // Set automatically by Vercel — used as fallbacks for APP_URL.
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
  VERCEL_URL: z.string().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),

  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().min(1).default("storefront"),

  // HS256 secret for access tokens. Generate with: openssl rand -base64 48
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),

  // Firebase Admin service account (Project settings → Service accounts)
  FIREBASE_PROJECT_ID: z.string().min(1),
  FIREBASE_CLIENT_EMAIL: z.string().min(1),
  // Stored with literal "\n" in .env files; normalised below.
  FIREBASE_PRIVATE_KEY: z.string().min(1).transform((key) => key.replace(/\\n/g, "\n")),

  // Comma-separated list of Google emails that are granted the admin role on sign-in.
  ADMIN_EMAILS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),

  // Cloudinary (Dashboard → API Keys). The secret only ever signs uploads server-side.
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_UPLOAD_FOLDER: z.string().regex(/^[\w/-]+$/).default("storefront"),

  // Shared secret used to verify payment-gateway webhook signatures (HMAC-SHA256).
  PAYMENT_WEBHOOK_SECRET: z.string().optional(),

  // Brevo transactional email (Brevo → SMTP & API → API keys). The sender
  // address must be a verified sender (or on a verified domain) in Brevo.
  BREVO_API_KEY: optional(z.string()),
  MAIL_FROM_EMAIL: optional(z.email()),
  // Optional sender-name override; defaults to the store name from the store profile.
  MAIL_FROM_NAME: optional(z.string().max(70)),
  MAIL_REPLY_TO: optional(z.email()),
  // Store name, logo, address and other business details are edited in the
  // admin (Settings → Store profile), not here.
});

type ParsedEnv = z.infer<typeof schema>;
export type ServerEnv = Omit<ParsedEnv, "APP_URL"> & { APP_URL: string };

/**
 * The public origin of this deployment:
 *  - Vercel preview deployments → their own URL (APP_URL from .env.production
 *    points at the production domain, which would be wrong for a preview)
 *  - explicit APP_URL (from .env.development / .env.production / dashboard)
 *  - Vercel production domain as a fallback
 *  - localhost in development; production without any URL is a config error
 */
function resolveAppUrl(env: ParsedEnv): string {
  const hasSource = env.APP_URL || env.VERCEL_PROJECT_PRODUCTION_URL || (env.VERCEL_ENV === "preview" && env.VERCEL_URL);
  if (!hasSource && env.NODE_ENV === "production") {
    throw new Error("APP_URL must be set in production (see .env.production).");
  }
  return resolveSiteUrl(env); // same rules as SEO metadata (lib/site.ts)
}

function assertProductionSafety(env: ServerEnv) {
  if (env.NODE_ENV !== "production") return;
  const problems: string[] = [];
  const url = new URL(env.APP_URL);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  // Local `next start` may use http://localhost; anything public must be HTTPS.
  if (url.protocol !== "https:" && !isLocal) problems.push("APP_URL must use https:// in production");
  if (/replace-with/i.test(env.JWT_ACCESS_SECRET)) {
    problems.push("JWT_ACCESS_SECRET is still the placeholder from .env.example");
  }
  if (problems.length) throw new Error(`Unsafe production configuration:\n  • ${problems.join("\n  • ")}`);
}

let cached: ServerEnv | undefined;

/** Lazily validated so `next build` doesn't require secrets just to compile. */
export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid server environment variables:\n${issues}`);
  }
  const env: ServerEnv = { ...parsed.data, APP_URL: resolveAppUrl(parsed.data) };
  assertProductionSafety(env);
  cached = env;
  return cached;
}

export const isProduction = process.env.NODE_ENV === "production";
