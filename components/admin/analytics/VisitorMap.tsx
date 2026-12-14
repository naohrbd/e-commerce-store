"use client";

import { useEffect, useId, useMemo, useState, type PointerEvent } from "react";
import { geoEqualEarth, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { InfoIcon, MapIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { AnalyticsSummary } from "@/types";
import { regionLabel, C, count, makeBins, percent, regionNames, useWidth } from "./chart-utils";
import { CountryName } from "./Breakdowns";
import { SeqLegend, TooltipCard, TooltipRow, ViewToggle } from "./parts";

type Country = AnalyticsSummary["countries"][number];
type City = AnalyticsSummary["cities"][number];
type CountryFeature = Feature<Geometry, { name: string }>;

interface World {
  features: CountryFeature[];
  /** alpha-2 → ISO numeric ("BD" → "050"); world-atlas feature ids are ISO numeric. */
  toNumeric: (alpha2: string) => string | undefined;
}

type View = "world" | "south-asia" | "bangladesh";
const VIEWS: { id: View; label: string }[] = [
  { id: "world", label: "World" },
  { id: "south-asia", label: "South Asia" },
  { id: "bangladesh", label: "Bangladesh" },
];
/** Bangladesh frame (lon/lat bounds with a little margin). */
const BANGLADESH: GeoPermissibleObjects = {
  type: "MultiPoint",
  coordinates: [
    [87.9, 20.5],
    [92.8, 20.5],
    [87.9, 26.7],
    [92.8, 26.7],
  ],
};
/** City bubbles that get a name label in the Bangladesh view. */
const LABELLED_CITIES = 8;
/** Frame for the South Asia preset (lon/lat corners + edge midpoints), centred near Bangladesh. */
const SOUTH_ASIA: GeoPermissibleObjects = {
  type: "MultiPoint",
  coordinates: [
    [64, 5],
    [100, 5],
    [64, 36],
    [100, 36],
    [82, 5],
    [82, 36],
  ],
};
const SPHERE: GeoPermissibleObjects = { type: "Sphere" };
/** Only the biggest cities get a tab stop; the rest stay reachable via the lists and table. */
const FOCUSABLE_CITIES = 25;

/**
 * Loads the 110m world atlas + ISO code table on demand so other admin pages
 * never pay for them (≈100 KB of TopoJSON).
 */
function useWorld(detail: "110m" | "50m") {
  const [world, setWorld] = useState<World | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // The 50m outline (~750 KB) is only fetched for the zoomed-in Bangladesh view.
    const atlasImport = detail === "50m" ? import("world-atlas/countries-50m.json") : import("world-atlas/countries-110m.json");
    Promise.all([atlasImport, import("i18n-iso-countries")])
      .then(([atlas, iso]) => {
        if (cancelled) return;
        const topology = ((atlas as { default?: unknown }).default ?? atlas) as Parameters<typeof feature>[0];
        const fc = feature(topology, topology.objects.countries!) as unknown as FeatureCollection<Geometry, { name: string }>;
        setWorld({ features: fc.features, toNumeric: (a2) => iso.alpha2ToNumeric(a2) });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [detail]);
  return { world, failed };
}

type Hover =
  | { kind: "country"; id: string; name: string; data?: Country; x: number; y: number }
  | { kind: "city"; city: City; x: number; y: number };

/**
 * Choropleth (visitors per country, blue sequential ramp) with city bubbles on
 * top (circle area ∝ visitors, orange). Equal Earth projection fitted to the
 * container width; "South Asia" refits to a frame around Bangladesh.
 */
export function VisitorMap({
  countries,
  cities,
  unknownLocation,
}: {
  countries: AnalyticsSummary["countries"];
  cities: AnalyticsSummary["cities"];
  unknownLocation: number;
}) {
  const id = useId();
  const [view, setView] = useState<View>("world");
  const { world, failed } = useWorld(view === "bangladesh" ? "50m" : "110m");
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [showTable, setShowTable] = useState(false);
  const [hover, setHover] = useState<Hover | null>(null);

  const totalVisitors = countries.reduce((s, c) => s + c.visitors, 0);
  const bins = useMemo(() => makeBins(Math.max(0, ...countries.map((c) => c.visitors)), "log"), [countries]);

  // Projection + frame size for the current width/view.
  const frame = useMemo(() => {
    if (!width) return null;
    const projection = geoEqualEarth();
    let height: number;
    if (view === "world") {
      projection.fitWidth(width, SPHERE);
      const [[, y0], [, y1]] = geoPath(projection).bounds(SPHERE);
      height = Math.ceil(y1 - y0);
    } else {
      // Bangladesh is taller than wide, so give it a portrait-ish frame.
      height =
        view === "bangladesh"
          ? Math.round(Math.min(Math.max(width * 0.85, 320), 560))
          : Math.round(Math.min(Math.max(width * 0.6, 280), 480));
      projection.fitExtent(
        [
          [8, 8],
          [width - 8, height - 8],
        ],
        view === "bangladesh" ? BANGLADESH : SOUTH_ASIA,
      );
    }
    return { projection, path: geoPath(projection), height };
  }, [width, view]);

  // Join API rows (alpha-2) to atlas features (ISO numeric).
  const byNumeric = useMemo(() => {
    const m = new Map<string, Country>();
    if (world) for (const c of countries) {
      const n = world.toNumeric(c.code);
      if (n) m.set(n, c);
    }
    return m;
  }, [countries, world]);

  const shapes = useMemo(() => {
    if (!world || !frame) return [];
    return world.features.map((f, i) => {
      const fid = f.id === undefined ? `x${i}` : String(f.id);
      const data = byNumeric.get(fid);
      return {
        // Some atlas shapes share a country code (e.g. Australia and the Ashmore
        // and Cartier Islands are both "036" in the 50m map), so the React key
        // is per shape; `id` stays the country code for data and hover.
        key: `${fid}-${i}`,
        id: fid,
        name: data ? regionNames(data.code) : f.properties.name,
        data,
        d: frame.path(f) ?? "",
        fill: bins.colorOf(data?.visitors ?? 0),
      };
    });
  }, [world, frame, byNumeric, bins]);

  const bubbles = useMemo(() => {
    if (!frame) return [];
    const maxV = Math.max(1, ...cities.map((c) => c.visitors));
    const maxR =
      view === "world"
        ? Math.min(20, Math.max(8, width / 45))
        : view === "bangladesh"
          ? Math.min(34, Math.max(12, width / 22))
          : Math.min(28, Math.max(10, width / 28));
    const ranked = [...cities].sort((a, b) => b.visitors - a.visitors);
    return ranked
      .map((city, rank) => {
        const p = frame.projection([city.lon, city.lat]);
        if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
        return { city, rank, x: p[0], y: p[1], r: Math.max(2.5, maxR * Math.sqrt(city.visitors / maxV)) };
      })
      .filter((b): b is NonNullable<typeof b> => b !== null);
    // Ranked largest-first, so smaller bubbles paint on top and stay hoverable.
  }, [frame, cities, view, width]);

  // Bangladesh headline for the zoomed view.
  const bd = countries.find((c) => c.code === "BD");
  const bdCities = cities.filter((c) => c.country === "BD").length;

  const top = countries.slice(0, 3).map((c) => `${regionNames(c.code)} ${count.format(c.visitors)}`);
  const summary =
    `Map of visitors by country${cities.length ? ` with ${count.format(cities.length)} city locations` : ""}. ` +
    (countries.length
      ? `${count.format(countries.length)} countries; most visitors from ${top.join(", ")}.`
      : "No located visitors.");

  function pointerXY(e: PointerEvent<Element>) {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
    const rect = svg.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  const hoverId = hover?.kind === "country" ? hover.id : null;
  const hoveredShape = hoverId ? shapes.find((s) => s.id === hoverId) : undefined;
  const hoverCityKey = hover?.kind === "city" ? cityKey(hover.city) : null;
  const flip = hover ? hover.x > width * 0.6 : false;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Map area" className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              disabled={showTable}
              onClick={() => setView(v.id)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium text-zinc-600 outline-none max-lg:min-h-10 max-sm:px-2.5 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
                view === v.id ? "bg-white text-zinc-900 shadow-xs" : "hover:text-zinc-900",
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
        <ViewToggle
          showTable={showTable}
          controls={`${id}-table`}
          onToggle={() => setShowTable((s) => !s)}
          chartIcon={MapIcon}
          chartLabel="View as map"
        />
      </div>
      {view === "bangladesh" && (
        <p className="text-sm text-zinc-600" aria-live="polite">
          {bd ? (
            <>
              <span className="font-semibold text-zinc-900">Bangladesh:</span> {count.format(bd.visitors)} visitors ·{" "}
              {totalVisitors ? `${Math.round((bd.visitors / totalVisitors) * 100)}%` : "0%"} of located visitors ·{" "}
              {count.format(bdCities)} {bdCities === 1 ? "city" : "cities"}
            </>
          ) : (
            "No visitors from Bangladesh in this period."
          )}
        </p>
      )}

      {showTable ? (
        <CountryTable id={`${id}-table`} countries={countries} total={totalVisitors} summary={summary} />
      ) : (
        <div className="grid gap-3">
          <div ref={wrapRef} className="relative overflow-hidden rounded-lg border border-zinc-100 bg-zinc-50/60">
            {failed ? (
              <p className="p-10 text-center text-sm text-zinc-500">
                The map couldn&apos;t be loaded. Use &ldquo;View as table&rdquo; to see visitors by country.
              </p>
            ) : !world || !frame ? (
              <Skeleton className="aspect-[2/1] w-full rounded-none" />
            ) : (
              <svg
                width={width}
                height={frame.height}
                className="block touch-pan-y select-none"
                onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
              >
                <defs>
                  <clipPath id={`${id}-clip`}>
                    <rect width={width} height={frame.height} />
                  </clipPath>
                </defs>
                <g clipPath={`url(#${id}-clip)`}>
                  {view === "world" && (
                    <path d={frame.path(SPHERE) ?? ""} fill={C.surface} stroke={C.grid} strokeWidth={1} />
                  )}
                  <g role="img" aria-label={summary}>
                    {shapes.map((s) => (
                      <path
                        key={s.key}
                        d={s.d}
                        fill={s.fill}
                        stroke={C.surface}
                        strokeWidth={0.6}
                        strokeLinejoin="round"
                        onPointerMove={(e) =>
                          setHover({ kind: "country", id: s.id, name: s.name, data: s.data, ...pointerXY(e) })
                        }
                      />
                    ))}
                  </g>
                  {/* Hovered country outline, drawn on top so all edges show. */}
                  {hoveredShape && (
                    <path d={hoveredShape.d} fill="none" stroke="#18181b" strokeWidth={1.25} pointerEvents="none" />
                  )}
                  <g role="group" aria-label="Cities by visitors">
                    {bubbles.map((b) => {
                      const key = cityKey(b.city);
                      const focusable = b.rank < FOCUSABLE_CITIES;
                      const label = `${cityLabel(b.city)}: ${count.format(b.city.visitors)} visitors, ${count.format(b.city.pageviews)} page views`;
                      const active = hoverCityKey === key;
                      const show = (x: number, y: number) => setHover({ kind: "city", city: b.city, x, y });
                      return (
                        <g
                          key={key}
                          tabIndex={focusable ? 0 : undefined}
                          role={focusable ? "img" : undefined}
                          aria-label={focusable ? label : undefined}
                          aria-hidden={focusable ? undefined : true}
                          className="cursor-default outline-none [&:focus-visible>circle.mark]:stroke-zinc-900"
                          onPointerMove={(e) => {
                            e.stopPropagation();
                            const p = pointerXY(e);
                            show(p.x, p.y);
                          }}
                          onFocus={() => show(b.x, b.y)}
                          onBlur={() => setHover(null)}
                        >
                          {/* Transparent hit area ≥ 24px so tiny bubbles are still easy to hit. */}
                          <circle cx={b.x} cy={b.y} r={Math.max(12, b.r + 2)} fill="transparent" />
                          <circle
                            className="mark"
                            cx={b.x}
                            cy={b.y}
                            r={b.r}
                            fill={C.orange}
                            fillOpacity={active ? 1 : 0.78}
                            stroke={active ? "#18181b" : C.surface}
                            strokeWidth={active ? 2 : 1.5}
                          />
                        </g>
                      );
                    })}
                  </g>
                  {view === "bangladesh" && (
                    // City names for the biggest bubbles (decorative: bubbles carry the accessible labels).
                    <g aria-hidden className="pointer-events-none">
                      {bubbles
                        .filter((b) => b.city.country === "BD")
                        .slice(0, LABELLED_CITIES)
                        .map((b) => (
                          <text
                            key={`label-${cityKey(b.city)}`}
                            x={b.x + b.r + 4}
                            y={b.y + 4}
                            className="fill-zinc-800 text-[11px] font-semibold"
                            style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3, strokeLinejoin: "round" }}
                          >
                            {b.city.city}
                          </text>
                        ))}
                    </g>
                  )}
                </g>
              </svg>
            )}

            {hover && (
              <TooltipCard
                title={
                  hover.kind === "country" ? (
                    hover.data ? <CountryName code={hover.data.code} /> : hover.name
                  ) : (
                    cityLabel(hover.city)
                  )
                }
                style={{
                  top: Math.max(8, hover.y - 12),
                  ...(flip ? { right: width - hover.x + 14 } : { left: hover.x + 14 }),
                }}
              >
                {hover.kind === "country" ? (
                  <>
                    <TooltipRow color={hover.data ? bins.colorOf(hover.data.visitors) : undefined} label="Visitors" value={count.format(hover.data?.visitors ?? 0)} />
                    <TooltipRow label="Page views" value={count.format(hover.data?.pageviews ?? 0)} />
                  </>
                ) : (
                  <>
                    <TooltipRow color={C.orange} label="Visitors" value={count.format(hover.city.visitors)} />
                    <TooltipRow label="Page views" value={count.format(hover.city.pageviews)} />
                  </>
                )}
              </TooltipCard>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <SeqLegend title="Visitors per country" bins={bins} noneLabel="None" />
            {cities.length > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-zinc-600">
                <svg width="26" height="14" aria-hidden className="shrink-0">
                  <circle cx="5" cy="9" r="3" fill={C.orange} fillOpacity={0.78} />
                  <circle cx="18" cy="7" r="6" fill={C.orange} fillOpacity={0.78} />
                </svg>
                Circle size = visitors per city
              </p>
            )}
          </div>
          <p className="sr-only">
            Press Tab to move between the {Math.min(FOCUSABLE_CITIES, bubbles.length)} largest cities on the map, or use
            &ldquo;View as table&rdquo; for every country.
          </p>
        </div>
      )}

      {unknownLocation > 0 && (
        <p className="flex items-start gap-1.5 text-xs text-zinc-500">
          <InfoIcon className="mt-px size-3.5 shrink-0" aria-hidden />
          {percent(unknownLocation, unknownLocation < 0.01 ? 1 : 0)} of views have no location — e.g. local development.
        </p>
      )}
    </div>
  );
}

const cityKey = (c: City) => `${c.country}:${c.region ?? ""}:${c.city}`;
const cityLabel = (c: City) => [c.city, regionLabel(c.country, c.region, c.city), regionNames(c.country)].filter(Boolean).join(", ");

function CountryTable({
  id,
  countries,
  total,
  summary,
}: {
  id: string;
  countries: Country[];
  total: number;
  summary: string;
}) {
  if (!countries.length) {
    return (
      <p id={id} className="py-6 text-center text-sm text-zinc-500">
        No located visitors in this range.
      </p>
    );
  }
  return (
    <div id={id} className="max-h-[28rem] overflow-auto rounded-lg border border-zinc-200">
      <table className="w-full text-sm">
        <caption className="sr-only">{summary}</caption>
        <thead className="sticky top-0 bg-zinc-50 text-left text-xs tracking-wide text-zinc-500 uppercase">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Country</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Visitors</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Share</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Page views</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 tabular-nums">
          {countries.map((c) => (
            <tr key={c.code} className="hover:bg-zinc-50">
              <th scope="row" className="px-3 py-1.5 text-left font-normal text-zinc-700">
                <CountryName code={c.code} />
              </th>
              <td className="px-3 py-1.5 text-right">{count.format(c.visitors)}</td>
              <td className="px-3 py-1.5 text-right">{total ? percent(c.visitors / total, 1) : "—"}</td>
              <td className="px-3 py-1.5 text-right">{count.format(c.pageviews)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
