import { cache } from "react";
import { sql } from "@/lib/db";
import { getSpeciesMedia } from "@/lib/media";
import { getAdminSession } from "@/lib/orcid";
import { MAINTAINER } from "@/lib/projects";
import { loadStations, nameable, type Station } from "@/lib/stations";
import { campusLevel, groupRank, type Kind, type LiveRow, type MonthReason } from "@/lib/campus";

/**
 * Campus Chorus, database side. Everything "since the station started" comes from station_weekly (raw events are kept only
 * about 30 days). A species counts once its stations have at least one high-confidence detection of it (count of
 * high_conf_count >= 1), so a single low-confidence guess never adds a species. Species-level names only
 * (COALESCE(is_species, true)), as in milestones. Sensitive taxa are counted but never named.
 */

export interface Campus {
  id: number; slug: string; name: string; kind: Kind; city: string | null; state: string | null; country: string | null;
  website: string | null; about: string | null; stationIds: string[]; status: "draft" | "live" | "sample";
  mascot: { sci: string; name: string | null; note: string | null } | null;
}

export interface CampusSpecies {
  sci: string; name: string | null; grp: string; first: string; last: string; weeks: number; detections: number;
  /** High-confidence detections in the current week (Monday to Sunday, UTC). */
  thisWeek: number;
}

export interface CampusSpeciesList {
  /** Nameable species, sorted by group (birds first), then weeks heard. */
  species: CampusSpecies[];
  /** Sensitive taxa: counted in totals, never named. */
  protectedCount: number;
  protectedThisWeek: number;
  protectedNew: number;
}

export interface CampusSummary {
  total: number; birds: number; thisWeek: number; birdsThisWeek: number; newThisWeek: number; weeks: number; firstWeek: string | null;
  level: ReturnType<typeof campusLevel>;
}

/** The maintainer, freshly signed in with ORCID (the same rule as /admin). */
export async function isCampusAdmin(): Promise<boolean> {
  const a = await getAdminSession().catch(() => null);
  return a?.session.orcid === MAINTAINER.orcid && !!a.fresh;
}

type Row = { id: number; slug: string; name: string; kind: Kind; city: string | null; state: string | null; country: string | null; website: string | null; about: string | null; station_ids: string[]; status: Campus["status"]; mascot_sci?: string | null; mascot_name?: string | null; mascot_note?: string | null };
const toCampus = (r: Row): Campus => ({
  id: r.id, slug: r.slug, name: r.name, kind: r.kind, city: r.city, state: r.state, country: r.country, website: r.website, about: r.about,
  stationIds: r.station_ids ?? [], status: r.status,
  // A protected species is never shown as a mascot, even if one was saved before it joined the protected list.
  mascot: r.mascot_sci && nameable(r.mascot_sci) ? { sci: r.mascot_sci, name: r.mascot_name ?? null, note: r.mascot_note ?? null } : null,
});

/** A live or sample campus; drafts only when `draft` is allowed (admins). */
export async function getCampus(slug: string, draft = false): Promise<Campus | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const [r] = await sql<Row[]>`SELECT * FROM campuses WHERE slug = ${slug} AND (status <> 'draft' OR ${draft})`;
  return r ? toCampus(r) : null;
}

/** The campus's stations that may be shown (loadStations drops test stations and hidden sources). */
export const campusStations = (c: Pick<Campus, "stationIds">): Promise<Station[]> => loadStations(c.stationIds);

/** English common names (GBIF's) for scientific names missing one, as on station pages. */
async function commonNames(list: string[]): Promise<Record<string, string>> {
  if (!list.length) return {};
  const rows = await sql<{ scientific_name: string; vernacular_name: string }[]>`
    SELECT DISTINCT ON (scientific_name) scientific_name, vernacular_name FROM gbif_taxa
    WHERE scientific_name = ANY(${list}) AND vernacular_name IS NOT NULL`.catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.scientific_name, r.vernacular_name]));
}

