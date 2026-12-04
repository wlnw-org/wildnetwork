import { sql } from "@/lib/db";
import { INCLUDED } from "@/lib/datasets";
import { projectPoint, type SpeciesSpot } from "@/lib/directory";
import { isSensitiveName } from "@/lib/sensitiveTaxa";

/**
 * Totals and map position for every project with linked data (see directory.ts for the rules).
 * Kept in history_cache ('directory|projects') for an hour, so the projects page does not scan dataset_records each visit.
 */
export interface ProjectTotals { records: number; species: number; datasets: number; point: { lat: number; lon: number } | null }
const KEY = "directory|projects";
const FRESH_MS = 3_600_000;

async function computeProjectTotals(): Promise<Record<string, ProjectTotals>> {
  const [spots, studies] = await Promise.all([
    sql<(SpeciesSpot & { project_id: string; dataset_id: string })[]>`
      SELECT pd.project_id, d.id AS dataset_id, d.precision_km::float AS precision_km, r.scientific_name, COUNT(*)::int AS n,
             AVG(r.lat)::float AS lat, AVG(r.lon)::float AS lon
      FROM project_datasets pd JOIN datasets d ON d.id = pd.dataset_id AND d.status = 'live'
      JOIN dataset_records r ON r.dataset_id = d.id AND r.verification = ANY(${INCLUDED})
      GROUP BY 1, 2, 3, 4`,
    sql<{ id: string; lat: number; lon: number }[]>`
      SELECT p.id, ((s.lat_min + s.lat_max) / 2)::float AS lat, ((s.lon_min + s.lon_max) / 2)::float AS lon
      FROM projects p JOIN studies s ON s.id = p.study_id`,
  ]);
  type Row = SpeciesSpot & { project_id: string; dataset_id: string };
  const by = new Map<string, Row[]>();
  for (const s of spots) by.set(s.project_id, [...(by.get(s.project_id) ?? []), s]);
  const out: Record<string, ProjectTotals> = {};
  for (const [id, rows] of by) {
    out[id] = {
      records: rows.reduce((a, r) => a + r.n, 0),
      species: new Set(rows.filter((r) => r.scientific_name.includes(" ")).map((r) => r.scientific_name)).size,
      datasets: new Set(rows.map((r) => r.dataset_id)).size,
      point: projectPoint(rows, isSensitiveName),
    };
  }
  // A study area is public already: its centre (to 0.1 degree) stands in when the datasets give no position.
  for (const s of studies) {
    const t = (out[s.id] ??= { records: 0, species: 0, datasets: 0, point: null });
    t.point ??= { lat: Math.round(s.lat * 10) / 10, lon: Math.round(s.lon * 10) / 10 };
  }
  return out;
}

export async function projectTotals(): Promise<Record<string, ProjectTotals>> {
  const [row] = await sql<{ data: Record<string, ProjectTotals>; age: number }[]>`
    SELECT data, EXTRACT(EPOCH FROM now() - computed_at) * 1000 AS age FROM history_cache WHERE key = ${KEY}`.catch(() => []);
  if (row && Number(row.age) < FRESH_MS) return row.data;
  try {
    const data = await computeProjectTotals();
    await sql`INSERT INTO history_cache (key, data, computed_at) VALUES (${KEY}, ${sql.json(data as never)}, now())
      ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, computed_at = now()`;
    return data;
  } catch {
    return row?.data ?? {};
  }
}
