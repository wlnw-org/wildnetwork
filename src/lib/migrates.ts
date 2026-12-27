/**
 * "Does the X migrate?" from our own data, for species pages. Arrival dates (a real absence before each arrival, phenology.ts)
 * say where to look; each continent with arrival dates is then judged by its 5 degree areas: resident when enough of them have
 * the species all year, migratory when almost none do, unclear (left out) in between or with too few areas. Whole continents
 * are not used because a migrant can be present somewhere in a continent all year (swifts breed in north Africa and winter in
 * the south). UK and India seasons (GBIF, ukSeasons.ts and india-seasons.json) count as migratory evidence. No answer when
 * there is nothing to go on: the page says nothing rather than guess. Thresholds in MIGRATES below (kept here, not in methods.ts, so the tests need no database).
 */
/** "Does it migrate?" on species pages (/methods#migrates). Per 5 degree area over the last year: a month is
 *  watched when the class has at least MIN_EFFORT_WEEK records there, the species is present in a watched month with >= 2 records
 *  and >= PRESENT_SHARE of the class; an area needs MIN_MONTHS watched months and CELL_RECORDS records of the species, and is
 *  year-round when present in >= YEAR_ROUND_MONTHS of its watched months. A continent with arrival dates is resident when
 *  >= RESIDENT_SHARE of its areas are year-round, migratory when < MIGRANT_SHARE are, else unclear; both need >= MIN_AREAS areas.
 *  When the species is recorded all year somewhere in the continent (yearRound.ts) or is resident in another continent, migratory also needs >= SEASONAL_SHARE of the
 *  areas to be seasonal (present in 2 months to SEASONAL_MONTHS of watched months): otherwise thin data reads as a migrant. */
export const MIGRATES = { PRESENT_SHARE: 0.0005, MIN_MONTHS: 9, CELL_RECORDS: 20, YEAR_ROUND_MONTHS: 0.85, RESIDENT_SHARE: 0.25, MIGRANT_SHARE: 0.1, MIN_AREAS: 5, SEASONAL_MONTHS: 0.6, SEASONAL_SHARE: 0.5 };

export type MigrationKind = "yes" | "partly" | "no";
export type MigrationAnswer = {
  kind: MigrationKind;
  migrant: string[];
  resident: string[];
  uk: "summer" | "winter" | null;
  india: "winter" | "summer" | "passage" | null;
};

/** Classes where "migrate" is the question people ask and our arrival dates mean something. */
const MIGRATION_GROUPS = new Set(["avian", "bat"]);

export function migrationAnswer(input: {
  grp: string;
  /** Continents with arrival dates: how many qualifying areas, and how many of them have the species all year. */
  regions: { region: string; areas: number; yearRound: number; seasonal: number; allYearInContinent: boolean }[];
  uk?: string | null;
  india?: string | null;
}): MigrationAnswer | null {
  if (!MIGRATION_GROUPS.has(input.grp)) return null;
  type R = (typeof input.regions)[number];
  const share = (r: R, n: number) => (r.areas ? n / r.areas : 0);
  const enough = (r: R) => r.areas >= MIGRATES.MIN_AREAS;
  const resident = input.regions.filter((r) => enough(r) && share(r, r.yearRound) >= MIGRATES.RESIDENT_SHARE).map((r) => r.region);
  // Clearly seasonal areas are needed where the species is also around all year: in the continent, or elsewhere (a "Partly").
  const migrant = input.regions.filter((r) => enough(r) && share(r, r.yearRound) < MIGRATES.MIGRANT_SHARE
    && (!(r.allYearInContinent || resident.length > 0) || share(r, r.seasonal) >= MIGRATES.SEASONAL_SHARE)).map((r) => r.region);
  const uk = input.uk === "summer" || input.uk === "winter" ? input.uk : null;
  const india = input.india === "winter" || input.india === "summer" || input.india === "passage" ? input.india : null;
  const migratory = migrant.length > 0 || uk !== null || india !== null;
  if (migratory) return { kind: resident.length ? "partly" : "yes", migrant, resident, uk, india };
  if (resident.length) return { kind: "no", migrant, resident, uk, india };
  return null;
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** The same answer as plain English, for FAQ structured data (search engines read the English page). */
export function migrationText(a: MigrationAnswer): string {
  const extra = [
    a.uk === "summer" ? "In the UK it is a summer visitor." : a.uk === "winter" ? "In the UK it is a winter visitor." : "",
    a.india === "winter" ? "In India it is a winter visitor." : a.india === "summer" ? "In India it is a summer visitor." : a.india === "passage" ? "It passes through India on migration." : "",
  ].filter(Boolean).join(" ");
  if (a.kind === "no") return `Not where Wildlife Network can measure it: it is recorded all year in ${list(a.resident)}. Short or partial movements can still happen.`;
  const arrives = a.migrant.length ? ` It arrives each year after weeks away in ${list(a.migrant)}.` : "";
  if (a.kind === "partly") return `Partly.${arrives} It is recorded all year in ${list(a.resident)}. In many species some populations migrate and others stay.${extra ? " " + extra : ""}`;
  return `Yes, it migrates.${arrives}${extra ? " " + extra : ""}`;
}
