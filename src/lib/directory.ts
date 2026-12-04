/**
 * Directory threshold (W2): which projects and stations get a dot on the /projects and /stations maps.
 * Everything below the minimum is still listed, by name with its totals, so the directory never looks empty, and the map
 * never fills up with stubs. Pure helpers here (tested in directory.test.ts); the queries are in directoryData.ts.
 *
 * Rules:
 * - A project is on the map when its report is published and its live datasets hold at least RECORDS checked records.
 *   Its dot is the centre of those records, protected species left out, rounded to the coarsest precision any of its
 *   datasets publishes at. With no usable records it falls back to the centre of its study area.
 * - A station is on the map when it has at least RECORDS records or WEEKS weeks with records.
 * - BirdWeather stations (opt-ins) are placed to whole degrees and never named on the map.
 */
export const DIRECTORY_MIN = { RECORDS: 1000, WEEKS: 8 } as const;

/** Records alone for projects; records or weeks of recording for stations. */
export const bigEnough = (records: number, weeks?: number | null): boolean =>
  records >= DIRECTORY_MIN.RECORDS || (weeks != null && weeks >= DIRECTORY_MIN.WEEKS);

/** Round to a step of km (about 111 km per degree), never finer than the owner chose. Same rule as roundTo in optin.ts. */
export function roundKm(v: number, km: number): number {
  const step = Math.max(km, 0.1) / 111;
  return Math.round(Math.round(v / step) * step * 1000) / 1000;
}

/** Whole degrees, for BirdWeather and protected species. */
export const wholeDegree = (v: number): number => Math.round(v);

export interface SpeciesSpot { scientific_name: string; n: number; lat: number; lon: number; precision_km: number }

/**
 * One dot for a project: the record-weighted centre of its species' mean positions, protected species left out,
 * rounded to the coarsest dataset precision used. Null when nothing is left.
 */
export function projectPoint(spots: SpeciesSpot[], isProtected: (name: string) => boolean): { lat: number; lon: number } | null {
  let n = 0, lat = 0, lon = 0, km = 0;
  for (const s of spots) {
    if (!s.n || isProtected(s.scientific_name) || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
    n += s.n; lat += s.lat * s.n; lon += s.lon * s.n; km = Math.max(km, s.precision_km);
  }
  if (!n) return null;
  return { lat: roundKm(lat / n, km), lon: roundKm(lon / n, km) };
}

/** A dot on a directory map. kind decides the popup wording; title is user text (shown as text, never HTML). */
export interface DirectoryPoint {
  lat: number; lon: number; kind: "project" | "station" | "optin" | "hydrophone";
  title: string | null; href: string | null; records: number; weeks?: number | null;
}
