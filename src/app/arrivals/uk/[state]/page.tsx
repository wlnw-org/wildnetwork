import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CountryStateArrivals, { stateMetadata } from "@/components/CountryStateArrivals";
import { countryState } from "@/lib/countryStates";

// /arrivals/uk/<nation> (England, Scotland, Wales, Northern Ireland). The UK page itself is hand made (../page.tsx), so its
// nations get their own route; other countries' states go through /arrivals/[region]/[group]. ISR, refreshed daily.
export const revalidate = 86400;
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const s = countryState("uk", (await params).state);
  return s ? stateMetadata(s) : {};
}
export default async function Page({ params }: { params: Promise<{ state: string }> }) {
  const s = countryState("uk", (await params).state);
  if (!s) notFound();
  return <CountryStateArrivals s={s} countryHref="/arrivals/uk" />;
}
