// /arrivals/<region>/<class>: the same page as /arrivals/<region> for one class (bats, insects...). A path, not ?group=, so
// it can be cached. Old ?group= links redirect here (next.config.ts).
import type { Metadata } from "next";
import { regionBySlug } from "@/lib/regions";
import { countryBySlug } from "@/lib/countries";
import { GROUPS } from "@/lib/methods";
import { countryState } from "@/lib/countryStates";
import CountryStateArrivals, { stateMetadata } from "@/components/CountryStateArrivals";
import RegionArrivals from "../page";

const CLASS_WORD: Record<string, string> = { bat: "bats", amphibian: "frogs and other amphibians", insect: "insects", mammal: "mammals", marine: "sea animals", other: "other species" };
export const revalidate = 86400;
export async function generateStaticParams() { return []; }
export async function generateMetadata({ params }: { params: Promise<{ region: string; group: string }> }): Promise<Metadata> {
  const { region, group } = await params;
  // Not a class: a state, county or nation (/arrivals/kenya/nairobi, /arrivals/united-states/texas).
  const st = (GROUPS as readonly string[]).includes(group) ? null : countryState(region, group);
  if (st) return stateMetadata(st);
  const r = regionBySlug(region), c = r ? null : countryBySlug(region);
  const where = r?.name ?? c?.name ?? region;
  const what = CLASS_WORD[group] ?? "species";
  // Each class has its own list, but the region page stays the one to show in search results.
  return {
    title: { absolute: `When do ${what} arrive in ${where}? Arrival dates by month` },
    description: `Arrival dates for ${what} in ${where}, month by month, from sound recorders and open biodiversity records.`,
    alternates: { canonical: `/arrivals/${region}` }, robots: { index: false, follow: true },
  };
}

export default async function Page({ params }: { params: Promise<{ region: string; group: string }> }) {
  const { region, group } = await params;
  const st = (GROUPS as readonly string[]).includes(group) ? null : countryState(region, group);
  if (st) return <CountryStateArrivals s={st} countryHref={`/arrivals/${region}`} />;
  return <RegionArrivals params={params} />;
}
