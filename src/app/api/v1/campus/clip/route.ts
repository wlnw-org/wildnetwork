import { clipFor, liveTarget } from "@/lib/campusLive";

/**
 * The clip a play button plays: ?campus=<slug> or ?station=<slug>, &species=<scientific name>. A clip one of the
 * stations shared as wildlife (WDX media.share / clipShared), else a xeno-canto reference with its credit, else null.
 * Protected species never get one.
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const kind = p.has("campus") ? "campus" : p.has("station") ? "station" : null;
  const sci = (p.get("species") ?? "").trim().replace(/\s+/g, " ");
  const headers = { "cache-control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" };
  if (!/^[A-Za-z-]+ [a-z-]+( [a-z-]+)?$/.test(sci) || sci.length > 100) return Response.json({ clip: null }, { headers });
  const t = await liveTarget(kind, p.get(kind ?? "")).catch(() => null);
  if (!t) return Response.json({ clip: null }, { status: 404, headers });
  const clip = await clipFor(t.stations, sci).catch(() => null);
  return Response.json({ clip }, { headers: clip ? headers : { "cache-control": "public, max-age=60, s-maxage=600" } });
}
