import "server-only";
import { collections } from "@/lib/server/mongodb";
import { dayStart, SHOP_TZ } from "@/lib/server/repos/finance";
import type { AnalyticsKpis, AnalyticsSummary } from "@/types";

const DAY = 86_400_000;
const ymd = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
const dayKey = { $dateToString: { format: "%Y-%m-%d", date: "$ts", timezone: SHOP_TZ } };

async function kpis(from: Date, to: Date): Promise<AnalyticsKpis> {
  const { pageviews } = await collections();
  const [row] = await pageviews
    .aggregate<{ pageviews: number; visitors: number; countries: number }>([
      { $match: { ts: { $gte: from, $lt: to } } },
      {
        $facet: {
          pv: [{ $count: "n" }],
          // visitorId rotates daily, so "visitors" = sum of daily uniques.
          vis: [{ $group: { _id: { d: dayKey, v: "$visitorId" } } }, { $count: "n" }],
          ctry: [{ $match: { country: { $ne: null } } }, { $group: { _id: "$country" } }, { $count: "n" }],
        },
      },
      {
        $project: {
          pageviews: { $ifNull: [{ $first: "$pv.n" }, 0] },
          visitors: { $ifNull: [{ $first: "$vis.n" }, 0] },
          countries: { $ifNull: [{ $first: "$ctry.n" }, 0] },
        },
      },
    ])
    .toArray();
  const pv = row?.pageviews ?? 0;
  const vis = row?.visitors ?? 0;
  return {
    pageviews: pv,
    visitors: vis,
    pagesPerVisitor: vis ? Math.round((pv / vis) * 10) / 10 : 0,
    countries: row?.countries ?? 0,
  };
}

/** Everything the analytics dashboard needs for [fromDay, toDay] (shop-local, inclusive). */
export async function analyticsSummary(fromDay: string, toDay: string): Promise<AnalyticsSummary> {
  const { pageviews } = await collections();
  const from = dayStart(fromDay);
  const to = new Date(dayStart(toDay).getTime() + DAY);
  const prevFrom = new Date(from.getTime() - (to.getTime() - from.getTime()));
  const match = { $match: { ts: { $gte: from, $lt: to } } };
  const uniq = (by: object | string) => [
    match,
    { $group: { _id: { k: by, d: dayKey, v: "$visitorId" }, pv: { $sum: 1 } } },
    { $group: { _id: "$_id.k", pageviews: { $sum: "$pv" }, visitors: { $sum: 1 } } },
  ];

  const [current, previous, active, [facets]] = await Promise.all([
    kpis(from, to),
    kpis(prevFrom, from),
    pageviews.distinct("visitorId", { ts: { $gte: new Date(Date.now() - 5 * 60_000) } }),
    pageviews
      .aggregate<Record<string, { _id: unknown; pageviews: number; visitors: number }[]>>([
        {
          $facet: {
            daily: [...uniq(dayKey), { $sort: { _id: 1 } }],
            countries: [...uniq("$country"), { $sort: { visitors: -1 } }],
            cities: [
              match,
              { $match: { city: { $ne: null }, lat: { $ne: null }, lon: { $ne: null } } },
              {
                $group: {
                  _id: { c: "$city", r: "$region", k: "$country", d: dayKey, v: "$visitorId" },
                  lat: { $first: "$lat" },
                  lon: { $first: "$lon" },
                  pv: { $sum: 1 },
                },
              },
              {
                $group: {
                  _id: { city: "$_id.c", region: "$_id.r", country: "$_id.k" },
                  lat: { $first: "$lat" },
                  lon: { $first: "$lon" },
                  pageviews: { $sum: "$pv" },
                  visitors: { $sum: 1 },
                },
              },
              { $sort: { visitors: -1 } },
              { $limit: 300 },
            ],
            pages: [...uniq("$path"), { $sort: { pageviews: -1 } }, { $limit: 15 }],
            referrers: [
              match,
              { $match: { referrer: { $ne: null } } },
              ...uniq("$referrer").slice(1),
              { $sort: { visitors: -1 } },
              { $limit: 15 },
            ],
            devices: [...uniq("$device"), { $sort: { visitors: -1 } }],
            browsers: [...uniq("$browser"), { $sort: { visitors: -1 } }, { $limit: 8 }],
            os: [...uniq("$os"), { $sort: { visitors: -1 } }, { $limit: 8 }],
            heatmap: [
              match,
              {
                $group: {
                  _id: {
                    w: { $subtract: [{ $dayOfWeek: { date: "$ts", timezone: SHOP_TZ } }, 1] },
                    h: { $hour: { date: "$ts", timezone: SHOP_TZ } },
                  },
                  pageviews: { $sum: 1 },
                },
              },
            ],
            unknown: [match, { $match: { country: null } }, { $count: "pageviews" }],
          },
        },
      ])
      .toArray(),
  ]);

  const f = facets ?? {};
  const byDay = new Map((f.daily ?? []).map((d) => [d._id as string, d]));
  const daily: AnalyticsSummary["daily"] = [];
  for (let t = from.getTime(); t < to.getTime(); t += DAY) {
    const date = ymd(new Date(t));
    daily.push({ date, pageviews: byDay.get(date)?.pageviews ?? 0, visitors: byDay.get(date)?.visitors ?? 0 });
  }
  const unknownPv = (f.unknown?.[0] as unknown as { pageviews?: number } | undefined)?.pageviews ?? 0;

  return {
    range: { from: fromDay, to: toDay },
    kpis: current,
    previous,
    activeNow: active.length,
    daily,
    countries: (f.countries ?? [])
      .filter((c) => c._id)
      .map((c) => ({ code: c._id as string, pageviews: c.pageviews, visitors: c.visitors })),
    cities: ((f.cities ?? []) as unknown as {
      _id: { city: string; region: string | null; country: string };
      lat: number;
      lon: number;
      pageviews: number;
      visitors: number;
    }[]).map((c) => ({ ...c._id, lat: c.lat, lon: c.lon, pageviews: c.pageviews, visitors: c.visitors })),
    pages: (f.pages ?? []).map((p) => ({ path: p._id as string, pageviews: p.pageviews, visitors: p.visitors })),
    referrers: (f.referrers ?? []).map((r) => ({ host: r._id as string, pageviews: r.pageviews, visitors: r.visitors })),
    devices: (f.devices ?? []).map((d) => ({ device: d._id as string, visitors: d.visitors })),
    browsers: (f.browsers ?? []).map((d) => ({ browser: d._id as string, visitors: d.visitors })),
    os: (f.os ?? []).map((d) => ({ os: d._id as string, visitors: d.visitors })),
    heatmap: ((f.heatmap ?? []) as unknown as { _id: { w: number; h: number }; pageviews: number }[]).map((h) => ({
      weekday: h._id.w,
      hour: h._id.h,
      pageviews: h.pageviews,
    })),
    unknownLocation: current.pageviews ? Math.round((unknownPv / current.pageviews) * 1000) / 1000 : 0,
  };
}
