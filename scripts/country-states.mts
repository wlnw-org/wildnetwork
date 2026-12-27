/**
 * Builds src/data/country-states.json for /arrivals/<country>/<state> (Kenya, United States, United Kingdom for now): per
 * state, county or nation (GADM level 1), which of the country's migrants (src/data/country-seasons.json) come and go there and
 * in which months, plus the 40 most recorded birds with their months. Same method as scripts/india-states.mts.
 *
 * Source: GBIF occurrence records of birds, CC0 and CC BY 4.0 only (mostly the eBird Observation Dataset), calendar years FROM
 * to TO, per area and month. A species' share of a month is its records over all bird records in that area and month, so the
 * birding calendar cancels out; presence = share / peak. A national migrant is listed for an area only when it has at least
 * MIN_SP records there and the area's own months give the same status with the national rules. Arrival and leaving: from the
 * quietest month, the first and last month at or above 0.25 of the peak. Areas need MIN_AREA records.
 *
 * Usage: pnpm exec tsx --env-file="$HOME/wlnw-server.env" scripts/country-states.mts [ISO ...]   (default KE US GB; 12 GBIF
 *   queries per area, ~700 in all; raw counts cached in .cache/country-states/<ISO>.json, so rules can be retuned for free;
 *   rerun yearly after country-seasons.mts)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import postgres from "postgres";
import { englishName } from "../src/lib/gbif";

const FROM = 2016, TO = 2025, MIN_AREA = 20000, MIN_SP = 40, KEEP = 40, CONC = 3;
const UA = { "User-Agent": "WildlifeNetwork/0.1 (https://wlnw.org)" };
const CACHE = ".cache/country-states";
mkdirSync(CACHE, { recursive: true });
const ISOS = process.argv.slice(2).length ? process.argv.slice(2) : ["KE", "US", "GB"];
const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function gbif<T>(p: Record<string, string>, open = true): Promise<T> {
  const q = new URLSearchParams(p);
  if (open) for (const l of ["CC0_1_0", "CC_BY_4_0"]) q.append("license", l);
  for (let i = 0; ; i++) {
    const r = await fetch(`https://api.gbif.org/v1/occurrence/search?${q}`, { headers: UA }).catch(() => null);
    if (r?.ok) return r.json() as Promise<T>;
    if (i >= 6) throw new Error(`gbif ${r?.status}`);
    await new Promise((res) => setTimeout(res, 3000 * (i + 1)));
  }
}

const mean = (a: number[], ms: number[]) => ms.reduce((s, m) => s + a[m - 1], 0) / ms.length;
function months(p: number[]): [number | null, number | null] {
  const start = p.indexOf(Math.min(...p));
  let arrive: number | null = null, leave: number | null = null;
  for (let i = 1; i < 12; i++) {
    const m = (start + i) % 12;
    if (p[m] >= 0.25) { if (arrive === null) arrive = m + 1; leave = m + 1; }
  }
  return [arrive, leave];
}
type Status = "winter" | "summer" | "passage";
/** Same rules as scripts/country-seasons.mts; cold and warm months swap south of 10 degrees S. */
function classify(p: number[], south: boolean): Status | null {
  const COLD = south ? [5, 6, 7, 8] : [11, 12, 1, 2], WARM = south ? [11, 12, 1, 2] : [5, 6, 7, 8];
  const w = mean(p, COLD), s = mean(p, WARM), peakMonth = p.indexOf(1) + 1;
  return w >= 0.5 && s <= 0.1 ? "winter" : s >= 0.5 && w <= 0.1 ? "summer" : [3, 4, 9, 10].includes(peakMonth) && w <= 0.2 && s <= 0.2 ? "passage" : null;
}