export const campusSpecies = cache(async (stationIds: string[]): Promise<CampusSpeciesList> => {
  if (!stationIds.length) return { species: [], protectedCount: 0, protectedThisWeek: 0, protectedNew: 0 };
  const rows = await sql<{ sci: string; name: string | null; grp: string; first: string; last: string; weeks: number; detections: number; this_week: number; is_new: boolean }[]>`
    WITH w AS (
      SELECT w.scientific_name AS sci, MIN(w.vernacular_name) AS name, COALESCE(MIN(g.grp), 'other') AS grp,
             MIN(w.week) FILTER (WHERE w.high_conf_count > 0) AS first, MAX(w.week) FILTER (WHERE w.high_conf_count > 0) AS last,
             COUNT(DISTINCT w.week) FILTER (WHERE w.high_conf_count > 0)::int AS weeks, SUM(w.high_conf_count)::int AS detections,
             COALESCE(SUM(w.high_conf_count) FILTER (WHERE w.week = date_trunc('week', now())::date), 0)::int AS this_week
      FROM station_weekly w LEFT JOIN species_group g USING (scientific_name)
      WHERE w.deployment_id = ANY(${stationIds}) AND COALESCE(g.is_species, true)
      GROUP BY w.scientific_name
      HAVING SUM(w.high_conf_count) >= 1
    )
    SELECT sci, name, grp, first::text, last::text, weeks, detections, this_week, first = date_trunc('week', now())::date AS is_new FROM w`;
  const named = rows.filter((r) => nameable(r.sci)), hidden = rows.filter((r) => !nameable(r.sci));
  const names = await commonNames(named.filter((r) => !r.name).map((r) => r.sci));
  const species = named
    .map((r) => ({ sci: r.sci, name: r.name ?? names[r.sci] ?? null, grp: r.grp, first: r.first, last: r.last, weeks: r.weeks, detections: r.detections, thisWeek: r.this_week }))
    .sort((a, b) => groupRank(a.grp) - groupRank(b.grp) || b.weeks - a.weeks || b.detections - a.detections || a.sci.localeCompare(b.sci));
  return {
    species,
    protectedCount: hidden.length,
    protectedThisWeek: hidden.filter((r) => r.this_week > 0).length,
    protectedNew: hidden.filter((r) => r.is_new).length,
  };
});

/** Monday of the current week (UTC), as station_weekly stores it. */
export const currentWeek = () => {
  const d = new Date(); const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
};

export const campusSummary = cache(async (stationIds: string[]): Promise<CampusSummary> => {
  const list = await campusSpecies(stationIds);
  const week = currentWeek();
  const [{ weeks, first }] = stationIds.length
    ? await sql<{ weeks: number; first: string | null }[]>`
        SELECT COUNT(DISTINCT week)::int AS weeks, MIN(week)::text AS first FROM station_weekly WHERE deployment_id = ANY(${stationIds})`
    : [{ weeks: 0, first: null }];
  const sp = list.species;
  const total = sp.length + list.protectedCount;
  return {
    total,
    birds: sp.filter((s) => s.grp === "avian").length,
    thisWeek: sp.filter((s) => s.thisWeek > 0).length + list.protectedThisWeek,
    birdsThisWeek: sp.filter((s) => s.grp === "avian" && s.thisWeek > 0).length,
    newThisWeek: sp.filter((s) => s.first === week).length + list.protectedNew,
    weeks, firstWeek: first,
    level: campusLevel(total),
  };
});

/** Photos for these species from species_media (cached Wikipedia / iNaturalist / BirdNET+ pictures with their credits). */
export async function speciesPhotos(names: string[]): Promise<Record<string, { url: string; credit: string | null; license: string | null; page: string | null }>> {
  if (!names.length) return {};
  const rows = await sql<{ scientific_name: string; thumb_url: string | null; attribution: string | null; license: string | null; page_url: string | null; source: string }[]>`
    SELECT scientific_name, thumb_url, attribution, license, page_url, source FROM species_media
    WHERE scientific_name = ANY(${names}) AND thumb_url IS NOT NULL`.catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.scientific_name, {
    url: r.thumb_url!, credit: r.attribution ?? (r.source === "wikipedia" ? "Wikipedia" : null), license: r.license, page: r.page_url,
  }]));
}

export interface LiveCampus { slug: string; name: string; kind: Kind; city: string | null; state: string | null; species: number; level: ReturnType<typeof campusLevel> }

