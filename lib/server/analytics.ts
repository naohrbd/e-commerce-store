import "server-only";
import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { getEnv } from "@/env";
import { clientIp } from "@/lib/server/http";
import type { PageviewDoc } from "@/lib/server/db-types";

/** Shop-local day (Asia/Dhaka) — the visitor salt rotates on this boundary. */
const shopDay = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);

const BOT_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegrambot|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http/i;

export function isBot(ua: string | null): boolean {
  return !ua || BOT_RE.test(ua);
}

/** Honour Do-Not-Track and Global Privacy Control. */
export function optedOut(req: NextRequest): boolean {
  return req.headers.get("dnt") === "1" || req.headers.get("sec-gpc") === "1";
}

/** Coarse user-agent parsing — enough for device/browser/OS breakdowns. */
export function parseUserAgent(ua: string): Pick<PageviewDoc, "device" | "browser" | "os"> {
  const device: PageviewDoc["device"] = /ipad|tablet|(android(?!.*mobile))/i.test(ua)
    ? "tablet"
    : /mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)
      ? "mobile"
      : "desktop";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /opr\/|opera/i.test(ua)
      ? "Opera"
      : /samsungbrowser/i.test(ua)
        ? "Samsung Internet"
        : /firefox|fxios/i.test(ua)
          ? "Firefox"
          : /chrome|crios/i.test(ua)
            ? "Chrome"
            : /safari/i.test(ua)
              ? "Safari"
              : "Other";
  const os = /windows/i.test(ua)
    ? "Windows"
    : /iphone|ipad|ipod|ios/i.test(ua)
      ? "iOS"
      : /android/i.test(ua)
        ? "Android"
        : /mac os|macintosh/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : "Other";
  return { device, browser, os };
}

const header = (req: NextRequest, name: string) => {
  const v = req.headers.get(name);
  if (!v) return null;
  try {
    return decodeURIComponent(v).slice(0, 80);
  } catch {
    return v.slice(0, 80);
  }
};

/**
 * Location from the hosting edge — no IP lookup service, no IP stored.
 * Vercel sets x-vercel-ip-*; Cloudflare sets cf-ipcountry. Locally: unknown.
 */
export function geoFromHeaders(req: NextRequest): Pick<PageviewDoc, "country" | "region" | "city" | "lat" | "lon"> {
  const country = (header(req, "x-vercel-ip-country") ?? header(req, "cf-ipcountry"))?.toUpperCase() ?? null;
  const round = (v: string | null) => {
    const n = v === null ? NaN : Number(v);
    return Number.isFinite(n) ? Math.round(n * 10) / 10 : null; // ~11 km precision
  };
  return {
    country: country && /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null,
    region: header(req, "x-vercel-ip-country-region"),
    city: header(req, "x-vercel-ip-city"),
    lat: round(req.headers.get("x-vercel-ip-latitude")),
    lon: round(req.headers.get("x-vercel-ip-longitude")),
  };
}

/**
 * Daily-rotating anonymous visitor id: HMAC(secret, day | ip | user-agent).
 * Same person = same id within a day; unlinkable across days; the IP itself
 * is never stored and can't be recovered from the hash.
 */
export function visitorId(req: NextRequest, now: Date): string {
  const key = `analytics:${getEnv().JWT_ACCESS_SECRET}`;
  return createHmac("sha256", key)
    .update(`${shopDay(now)}|${clientIp(req)}|${req.headers.get("user-agent") ?? ""}`)
    .digest("base64url")
    .slice(0, 22);
}

/** Keep only an external referrer's host (no paths/queries — they can carry personal data). */
export function referrerHost(referrer: string | undefined, ownHost: string): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    return host && host !== ownHost.replace(/^www\./, "") ? host.slice(0, 100) : null;
  } catch {
    return null;
  }
}
