import { sql } from "@/lib/db";
import { INCLUDED, type Checks } from "@/lib/datasets";
import { getSpeciesMedia, type SpeciesMedia } from "@/lib/media";
import type { Project } from "@/lib/projects";
import { REPORT_LIMITS, onAxis, weekAxis, withoutProtected } from "@/lib/projectStats";
import { isSensitiveName } from "@/lib/sensitiveTaxa";
import { getStudy, studyDashboard } from "@/lib/studies";

/**
 * The published view of a project (W1): figures from the records of the project's live datasets (dataset_records, checked
 * records only), plus the study dashboard when the project is linked to a study area. Protected species (scripts/
 * sensitive_species.txt) count in the totals but are never named; the page says how many were held back.
 * Nothing here is a download: dataset CSVs stay on the dataset pages, and study rows from BirdWeather are shown only.
 */
export interface LinkedDataset {
  id: string; title: string; status: string; method: "machine" | "human"; classifier: string | null; min_conf: number;
  license: string; records: number; precision_km: number; checks: Checks | null;
}
export interface SpeciesLine { scientific_name: string; vernacular: string | null; n: number; weeks?: number[] }
export interface ProjectReport {
  datasets: LinkedDataset[];
  totals: { records: number; species: number; sites: number; first: string | null; last: string | null } | null;
  axis: string[];
  species: SpeciesLine[];
  activity: SpeciesLine[];
  study: { id: string; title: string; watchedCells: number; cells: number; top: SpeciesLine[] } | null;
  spotlight: { scientific_name: string; vernacular: string | null; n: number; weeks: number[]; axis: string[]; from: "datasets" | "study"; media: SpeciesMedia | null } | null;
  /** Protected species left out of every list on the page. */
  hidden: number;
}

const DATASET_COLS = sql`d.id, d.title, d.status, d.method, d.classifier, d.min_conf, d.license, d.records, d.precision_km, d.checks`;

export const linkedDatasets = (projectId: string) => sql<LinkedDataset[]>`
  SELECT ${DATASET_COLS} FROM project_datasets pd JOIN datasets d ON d.id = pd.dataset_id
  WHERE pd.project_id = ${projectId} ORDER BY d.title`;

/** Datasets the owner may link: their own and their collaborators', not withdrawn. */
export const linkableDatasets = (p: Pick<Project, "id" | "owner">) => sql<{ id: string; title: string; status: string }[]>`
  SELECT d.id, d.title, d.status FROM datasets d
  WHERE d.status <> 'withdrawn' AND (d.owner = ${p.owner} OR d.owner IN (SELECT orcid FROM project_members WHERE project_id = ${p.id}))
  ORDER BY d.title LIMIT 100`;

/** A common name for each species, from the weekly table (the same names the map uses). */
async function vernaculars(names: string[]): Promise<Map<string, string>> {
  if (!names.length) return new Map();
  const rows = await sql<{ scientific_name: string; v: string }[]>`
    SELECT scientific_name, MIN(vernacular_name) AS v FROM species_weekly
    WHERE scientific_name = ANY(${names}) AND vernacular_name IS NOT NULL AND week >= CURRENT_DATE - 365 GROUP BY 1`;
  return new Map(rows.map((r) => [r.scientific_name, r.v]));
}