/** Live campuses (the sample is left out), most species first. */
export async function liveCampuses(): Promise<LiveCampus[]> {
  const rows = await sql<(Pick<Row, "slug" | "name" | "kind" | "city" | "state"> & { species: number })[]>`
    SELECT c.slug, c.name, c.kind, c.city, c.state,
      (SELECT COUNT(*) FROM (
         SELECT w.scientific_name FROM station_weekly w LEFT JOIN species_group g USING (scientific_name)
         WHERE w.deployment_id = ANY(c.station_ids) AND COALESCE(g.is_species, true)
         GROUP BY 1 HAVING SUM(w.high_conf_count) >= 1) s)::int AS species
    FROM campuses c WHERE c.status = 'live'`.catch(() => []);
  return rows.map((r) => ({ ...r, level: campusLevel(r.species) })).sort((a, b) => b.species - a.species || a.name.localeCompare(b.name));
}

/** The live or sample campus a station belongs to, for the line on station pages. */
export async function campusForStation(stationId: string): Promise<{ slug: string; name: string; level: ReturnType<typeof campusLevel> } | null> {
  const [c] = await sql<{ slug: string; name: string; station_ids: string[] }[]>`
    SELECT slug, name, station_ids FROM campuses WHERE ${stationId} = ANY(station_ids) AND status IN ('live', 'sample')
    ORDER BY (status = 'live') DESC, id LIMIT 1`.catch(() => []);
  if (!c) return null;
  const s = await campusSummary(c.station_ids);
  return { slug: c.slug, name: c.name, level: s.level };
}

export interface CampusData {
  campus: Campus; stations: Station[]; list: CampusSpeciesList; summary: CampusSummary;
  photos: Awaited<ReturnType<typeof speciesPhotos>>;
  /** Live now strip: newest public detections (stationFeed rules) and when the stations were last heard. */
  feed: LiveRow[]; newest: string | null;
  month: { sci: string; reason: MonthReason } | null;
  mascotFacts: { weeksThisYear: number; lastWeek: string | null } | null;
}

/** Everything a campus page and its cards need. Drafts only with `draft` (the admin preview). */
export const loadCampus = cache(async (slug: string, draft = false): Promise<CampusData | null> => {
  const campus = await getCampus(slug, draft);
  if (!campus) return null;
  const stations = await campusStations(campus);
  const ids = stations.map((s) => s.id);
  const [list, summary] = await Promise.all([campusSpecies(ids), campusSummary(ids)]);
  let photos = await speciesPhotos(list.species.map((s) => s.sci));
  // Species never looked up yet: fetch a few (Wikipedia / iNaturalist, stored in species_media) so the next render has them.
  const missing = list.species.filter((s) => !photos[s.sci]).slice(0, 12).map((s) => s.sci);
  if (missing.length) {
    await Promise.all(missing.map((n) => getSpeciesMedia(n).catch(() => null)));
    photos = await speciesPhotos(list.species.map((s) => s.sci));
  }
  // No common name from the station or GBIF: use the species picture's page title (Wikipedia or iNaturalist), like the events API.
  const unnamed = list.species.filter((s) => !s.name).map((s) => s.sci);
  if (unnamed.length) {
    const rows = await sql<{ scientific_name: string; title: string }[]>`
      SELECT scientific_name, title FROM species_media WHERE scientific_name = ANY(${unnamed}) AND title IS NOT NULL AND lower(title) <> lower(scientific_name)`.catch(() => []);
    const t = Object.fromEntries(rows.map((r) => [r.scientific_name, r.title]));
    list.species = list.species.map((s) => (s.name || !t[s.sci] ? s : { ...s, name: t[s.sci] }));
  }
  const { liveFeed, campusBirdOfMonth, mascotFacts } = await import("@/lib/campusLive");
  const [feed, month, facts] = await Promise.all([
    liveFeed(stations, 5).catch(() => []),
    campusBirdOfMonth(stations).catch(() => null),
    campus.mascot ? mascotFacts(stations, campus.mascot.sci).catch(() => null) : Promise.resolve(null),
  ]);
  // Mascot and bird of the month need a photo too, even when the list has no card for them.
  const extra = [campus.mascot?.sci, month?.sci].filter((n): n is string => !!n && !photos[n]);
  if (extra.length) {
    await Promise.all(extra.map((n) => getSpeciesMedia(n).catch(() => null)));
    photos = { ...photos, ...(await speciesPhotos(extra)) };
  }
  const newest = feed[0]?.t ?? stations.map((s) => s.lastHeard).filter((x): x is string => !!x).sort().at(-1) ?? null;
  return { campus, stations, list, summary, photos, feed, newest, month, mascotFacts: facts };
});
