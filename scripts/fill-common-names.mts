// Fill missing English common names for species our own stations heard: station_weekly (all weeks) and events from the
// last 30 days whose vernacular_name is empty. Uses the shared lookup in src/lib/commonName.ts (stored names, then GBIF
// synonyms, cached in name_synonyms). Safe to run again: it only touches empty names and only writes names it found.
// Protected (sensitive) taxa are skipped, so they stay unnamed everywhere.
// Usage: pnpm exec tsx --env-file=<env file> scripts/fill-common-names.mts [--dry]
import { commonNames, synonymsFor } from "../src/lib/commonName";
import { sql } from "../src/lib/db";
import { PULLED_SOURCES } from "../src/lib/siteReport";
import { nameable } from "../src/lib/stations";

const dry = process.argv.includes("--dry");
const rows = await sql<{ sci: string }[]>`
  SELECT scientific_name AS sci FROM station_weekly WHERE vernacular_name IS NULL AND scientific_name IS NOT NULL
  UNION
  SELECT scientific_name FROM events WHERE vernacular_name IS NULL AND scientific_name IS NOT NULL
    AND event_start > now() - interval '30 days' AND source_system <> ALL(${PULLED_SOURCES})`;
const list = rows.map((r) => r.sci).filter((n) => nameable(n));
console.log(`${list.length} species without a name (${rows.length - list.length} protected, skipped)`);
await synonymsFor(list, list.length); // one GBIF lookup per species never asked before
const names = await commonNames(list);
let weekly = 0, events = 0;
for (const sci of list) {
  const n = names[sci];
  console.log(`${sci}: ${n ?? "(none found, shown in italics)"}`);
  if (!n || dry) continue;
  weekly += (await sql`UPDATE station_weekly SET vernacular_name = ${n} WHERE scientific_name = ${sci} AND vernacular_name IS NULL`).count;
  events += (await sql`UPDATE events SET vernacular_name = ${n} WHERE scientific_name = ${sci} AND vernacular_name IS NULL
    AND event_start > now() - interval '30 days' AND source_system <> ALL(${PULLED_SOURCES})`).count;
}
console.log(dry ? "dry run, nothing written" : `filled ${weekly} weekly rows and ${events} events`);
await sql.end();