export async function projectReport(p: Project): Promise<ProjectReport> {
  const datasets = await linkedDatasets(p.id);
  const ids = datasets.filter((d) => d.status === "live").map((d) => d.id);
  let hidden = new Set<string>();
  const report: ProjectReport = { datasets, totals: null, axis: [], species: [], activity: [], study: null, spotlight: null, hidden: 0 };

  if (ids.length) {
    const where = sql`dataset_id = ANY(${ids}) AND verification = ANY(${INCLUDED})`;
    const [[t], perSpecies] = await Promise.all([
      sql<{ records: number; species: number; sites: number; first: string | null; last: string | null }[]>`
        SELECT COUNT(*)::int AS records, COUNT(DISTINCT scientific_name) FILTER (WHERE scientific_name LIKE '% %')::int AS species,
               COUNT(DISTINCT (dataset_id, site))::int AS sites, MIN(ts)::date::text AS first, MAX(ts)::date::text AS last
        FROM dataset_records WHERE ${where}`,
      sql<{ scientific_name: string; n: number }[]>`
        SELECT scientific_name, COUNT(*)::int AS n FROM dataset_records WHERE ${where} GROUP BY 1 ORDER BY 2 DESC, 1`,
    ]);
    report.totals = t?.records ? t : null;
    const { shown, hidden: h } = withoutProtected(perSpecies, isSensitiveName);
    hidden = new Set(h);
    const listed = shown.slice(0, REPORT_LIMITS.SPECIES_LIST);
    const names = await vernaculars(listed.map((s) => s.scientific_name));
    report.species = listed.map((s) => ({ ...s, vernacular: names.get(s.scientific_name) ?? null }));
    report.axis = weekAxis(t?.first ?? null, t?.last ?? null);
    const top = report.species.slice(0, REPORT_LIMITS.ACTIVITY_SPECIES).map((s) => s.scientific_name);
    const want = [...new Set([...top, ...(p.spotlight && !isSensitiveName(p.spotlight) ? [p.spotlight] : [])])];
    if (want.length && report.axis.length) {
      const weekly = await sql<{ scientific_name: string; week: string; n: number }[]>`
        SELECT scientific_name, date_trunc('week', ts)::date::text AS week, COUNT(*)::int AS n FROM dataset_records
        WHERE ${where} AND scientific_name = ANY(${want}) AND ts >= ${report.axis[0]}::date GROUP BY 1, 2`;
      const series = (name: string) => onAxis(report.axis, weekly.filter((w) => w.scientific_name === name));
      report.activity = report.species.slice(0, REPORT_LIMITS.ACTIVITY_SPECIES).map((s) => ({ ...s, weeks: series(s.scientific_name) }));
      const pick = p.spotlight && perSpecies.find((s) => s.scientific_name === p.spotlight);
      if (pick && !isSensitiveName(pick.scientific_name)) {
        report.spotlight = { scientific_name: pick.scientific_name, vernacular: names.get(pick.scientific_name) ?? (await vernaculars([pick.scientific_name])).get(pick.scientific_name) ?? null,
          n: pick.n, weeks: series(pick.scientific_name), axis: report.axis, from: "datasets", media: null };
      }
    }
  }

  const study = p.study_id ? await getStudy(p.study_id).catch(() => null) : null;
  if (study) {
    const dash = await studyDashboard(study);
    const { shown, hidden: h } = withoutProtected(dash.top, isSensitiveName);
    h.forEach((n) => hidden.add(n));
    report.study = {
      id: study.id, title: study.title, cells: dash.coverage.length, watchedCells: dash.coverage.filter((c) => c.watched > 0).length,
      top: shown.slice(0, 12).map((s) => ({ scientific_name: s.scientific_name, vernacular: s.vernacular_name, n: s.n })),
    };
    // A spotlight species that is not in the datasets: its weekly records in the study area over the last year (shown only).
    if (!report.spotlight && p.spotlight && !isSensitiveName(p.spotlight)) {
      const rows = await sql<{ week: string; n: number; v: string | null }[]>`
        SELECT week::text AS week, SUM(count)::int AS n, MIN(vernacular_name) AS v FROM species_weekly
        WHERE scientific_name = ${p.spotlight} AND week >= CURRENT_DATE - 364
          AND cell_lat BETWEEN ${study.lat_min} AND ${study.lat_max} AND cell_lon BETWEEN ${study.lon_min} AND ${study.lon_max}
        GROUP BY 1`;
      if (rows.length) {
        const today = new Date().toISOString().slice(0, 10);
        const axis = weekAxis(new Date(Date.now() - 364 * 86_400_000).toISOString().slice(0, 10), today);
        report.spotlight = { scientific_name: p.spotlight, vernacular: rows.find((r) => r.v)?.v ?? null, n: rows.reduce((a, r) => a + r.n, 0),
          weeks: onAxis(axis, rows), axis, from: "study", media: null };
      }
    }
  }

  if (report.spotlight) report.spotlight.media = await getSpeciesMedia(report.spotlight.scientific_name).catch(() => null);
  report.hidden = hidden.size;
  return report;
}

/** Species the owner can choose for the spotlight: named species from the datasets and the study area, protected ones never. */
export function spotlightChoices(r: ProjectReport): { name: string; label: string }[] {
  const seen = new Set<string>(), out: { name: string; label: string }[] = [];
  for (const s of [...r.species, ...(r.study?.top ?? [])]) {
    if (seen.has(s.scientific_name) || !s.scientific_name.includes(" ")) continue;
    seen.add(s.scientific_name);
    out.push({ name: s.scientific_name, label: s.vernacular ? `${s.vernacular} (${s.scientific_name})` : s.scientific_name });
  }
  return out;
}
