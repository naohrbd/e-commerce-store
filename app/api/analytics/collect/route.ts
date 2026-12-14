import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { clientIp, handler } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { collections } from "@/lib/server/mongodb";
import { geoFromHeaders, isBot, optedOut, parseUserAgent, referrerHost, visitorId } from "@/lib/server/analytics";
import { pageviewSchema } from "@/lib/validation";

const NO_CONTENT = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/**
 * POST /api/analytics/collect — first-party page-view beacon (navigator.sendBeacon).
 * Silently ignores bots, Do-Not-Track / GPC browsers and admin/API paths.
 * Always answers 204 so the beacon never shows errors to shoppers.
 */
export const POST = handler(async (req: NextRequest) => {
  const ua = req.headers.get("user-agent");
  if (isBot(ua) || optedOut(req)) return NO_CONTENT();
  rateLimit(`pv:${clientIp(req)}`, 120, 60_000);

  const parsed = pageviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NO_CONTENT();

  const now = new Date();
  const { pageviews } = await collections();
  await pageviews.insertOne({
    _id: new ObjectId(),
    ts: now,
    path: parsed.data.path,
    referrer: referrerHost(parsed.data.referrer, req.nextUrl.hostname),
    utmSource: parsed.data.utmSource?.toLowerCase() ?? null,
    ...geoFromHeaders(req),
    ...parseUserAgent(ua!),
    visitorId: visitorId(req, now),
  });
  return NO_CONTENT();
});
