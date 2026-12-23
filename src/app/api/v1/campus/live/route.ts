import { overlayRows, parseMinConf } from "@/lib/campus";
import { speciesPhotos } from "@/lib/campusData";
import { liveFeed, liveTarget } from "@/lib/campusLive";
import { commonsThumb } from "@/lib/commonsThumb";
import { commonNames } from "@/lib/commonName";

const NAME_LANGS = ["es", "fr", "de", "pt", "hi", "ta"] as const;

/**
 * Newest public detections of a campus (?campus=<slug>) or a station (?station=<slug>), for the Live now strip, stream
 * overlays and embeds. Same delay and review rules as station pages; test stations never appear.
 * ?lang=es|fr|de|pt|hi|ta gives species names in that language. ?overlay=1 drops protected species entirely and adds photos; ?minconf=0.8 raises the confidence floor (overlay only).
 * No cookies are read or set.
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const kind = p.has("campus") ? "campus" : p.has("station") ? "station" : null;
  const t = await liveTarget(kind, p.get(kind ?? "")).catch(() => null);
  if (!t) return Response.json({ error: "Not found" }, { status: 404, headers: { "cache-control": "public, max-age=60" } });
  const overlay = p.get("overlay") === "1";
  const limit = Math.min(Math.max(Number(p.get("limit")) || 5, 1), 10);
  let rows = await liveFeed(t.stations, overlay ? 20 : limit);
  if (overlay) rows = overlayRows(rows, parseMinConf(p.get("minconf"))).slice(0, limit);
  const named = rows.flatMap((r) => (r.sci ? [r.sci] : []));
  const photos = overlay ? await speciesPhotos(named) : {};
  // ?lang=es etc.: species names in that language where we have them (under the name or a synonym), else English.
  const lang = NAME_LANGS.find((l) => l === p.get("lang"));
  if (lang && named.length) {
    const names = await commonNames(named, lang).catch(() => ({} as Record<string, string>));
    rows = rows.map((r) => (r.sci && names[r.sci] ? { ...r, common: names[r.sci] } : r));
  }
  return Response.json({
    name: t.name, href: t.href, newest: rows[0]?.t ?? t.stations.map((s) => s.lastHeard).filter(Boolean).sort().at(-1) ?? null,
    rows: rows.map((r) => ({ ...r, photo: r.sci && photos[r.sci] ? commonsThumb(photos[r.sci].url, 320) : undefined })),
  }, { headers: { "cache-control": "public, max-age=15, s-maxage=20, stale-while-revalidate=60", "access-control-allow-origin": "*" } });
}
