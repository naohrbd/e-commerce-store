// Generates SYNTHETIC page views (tagged demo: true) so the analytics dashboard
// can be previewed before real traffic arrives.
//   node --env-file=.env scripts/seed-analytics.mts            → 30 days of demo data
//   node --env-file=.env scripts/seed-analytics.mts --days=90
//   node --env-file=.env scripts/seed-analytics.mts --clear    → remove ALL demo rows
// Refuses to run when NODE_ENV=production unless --force is given.
import { MongoClient, ObjectId } from "mongodb";

const args = process.argv.slice(2);
const clear = args.includes("--clear");
const days = Number(args.find((a) => a.startsWith("--days="))?.split("=")[1] ?? 30);
if (process.env.NODE_ENV === "production" && !args.includes("--force")) {
  console.error("Refusing to write demo analytics with NODE_ENV=production (pass --force to override).");
  process.exit(1);
}
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI must be set.");
  process.exit(1);
}

// [country, region, city, lat, lon, weight]
const PLACES: [string, string, string, number, number, number][] = [
  ["BD", "C", "Dhaka", 23.8, 90.4, 40],
  ["BD", "B", "Chattogram", 22.3, 91.8, 12],
  ["BD", "G", "Sylhet", 24.9, 91.9, 6],
  ["BD", "D", "Khulna", 22.8, 89.6, 5],
  ["BD", "E", "Rajshahi", 24.4, 88.6, 4],
  ["BD", "C", "Gazipur", 24.0, 90.4, 5],
  ["BD", "C", "Narayanganj", 23.6, 90.5, 3],
  ["BD", "F", "Rangpur", 25.7, 89.3, 2],
  ["BD", "H", "Mymensingh", 24.8, 90.4, 2],
  ["IN", "WB", "Kolkata", 22.6, 88.4, 3],
  ["AE", "DU", "Dubai", 25.2, 55.3, 3],
  ["SA", "01", "Riyadh", 24.7, 46.7, 2],
  ["MY", "14", "Kuala Lumpur", 3.1, 101.7, 2],
  ["GB", "ENG", "London", 51.5, -0.1, 2],
  ["US", "NY", "New York", 40.7, -74.0, 1],
  ["CA", "ON", "Toronto", 43.7, -79.4, 1],
  ["SG", "", "Singapore", 1.3, 103.8, 1],
];
const PATHS = ["/", "/", "/", "/products/mini-crossbody-bag", "/products/relaxed-linen-blouse", "/products/linen-summer-shirt", "/products/knit-running-sneakers", "/cart", "/checkout", "/login"];
const REFERRERS = [null, null, null, "facebook.com", "facebook.com", "google.com", "instagram.com", "m.facebook.com", "l.messenger.com"];
const DEVICES: ["mobile" | "tablet" | "desktop", string, string][] = [
  ["mobile", "Chrome", "Android"], ["mobile", "Chrome", "Android"], ["mobile", "Chrome", "Android"],
  ["mobile", "Safari", "iOS"], ["mobile", "Samsung Internet", "Android"], ["desktop", "Chrome", "Windows"],
  ["desktop", "Edge", "Windows"], ["desktop", "Safari", "macOS"], ["tablet", "Safari", "iOS"],
];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]!;
const totalWeight = PLACES.reduce((a, p) => a + p[5], 0);
const pickPlace = () => {
  let r = Math.random() * totalWeight;
  for (const p of PLACES) if ((r -= p[5]) <= 0) return p;
  return PLACES[0]!;
};
// Busier evenings (Bangladesh time) and weekends.
const hourWeight = (h: number) => (h >= 19 && h <= 23 ? 3 : h >= 12 && h < 19 ? 2 : h < 6 ? 0.3 : 1);

const client = new MongoClient(uri, { appName: "seed-analytics" });
try {
  await client.connect();
  const col = client.db(process.env.MONGODB_DB || "storefront").collection("pageviews");
  if (clear) {
    const { deletedCount } = await col.deleteMany({ demo: true });
    console.log(`Removed ${deletedCount} demo page views.`);
  } else {
    const docs = [];
    const now = Date.now();
    for (let d = days - 1; d >= 0; d--) {
      const dayStart = new Date(now - d * 86_400_000);
      const weekday = new Date(dayStart.getTime() + 6 * 3_600_000).getUTCDay();
      const visitors = Math.round((40 + Math.random() * 30) * (weekday === 5 || weekday === 6 ? 1.4 : 1) * (1 + (days - d) / days));
      for (let v = 0; v < visitors; v++) {
        const [country, region, city, lat, lon] = pickPlace();
        const [device, browser, os] = pick(DEVICES);
        let hour = Math.floor(Math.random() * 24);
        while (Math.random() > hourWeight(hour) / 3) hour = Math.floor(Math.random() * 24);
        const visitorId = `demo-${d}-${v}`;
        const pages = 1 + Math.floor(Math.random() * 4);
        const referrer = pick(REFERRERS);
        for (let p = 0; p < pages; p++) {
          const ts = new Date(Date.UTC(dayStart.getUTCFullYear(), dayStart.getUTCMonth(), dayStart.getUTCDate(), hour - 6, Math.floor(Math.random() * 60) + p));
          if (ts.getTime() > now) continue;
          docs.push({
            _id: new ObjectId(), ts, path: p === 0 ? "/" : pick(PATHS), referrer: p === 0 ? referrer : null,
            utmSource: null, country, region: region || null, city, lat, lon, device, browser, os, visitorId, demo: true,
          });
        }
      }
    }
    if (docs.length) await col.insertMany(docs);
    console.log(`Inserted ${docs.length} demo page views over ${days} days (remove later with --clear).`);
  }
} finally {
  await client.close();
}
