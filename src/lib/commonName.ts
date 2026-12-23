import { sql } from "@/lib/db";
import { resolveName, type NameFacts } from "@/lib/commonNameRules";
import { gbifJson } from "@/lib/gbif";

export { nameLabel, resolveName, type NameFacts } from "@/lib/commonNameRules";

/**
 * One place for species common names (station feeds, Live now, campus lists, overlay, widget, weekly card).
 *
 * Order, first found wins:
 *  1. the name the station sent with the detection (events / station_weekly vernacular_name), applied by callers per row;
 *  2. a stored name: GBIF's checklist name (gbif_taxa), then a name another source sent for the species (station_weekly),
 *     then the species picture's page title (species_media), each tried under the scientific name and then its synonyms;
 *  3. other languages: species_names / species_media.names under the name or a synonym, else the English name;
 *  4. nothing: callers show the scientific name in italics (see nameLabel). Never an empty label.
 * Synonyms come from GBIF once per name and are cached in name_synonyms.
 */

async function facts(names: string[]): Promise<Record<string, NameFacts>> {
  if (!names.length) return {};
  const out: Record<string, NameFacts> = {};
  const at = (n: string) => (out[n] ??= {});
  const [g, s, m, l] = await Promise.all([
    sql<{ n: string; v: string }[]>`SELECT DISTINCT ON (scientific_name) scientific_name AS n, vernacular_name AS v FROM gbif_taxa
      WHERE scientific_name = ANY(${names}) AND vernacular_name IS NOT NULL ORDER BY scientific_name, fetched_at DESC`.catch(() => []),
    sql<{ n: string; v: string }[]>`SELECT scientific_name AS n, MIN(vernacular_name) AS v FROM station_weekly
      WHERE scientific_name = ANY(${names}) AND vernacular_name IS NOT NULL GROUP BY 1`.catch(() => []),
    sql<{ n: string; v: string | null; names: Record<string, string> | null }[]>`SELECT scientific_name AS n, title AS v, names FROM species_media
      WHERE scientific_name = ANY(${names})`.catch(() => []),
    sql<{ n: string; names: Record<string, string> }[]>`SELECT scientific_name AS n, names FROM species_names WHERE scientific_name = ANY(${names})`.catch(() => []),
  ]);
  for (const r of g) at(r.n).gbif = r.v;
  for (const r of s) at(r.n).sent = r.v;
  for (const r of m) { at(r.n).media = r.v; at(r.n).local = { ...(r.names ?? {}) }; }
  for (const r of l) at(r.n).local = { ...(at(r.n).local ?? {}), ...r.names };
  return out;
}

/** At most this many GBIF lookups per call, so a page never waits on many; the rest are found on later calls. */
const MAX_LOOKUPS = 6;

/** GBIF backbone: the accepted name and its synonyms (species names only), excluding `sci` itself. */
async function gbifSynonyms(sci: string): Promise<string[]> {
  const m = await gbifJson<{ usageKey?: number; acceptedUsageKey?: number; matchType?: string; rank?: string; status?: string; species?: string }>(
    "/species/match", new URLSearchParams({ name: sci, kingdom: "Animalia", verbose: "false" }), 1);
  if (!m.usageKey || m.matchType !== "EXACT" || !["SPECIES", "SUBSPECIES"].includes(m.rank ?? "")) return [];
  const key = m.acceptedUsageKey ?? m.usageKey;
  const syn = await gbifJson<{ results: { canonicalName?: string; rank?: string }[] }>(`/species/${key}/synonyms`, new URLSearchParams({ limit: "50" }), 1);
  const all = [m.species, ...syn.results.filter((r) => r.rank === "SPECIES").map((r) => r.canonicalName)];
  return [...new Set(all.filter((n): n is string => !!n && n !== sci && /^[A-Z][a-z]+ [a-z-]+$/.test(n)))];
}

/** Cached synonyms; looks up (and stores) up to `lookups` names GBIF was never asked about. */
export async function synonymsFor(names: string[], lookups = MAX_LOOKUPS): Promise<Record<string, string[]>> {
  if (!names.length) return {};
  const rows = await sql<{ n: string; names: string[] }[]>`SELECT scientific_name AS n, names FROM name_synonyms WHERE scientific_name = ANY(${names})`.catch(() => null);
  if (!rows) return {};
  const out: Record<string, string[]> = Object.fromEntries(rows.map((r) => [r.n, r.names]));
  const todo = names.filter((n) => !(n in out)).slice(0, lookups);
  await Promise.all(todo.map(async (n) => {
    try {
      const syn = await gbifSynonyms(n);
      await sql`INSERT INTO name_synonyms (scientific_name, names) VALUES (${n}, ${syn}) ON CONFLICT (scientific_name) DO UPDATE SET names = EXCLUDED.names, fetched_at = now()`;
      out[n] = syn;
    } catch { /* GBIF unreachable: nothing cached, try again next time */ }
  }));
  return out;
}

/**
 * Common names for scientific names, in `lang` (English when that language has none). Missing entries mean no name
 * is known: show the scientific name in italics.
 */
export async function commonNames(list: (string | null | undefined)[], lang = "en"): Promise<Record<string, string>> {
  const names = [...new Set(list.filter((n): n is string => !!n))];
  if (!names.length) return {};
  const f = await facts(names);
  const out: Record<string, string> = {};
  const missing: string[] = [];
  for (const n of names) {
    // GBIF's checklist name beats a picture title even under a synonym, so look synonyms up when it is missing.
    const v = resolveName(n, lang, f);
    if (v && (f[n]?.gbif || (lang !== "en" && f[n]?.local?.[lang]))) out[n] = v;
    else missing.push(n);
  }
  if (missing.length) {
    const syn = await synonymsFor(missing);
    const extra = [...new Set(Object.values(syn).flat())].filter((n) => !(n in f));
    Object.assign(f, await facts(extra));
    for (const n of missing) {
      const v = resolveName(n, lang, f, syn);
      if (v) out[n] = v;
    }
  }
  return out;
}
