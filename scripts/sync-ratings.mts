// Recalculates every product's ratingAvg / ratingCount from its PUBLISHED
// reviews (the same rule the app applies on each review change). Use once to
// clear the made-up ratings from older seed data:
//   node --env-file=.env scripts/sync-ratings.mts            (dry run — shows changes)
//   node --env-file=.env scripts/sync-ratings.mts --apply    (writes them)
import { MongoClient } from "mongodb";

const apply = process.argv.includes("--apply");
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "storefront";
if (!uri) {
  console.error("MONGODB_URI must be set (e.g. node --env-file=.env scripts/sync-ratings.mts).");
  process.exit(1);
}

const client = new MongoClient(uri, { appName: "sync-ratings" });
try {
  await client.connect();
  const db = client.db(dbName);
  const stats = new Map(
    (
      await db
        .collection("reviews")
        .aggregate<{ _id: unknown; avg: number; n: number }>([
          { $match: { status: "published" } },
          { $group: { _id: "$productId", avg: { $avg: "$rating" }, n: { $sum: 1 } } },
        ])
        .toArray()
    ).map((r) => [String(r._id), { avg: Math.round(r.avg * 10) / 10, n: r.n }]),
  );

  const products = await db.collection("products").find({}, { projection: { name: 1, ratingAvg: 1, ratingCount: 1 } }).toArray();
  let changed = 0;
  for (const p of products) {
    const real = stats.get(String(p._id)) ?? { avg: 0, n: 0 };
    if (p.ratingAvg === real.avg && p.ratingCount === real.n) continue;
    changed++;
    console.log(`${apply ? "fix " : "would fix"}  ${String(p.name).padEnd(32)} ${p.ratingAvg} (${p.ratingCount})  →  ${real.avg} (${real.n})`);
    if (apply) await db.collection("products").updateOne({ _id: p._id }, { $set: { ratingAvg: real.avg, ratingCount: real.n } });
  }
  console.log(`\n${changed} of ${products.length} products ${apply ? "updated" : "would change"}.${apply || !changed ? "" : " Re-run with --apply to write."}`);
  if (apply && changed) console.log("Cached product pages refresh within a few minutes (or redeploy to refresh immediately).");
} finally {
  await client.close();
}
