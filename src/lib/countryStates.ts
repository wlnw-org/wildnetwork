import DATA from "@/data/country-states.json";
import type { Row } from "@/components/CityBirds";

/** States, counties and nations of a few countries (src/data/country-states.json, scripts/country-states.mts).
 *  Migrant: [sci, status, records, arrive 1-12, leave 1-12, presence Jan..Dec]. India has its own (indiaStates.ts). */
export type Status = "winter" | "summer" | "passage";
export type Migrant = [string, Status, number, number | null, number | null, number[]];
export type CountryState = { slug: string; name: string; records: number; migrants: Migrant[]; top: Row[]; country: string; countryName: string };

type RawCountry = { iso: string; name: string; states: Record<string, Omit<CountryState, "slug" | "country" | "countryName">> };
const RAW = DATA.countries as unknown as Record<string, RawCountry>;
export const STATES_YEARS = DATA.years as [number, number];
export const STATES_GENERATED = DATA.generated;
/** What a level 1 area is called, for headings like "Other states". */
export const AREA_WORD: Record<string, [string, string]> = { kenya: ["county", "counties"], "united-states": ["state", "states"], uk: ["nation", "nations"] };
/** Enough to answer something: index and link only these. */
export const MIN_MIGRANTS = 5;

export function countryStates(country: string): CountryState[] {
  const c = RAW[country];
  return c ? Object.entries(c.states).map(([slug, s]) => ({ slug, ...s, country, countryName: c.name })) : [];
}
export const countryState = (country: string, slug: string) => countryStates(country).find((s) => s.slug === slug) ?? null;
export const listedStates = (country: string) => countryStates(country).filter((s) => s.migrants.length >= MIN_MIGRANTS);
export const STATE_COUNTRIES = Object.keys(RAW);

/** Areas where this species comes and goes (same status as nationally), most records first, across these countries. */
export function countryStatesFor(sci: string) {
  return STATE_COUNTRIES.flatMap((c) => listedStates(c)).map((s) => ({ s, m: s.migrants.find((x) => x[0] === sci) }))
    .filter((x): x is { s: CountryState; m: Migrant } => !!x.m).sort((a, b) => b.m[2] - a.m[2]).map((x) => x.s);
}