type NatMigrant = [string, string | null, Status, number, number | null, number | null, number[]];
type Country = { iso: string; name: string; south: boolean; migrants: NatMigrant[] };
const SEASONS = JSON.parse(readFileSync("src/data/country-seasons.json", "utf8")) as { countries: Record<string, Country> };
type Raw = { gid: string; name: string; totals: number[]; counts: Record<string, number[]> };

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const out: Record<string, unknown> = {};
for (const iso of ISOS) {
  const [cslug, country] = Object.entries(SEASONS.countries).find(([, c]) => c.iso === iso) ?? [];
  if (!country || !cslug) { console.log(`${iso}: not in country-seasons.json`); continue; }
  const natBySci = new Map(country.migrants.map((m) => [m[0], m]));
  const file = `${CACHE}/${iso}.json`;
  const cache: Record<string, Raw> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const f = await gbif<{ facets: { counts: { name: string; count: number }[] }[] }>({
    country: iso, classKey: "212", year: `${FROM},${TO}`, limit: "0", facet: "gadmLevel1Gid", facetLimit: "100" });
  const gids = f.facets[0].counts.filter((c) => c.count >= MIN_AREA).map((c) => c.name);
  console.log(`${country.name}: ${gids.length} areas`);
  const todo = gids.filter((g) => !cache[g]);
  let next = 0;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (next < todo.length) {
      const g = todo[next++];
      // The area's own name, from one record (the facet only gives ids).
      const one = await gbif<{ results: { gadm?: { level1?: { name?: string } } }[] }>({ gadmGid: g, classKey: "212", limit: "1" }, false);
      const r: Raw = { gid: g, name: one.results[0]?.gadm?.level1?.name ?? g, totals: Array(12).fill(0), counts: {} };
      for (let m = 1; m <= 12; m++) {
        const d = await gbif<{ count: number; facets: { counts: { name: string; count: number }[] }[] }>({
          gadmGid: g, classKey: "212", year: `${FROM},${TO}`, month: String(m), limit: "0", facet: "speciesKey", facetLimit: "3000" });
        r.totals[m - 1] = d.count;
        for (const x of d.facets[0]?.counts ?? []) (r.counts[x.name] ??= Array(12).fill(0))[m - 1] = x.count;
      }
      cache[g] = r;
      writeFileSync(file, JSON.stringify(cache));
      console.log(`  ${r.name}: ${r.totals.reduce((a, b) => a + b, 0).toLocaleString("en-GB")} records`);
    }
  }));

  // Scientific names for every key seen with enough records (gbif_taxa, then GBIF).
  const keys = [...new Set(gids.flatMap((g) => Object.entries(cache[g].counts).filter(([, a]) => a.reduce((x, y) => x + y, 0) >= MIN_SP).map(([k]) => Number(k))))];
  const taxa = new Map((await sql<{ species_key: number; scientific_name: string; vernacular_name: string | null }[]>`
    SELECT species_key, scientific_name, vernacular_name FROM gbif_taxa WHERE species_key IN ${sql(keys)}`).map((r) => [r.species_key, r]));

  const states: Record<string, unknown> = {};
  for (const g of gids) {
    const r = cache[g];
    const all = Object.entries(r.counts).map(([k, a]) => {
      const share = a.map((x, i) => (r.totals[i] ? x / r.totals[i] : 0)), peak = Math.max(...share);
      return { key: Number(k), n: a.reduce((x, y) => x + y, 0), p: share.map((v) => (peak ? v / peak : 0)) };
    });
    const migrants: [string, Status, number, number | null, number | null, number[]][] = [];
    for (const s of all) {
      const sci = taxa.get(s.key)?.scientific_name, nat = sci ? natBySci.get(sci) : undefined;
      if (!sci || !nat || s.n < MIN_SP || classify(s.p, country.south) !== nat[2]) continue;
      migrants.push([sci, nat[2], s.n, ...months(s.p), s.p.map((v) => Math.round(v * 100) / 100)]);
    }
    migrants.sort((a, b) => b[2] - a[2]);
    const top = [];
    for (const s of all.sort((a, b) => b.n - a.n).slice(0, KEEP)) {
      let t = taxa.get(s.key) ?? null;
      if (!t) {
        const sp = await fetch(`https://api.gbif.org/v1/species/${s.key}`, { headers: UA }).then((x) => x.json()) as { canonicalName?: string; scientificName: string };
        t = { species_key: s.key, scientific_name: sp.canonicalName ?? sp.scientificName, vernacular_name: await englishName(s.key) };
        taxa.set(s.key, t);
      }
      top.push([t.scientific_name, t.vernacular_name, s.n, s.p.map((v) => (v < 0.05 ? 0 : Math.max(1, Math.round(v * 9)))).join("")]);
    }
    const slug = slugify(r.name);
    states[slug] = { name: r.name, records: r.totals.reduce((a, b) => a + b, 0), migrants, top };
    console.log(`  ${r.name}: ${migrants.length} migrants`);
  }
  out[cslug] = { iso, name: country.name, states: Object.fromEntries(Object.entries(states).sort((a, b) => (a[1] as { name: string }).name.localeCompare((b[1] as { name: string }).name))) };
}
await sql.end();
writeFileSync("src/data/country-states.json", JSON.stringify({
  generated: new Date().toISOString().slice(0, 10), years: [FROM, TO],
  source: "GBIF.org occurrence records of birds, CC0 and CC BY 4.0, mostly the eBird Observation Dataset (Cornell Lab of Ornithology)",
  // countries[slug].states[slug]: migrants = [scientific name, status, records, arrival month, leaving month, presence Jan..Dec],
  // top = [scientific name, English name, records, months as 12 digits 0 to 9]
  countries: out,
}) + "\n");
console.log("wrote src/data/country-states.json");
