import { sql } from "@/lib/db";
import { delayFilter } from "@/lib/delay";
import { birdOfMonth, pickClip, type Clip, type LiveRow, type MonthReason } from "@/lib/campus";
import { campusStations, getCampus } from "@/lib/campusData";
import { loadStations, nameable, stationFeed, stationIdFromSlug, type Station } from "@/lib/stations";
import { xcPool } from "@/lib/xcPool";
import { areaFor } from "@/lib/xenocanto";

/**
 * Campus Chorus phase 2: live detections, playable clips, bird of the month and mascot facts. Every live view uses
 * stationFeed (delay rules, review status, protected species unnamed); stations come from loadStations (test stations
 * and hidden sources dropped). Clips: only ones a station marked as shared wildlife (events.media_shared), or
 * xeno-canto references (streamed from xeno-canto, always credited).
 */

/** What a live strip, overlay or embed shows: a campus (live or sample) or one public station. */
export interface LiveTarget { kind: "campus" | "station"; slug: string; name: string; stations: Station[]; href: string }

export async function liveTarget(kind: string | null, slug: string | null): Promise<LiveTarget | null> {
  if (!slug) return null;
  if (kind === "campus") {
    const c = await getCampus(slug);
    if (!c) return null;
    return { kind: "campus", slug: c.slug, name: c.name, stations: await campusStations(c), href: `/campus/${c.slug}` };
  }
  if (kind === "station") {
    const id = stationIdFromSlug(slug);
    const [st] = id ? await loadStations([id]) : [];
    if (!st) return null;
    return { kind: "station", slug: st.slug, name: st.name ?? st.id.split(":").slice(1).join(":"), stations: [st], href: `/stations/${st.slug}` };
  }
  return null;
}

/** Newest public detections across the stations (same rules as station pages). */
export const liveFeed = (stations: Station[], limit = 5): Promise<LiveRow[]> => stationFeed(stations, limit);

/** The clip a play button plays for one species at these stations, or null. */
export async function clipFor(stations: Station[], sci: string): Promise<Clip | null> {
  if (!stations.length || !nameable(sci)) return null;
  const [own] = await sql<{ media_url: string | null; media_type: string | null; media_shared: boolean; deployment_id: string }[]>`
    SELECT e.media_url, e.media_type, e.media_shared, e.deployment_id FROM events e
    WHERE e.source_system = ANY(${[...new Set(stations.map((s) => s.source))]}) AND e.deployment_id = ANY(${stations.map((s) => s.id)})
      AND e.scientific_name = ${sci} AND e.media_shared AND e.media_type = 'audio' AND e.media_url LIKE 'https://%'
      AND e.review_status <> 'rejected' ${delayFilter("e")}
    ORDER BY e.event_start DESC LIMIT 1`.catch(() => []);
  let xc: Awaited<ReturnType<typeof xcPool>> = null;
  const key = process.env.XENO_CANTO_API_KEY;
  if (!own && key) xc = await xcPool(sci, areaFor(stations[0].lon, stations[0].lat), key).catch(() => null);
  return pickClip(false, own ? { url: own.media_url, type: own.media_type, shared: own.media_shared, station: own.deployment_id } : null, xc);
}

const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10);
const prevMonthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);

/**
 * Bird of the month for these stations. Weeks are station_weekly weeks whose Monday falls in the month (UTC); days heard
 * come from the live events (kept about 30 days, so they cover the current month).
 */
export async function campusBirdOfMonth(stations: Station[]): Promise<{ sci: string; reason: MonthReason } | null> {
  if (!stations.length) return null;
  const ids = stations.map((s) => s.id);
  const [m, p] = [monthStart(), prevMonthStart()];
  const rows = await sql<{ sci: string; weeks_this: number; weeks_prev: number; det_this: number; days_this: number }[]>`
    WITH w AS (
      SELECT w.scientific_name AS sci,
             COUNT(DISTINCT w.week) FILTER (WHERE w.week >= ${m}::date AND w.high_conf_count > 0)::int AS weeks_this,
             COUNT(DISTINCT w.week) FILTER (WHERE w.week >= ${p}::date AND w.week < ${m}::date AND w.high_conf_count > 0)::int AS weeks_prev,
             COALESCE(SUM(w.high_conf_count) FILTER (WHERE w.week >= ${m}::date), 0)::int AS det_this
      FROM station_weekly w LEFT JOIN species_group g USING (scientific_name)
      WHERE w.deployment_id = ANY(${ids}) AND w.week >= ${p}::date AND COALESCE(g.is_species, true) AND COALESCE(g.grp, 'avian') = 'avian'
      GROUP BY 1
    ), d AS (
      SELECT e.scientific_name AS sci, COUNT(DISTINCT e.event_start::date)::int AS days_this FROM events e
      WHERE e.source_system = ANY(${[...new Set(stations.map((s) => s.source))]}) AND e.deployment_id = ANY(${ids})
        AND e.event_start >= ${m}::date AND e.review_status <> 'rejected' ${delayFilter("e")}
      GROUP BY 1
    )
    SELECT w.sci, w.weeks_this, w.weeks_prev, w.det_this, COALESCE(d.days_this, 0) AS days_this FROM w LEFT JOIN d USING (sci)`.catch(() => []);
  return birdOfMonth(rows.map((r) => ({ sci: r.sci, weeksThis: r.weeks_this, weeksPrev: r.weeks_prev, detThis: r.det_this, daysThis: r.days_this })), (s) => !nameable(s));
}

/** Weeks the mascot was heard this year (UTC) and the last week it was heard. */
export async function mascotFacts(stations: Station[], sci: string): Promise<{ weeksThisYear: number; lastWeek: string | null }> {
  if (!stations.length) return { weeksThisYear: 0, lastWeek: null };
  const [r] = await sql<{ weeks: number; last: string | null }[]>`
    SELECT COUNT(DISTINCT week) FILTER (WHERE week >= date_trunc('year', now())::date)::int AS weeks, MAX(week)::text AS last
    FROM station_weekly WHERE deployment_id = ANY(${stations.map((s) => s.id)}) AND scientific_name = ${sci} AND high_conf_count > 0`;
  return { weeksThisYear: r?.weeks ?? 0, lastWeek: r?.last ?? null };
}
