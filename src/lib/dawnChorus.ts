import { sql } from "@/lib/db";
import { commonNames } from "@/lib/commonName";
import { delayFilter } from "@/lib/delay";
import { campusStations, getCampus } from "@/lib/campusData";
import { nameable, stationTimeZone, type Station } from "@/lib/stations";

/**
 * Dawn Chorus Day: every live campus listens from 05:00 to 08:00 local time (students 05:30 to 07:30). Results come
 * from the live events (kept about 30 days), so once every campus's morning is over (plus the publication delay) they
 * are stored in dawn_chorus_days.results and the page for that date stays permanent.
 */

export const DAWN = { from: "05:00", to: "08:00", studentsFrom: "05:30", studentsTo: "07:30", defaultTz: "Asia/Kolkata" };

export interface DawnDay { day: string; title: string; published: boolean }
export interface DawnCampus { slug: string; name: string; city: string | null; state: string | null; species: number; protectedSpecies: number; detections: number; tz: string }
export interface DawnFeedRow { t: string; sci: string | null; common: string | null; campus: string; slug: string }
export interface DawnResults { campuses: DawnCampus[]; total: number; allIndia: boolean; feed: DawnFeedRow[]; stored: boolean }

export async function dawnDays(publishedOnly = true): Promise<DawnDay[]> {
  return sql<DawnDay[]>`SELECT day::text, title, published FROM dawn_chorus_days WHERE published OR NOT ${publishedOnly} ORDER BY day DESC`.catch(() => []);
}

export async function dawnDay(day: string): Promise<(DawnDay & { results: DawnResults | null }) | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const [r] = await sql<(DawnDay & { results: DawnResults | null })[]>`
    SELECT day::text, title, published, results FROM dawn_chorus_days WHERE day = ${day} AND published`.catch(() => []);
  return r ?? null;
}

/** Today's date in India (the campaign's home), YYYY-MM-DD. */
export const todayIst = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: DAWN.defaultTz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

async function liveCampusRows() {
  return sql<{ slug: string; country: string | null }[]>`SELECT slug, country FROM campuses WHERE status = 'live' ORDER BY name`.catch(() => []);
}

/** Results for one morning, computed from events (live while the morning lasts, then stored). */
export async function dawnResults(day: string): Promise<DawnResults> {
  const rows = await liveCampusRows();
  const campuses: DawnCampus[] = [];
  const feed: DawnFeedRow[] = [];
  const all = new Set<string>();
  for (const r of rows) {
    const c = await getCampus(r.slug);
    if (!c) continue;
    const stations: Station[] = await campusStations(c);
    if (!stations.length) continue;
    const tz = (await stationTimeZone(stations[0]).catch(() => null)) ?? DAWN.defaultTz;
    const ev = await sql<{ t: Date; sci: string | null; common: string | null }[]>`
      SELECT e.event_start AS t, e.scientific_name AS sci, e.vernacular_name AS common FROM events e
      LEFT JOIN species_group g ON g.scientific_name = e.scientific_name
      WHERE e.source_system = ANY(${[...new Set(stations.map((s) => s.source))]}) AND e.deployment_id = ANY(${stations.map((s) => s.id)})
        AND e.event_start >= (${day}::date + ${DAWN.from}::time) AT TIME ZONE ${tz}
        AND e.event_start <  (${day}::date + ${DAWN.to}::time) AT TIME ZONE ${tz}
        AND e.scientific_name IS NOT NULL AND COALESCE(g.is_species, true)
        AND e.review_status <> 'rejected' ${delayFilter("e")}
      ORDER BY e.event_start DESC`.catch(() => []);
    const named = new Set(ev.filter((e) => nameable(e.sci)).map((e) => e.sci!));
    const hidden = new Set(ev.filter((e) => !nameable(e.sci)).map((e) => e.sci!));
    named.forEach((s) => all.add(s));
    hidden.forEach((s) => all.add(`protected:${s}`));
    campuses.push({ slug: c.slug, name: c.name, city: c.city, state: c.state, species: named.size + hidden.size, protectedSpecies: hidden.size, detections: ev.length, tz });
    for (const e of ev.slice(0, 40)) feed.push({ t: e.t.toISOString(), sci: nameable(e.sci) ? e.sci : null, common: nameable(e.sci) ? e.common : null, campus: c.name, slug: c.slug });
  }
  const names = await commonNames(feed.filter((r) => r.sci && !r.common).map((r) => r.sci)).catch(() => ({} as Record<string, string>));
  for (const r of feed) if (r.sci && !r.common) r.common = names[r.sci] ?? null;
  campuses.sort((a, b) => b.species - a.species || b.detections - a.detections || a.name.localeCompare(b.name));
  feed.sort((a, b) => b.t.localeCompare(a.t));
  return { campuses, total: all.size, allIndia: rows.length > 0 && rows.every((r) => (r.country ?? "India") === "India"), feed: feed.slice(0, 40), stored: false };
}

/**
 * Stored results when they exist; otherwise computed now, and stored once the morning is over everywhere: 08:00 at
 * UTC-12 is the latest any campus's window can end, plus 6 hours for publication delays.
 */
export async function dawnResultsFor(day: string, stored: DawnResults | null): Promise<DawnResults | null> {
  if (stored) return { ...stored, stored: true };
  const over = Date.now() > Date.parse(`${day}T08:00:00Z`) + (12 + 6) * 3_600_000;
  const tooOld = Date.now() - Date.parse(`${day}T00:00:00Z`) > 25 * 86_400_000;
  if (tooOld) return null; // older than the events we keep, and never stored
  const res = await dawnResults(day);
  if (over) {
    await sql`UPDATE dawn_chorus_days SET results = ${sql.json(res as never)}, results_at = now() WHERE day = ${day} AND results IS NULL`.catch(() => {});
    return { ...res, stored: true };
  }
  return res;
}
