import type { Metadata } from "next";
import Link from "next/link";
import HelpLink from "@/components/HelpLink";
import { TR } from "@/components/TR";
import PLACES from "@/data/places.json";
import { sql } from "@/lib/db";
import { REGION } from "@/lib/methods";
import { compass, radarNight, type RadarNight } from "@/lib/radar";
import { SITE, speciesSlug } from "@/lib/site";
import { trackIndex } from "@/lib/tracks";
import { commonNames } from "@/lib/commonName";
import { yearRound } from "@/lib/yearRound";

// The radar import runs once a day (Europe 05:00, US 06:00 UTC); an hourly refresh is plenty.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: "Bird migration tracker: radar, GPS-tracked journeys and arrivals" },
  description: "Follow bird migration: how many birds flew over Europe and the United States last night on weather radar, the journeys of GPS-tagged birds, and which species are arriving now. Open data, updated daily.",
  alternates: { canonical: "/migration" },
};

type Region = { key: "europe" | "us"; label: string; radars: RadarNight[] };

/** Nearest city on our places list within 150 km, for a readable radar name ("near Brussels"). */
function near(r: { lat: number; lon: number }): string | null {
  let best: { name: string; d: number } | null = null;
  for (const p of PLACES as { name: string; lat: number; lon: number }[]) {
    const dLat = (p.lat - r.lat) * 111, dLon = (p.lon - r.lon) * 111 * Math.cos((r.lat * Math.PI) / 180);
    const d = Math.hypot(dLat, dLon);
    if (d <= 150 && (!best || d < best.d)) best = { name: p.name, d };
  }
  return best?.name ?? null;
}

/** Traffic-weighted mean direction of movement over a region's radars, or null when there is too little to say. */
function mainHeading(rs: RadarNight[]): number | null {
  let x = 0, y = 0;
  for (const r of rs) if (r.dir != null) { x += r.vid * Math.sin((r.dir * Math.PI) / 180); y += r.vid * Math.cos((r.dir * Math.PI) / 180); }
  const total = rs.reduce((s, r) => s + r.vid, 0);
  if (total < 1 || Math.hypot(x, y) < 0.3 * total) return null; // birds went every which way
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

const FAQ: [string, string][] = [
  ["How is bird migration tracked?", "Four ways, all used here. Weather radars see birds flying at night as a cloud of echoes. Microphones at listening stations recognise calls, including the flight calls of birds passing overhead in the dark. Birdwatchers' sightings show when each species turns up. GPS tags follow single birds on their whole journey."],
  ["When do birds migrate?", "Mostly in spring, towards their breeding grounds, and in autumn, back to where they spend the winter. Many songbirds fly at night and rest and feed during the day, so the busiest migration is often invisible from the ground."],
  ["Can I watch bird migration live?", "Radar data reaches this page about two days after each night. Detections from listening stations appear on the live map within minutes, and the map can show radar, wind and the journeys of tagged birds."],
  ["Where does this data come from?", "Aloft (European weather radars), NOAA NEXRAD (US weather radars), the Movebank Data Repository (GPS tracks shared under CC0 or CC BY), GBIF (openly licensed sightings) and community listening stations."],
];

/** Birds whose arrival last year falls in the next few weeks, a year on, per region: earliest cell first, busiest species first. */
async function arrivingNow() {
  type Bird = { region: string; scientific_name: string; vernacular_name: string | null; week: string; n: number };
  const rows: Bird[] = await sql<Bird[]>`
    SELECT ${REGION} AS region, p.scientific_name, MAX(p.vernacular_name) AS vernacular_name, MIN(p.arrival_week)::text AS week, SUM(p.total_n)::int AS n
    FROM phenology p JOIN species_group g USING (scientific_name)
    WHERE g.grp = 'avian' AND g.is_species AND COALESCE(p.arrival_support, 1) >= 0.5
      AND p.arrival_week + 364 BETWEEN CURRENT_DATE - 7 AND CURRENT_DATE + 21
    GROUP BY 1, 2 ORDER BY n DESC`;
  const by = new Map<string, Bird[]>();
  for (const r of rows) by.set(r.region, [...(by.get(r.region) ?? []), r]);
  const out: { region: string; birds: Bird[] }[] = [];
  for (const [region, list] of by) {
    const resident = await yearRound(region, list.map((x) => x.scientific_name), "avian").catch(() => new Set<string>());
    const birds = list.filter((x) => !resident.has(x.scientific_name)).slice(0, 8);
    if (birds.length) out.push({ region, birds });
  }
  return out.sort((a, b) => b.birds.length - a.birds.length);
}

/** Pets and farm animals carry GPS tags too (cat and cattle studies), but their tracks are not journeys. */
const DOMESTIC = new Set(["Felis catus", "Canis familiaris", "Canis lupus familiaris", "Bos taurus", "Bos indicus", "Ovis aries",
  "Capra hircus", "Equus caballus", "Sus domesticus", "Gallus gallus domesticus", "Anser anser domesticus"]);

/** Species with GPS tracks, most animals first, with the site's usual English name (commonNames). */
async function trackedSpecies() {
  const idx = await trackIndex();
  const names = Object.keys(idx).filter((n) => !DOMESTIC.has(n));
  if (!names.length) return [];
  const v = await commonNames(names).catch(() => ({} as Record<string, string>));
  return names.map((n) => ({ name: n, common: v[n] ?? null, animals: idx[n].animals })).sort((a, b) => b.animals - a.animals);
}

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

export default async function MigrationPage() {
  const [data, arriving, tracked] = await Promise.all([radarNight().catch(() => null), arrivingNow().catch(() => []), trackedSpecies().catch(() => [])]);
  const ok = (data?.radars ?? []).filter((r) => !r.clutter);
  const regions: Region[] = [
    { key: "europe", label: "Europe", radars: ok.filter((r) => r.radar.length !== 4) },
    { key: "us", label: "United States", radars: ok.filter((r) => r.radar.length === 4) },
  ];
  const date = data?.night ? new Date(data.night + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: "Bird migration tracker", url: `${SITE}/migration`, ...(data?.night ? { dateModified: data.night } : {}), isPartOf: { "@id": `${SITE}/#website` } },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };

  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100"><TR k="Bird migration tracker" /></h1>
        <p className="mt-2"><HelpLink to="/help/site/map" /></p>
        <p className="mt-3">
          <TR k="Follow bird migration as it happens: last night's migration seen by weather radar, the journeys of birds carrying GPS tags, and the species arriving around now. Everything here comes from open data and is updated every day." />
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a href="#radar" className="text-cyan-400 hover:underline"><TR k="Bird migration last night" /></a>
          {tracked.length > 0 && <a href="#tracks" className="text-cyan-400 hover:underline"><TR k="Tracked journeys" /></a>}
          {arriving.length > 0 && <a href="#arriving" className="text-cyan-400 hover:underline"><TR k="Arriving around now" /></a>}
          <a href="#how" className="text-cyan-400 hover:underline"><TR k="How bird migration is tracked" /></a>
        </p>
        <h2 id="radar" className="mt-10 text-2xl font-semibold text-slate-100 scroll-mt-6"><TR k="Bird migration last night" /></h2>
        <p className="mt-3">
          <TR k="Most migrating birds fly at night, out of sight. Weather radars in Europe and the United States see them as a cloud of echoes, so we can tell how many birds were in the air and which way they flew. The data is about two days old." />
        </p>
        {date ? <p className="mt-3 text-lg text-slate-200"><TR k="Night of {date}" v={{ date }} /></p> : <p className="mt-3"><TR k="No radar data yet." /></p>}

        {regions.map((g) => {
          if (!g.radars.length) return null;
          const busy = [...g.radars].sort((a, b) => b.vid - a.vid).slice(0, 8);
          const unusual = g.radars.filter((r) => r.unusual).sort((a, b) => b.vid / Math.max(b.normal ?? 1, 1) - a.vid / Math.max(a.normal ?? 1, 1));
          const busier = g.radars.filter((r) => r.normal != null && r.normal >= 1 && r.vid >= 1.5 * r.normal).length;
          const heading = mainHeading(g.radars);
          const med = median(g.radars.map((r) => r.vid));
          return (
            <section key={g.key} className="mt-8">
              <h3 className="text-xl font-semibold text-slate-100">{g.key === "europe" ? <TR k="Europe" /> : <TR k="United States" />}</h3>
              <p className="mt-2">
                <TR k="{n} radars reported. A typical radar saw about {m} birds in every square kilometre of sky, and {b} were busier than usual for them." v={{ n: g.radars.length, m: med >= 10 ? Math.round(med) : med.toFixed(1), b: busier }} />{" "}
                {heading != null && <TR k="Most birds were heading {way}." v={{ way: compass(heading) }} />}
              </p>
              {unusual.length > 0 && (
                <p className="mt-2 rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
                  <TR k="Unusually busy (at least 3 times a usual night):" />{" "}
                  {unusual.slice(0, 12).map(label).join("; ")}.
                </p>
              )}
              <table className="mt-3 w-full text-sm">
                <thead><tr className="text-left text-slate-400 border-b border-white/10">
                  <th className="py-1.5 font-medium"><TR k="Busiest radars" /></th>
                  <th className="font-medium text-right"><TR k="Birds per km²" /></th>
                  <th className="font-medium text-right"><TR k="Usual night" /></th>
                  <th className="font-medium text-right"><TR k="Heading" /></th>
                </tr></thead>
                <tbody>{busy.map((r) => (
                  <tr key={r.radar} className="border-b border-white/5">
                    <td className="py-1.5">{label(r)}</td>
                    <td className="text-right tabular-nums">{r.vid >= 10 ? Math.round(r.vid) : r.vid.toFixed(1)}</td>
                    <td className="text-right tabular-nums text-slate-400">{r.normal != null ? (r.normal >= 10 ? Math.round(r.normal) : r.normal.toFixed(1)) : ""}</td>
                    <td className="text-right">{r.dir != null ? compass(r.dir) : ""}</td>
                  </tr>))}</tbody>
              </table>
            </section>
          );
        })}

        <p className="mt-8">
          <Link href="/?layer=radar" className="inline-block rounded-md bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400"><TR k="See every radar on the map" /></Link>
        </p>
        {tracked.length > 0 && (
          <section className="mt-12">
            <h2 id="tracks" className="text-2xl font-semibold text-slate-100 scroll-mt-6"><TR k="Tracked journeys" /></h2>
            <p className="mt-2"><TR k="GPS tracks of tagged birds and other animals, from studies shared openly in the Movebank Data Repository. Pick a species to see its journeys on the map." /></p>
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
              {tracked.slice(0, 24).map((t) => <TrackLink key={t.name} t={t} />)}
            </ul>
            {tracked.length > 24 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-cyan-400 hover:underline text-sm"><TR k="Show all {n} species" v={{ n: tracked.length }} /></summary>
                <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">{tracked.slice(24).map((t) => <TrackLink key={t.name} t={t} />)}</ul>
              </details>
            )}
          </section>
        )}

        {arriving.length > 0 && (
          <section className="mt-12">
            <h2 id="arriving" className="text-2xl font-semibold text-slate-100 scroll-mt-6"><TR k="Arriving around now" /></h2>
            <p className="mt-2"><TR k="Birds that arrived in the coming weeks last year, region by region. [All arrival dates](/arrivals)." /></p>
            {arriving.map((g) => (
              <div key={g.region} className="mt-3">
                <h3 className="font-semibold text-slate-100">{g.region}</h3>
                <p className="mt-1 text-sm">{g.birds.map((b, i) => (
                  <span key={b.scientific_name}>{i > 0 && ", "}<Link href={`/species/${speciesSlug(b.scientific_name)}`} prefetch={false} className="text-cyan-400 hover:underline">{b.vernacular_name || b.scientific_name}</Link></span>
                ))}</p>
              </div>
            ))}
          </section>
        )}

        <section className="mt-12">
          <h2 id="how" className="text-2xl font-semibold text-slate-100 scroll-mt-6"><TR k="How bird migration is tracked" /></h2>
          <p className="mt-2"><TR k="**Weather radar** sees birds migrating at night as a cloud of echoes, so it shows how many were in the air and which way they flew. **Sound**: listening stations recognise calls and songs, including the flight calls of birds passing overhead in the dark. **Sightings**: birdwatchers' records show when each species turns up. **GPS tags** follow single birds on their whole journey. Wildlife Network puts all four on one [live map](/)." /></p>
          <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k="Questions" /></h2>
          <dl className="mt-2">{FAQ.map(([q, a]) => (
            <div key={q} className="mt-3"><dt className="font-medium text-slate-100"><TR k={q} /></dt><dd className="mt-1"><TR k={a} /></dd></div>
          ))}</dl>
        </section>

        <p className="mt-8 text-sm text-slate-400">
          <TR k="Sources: Aloft (European weather radars, CC BY 4.0) and NOAA NEXRAD (US weather radars, processed with vol2bird). Radars with interference, and nights when the echoes did not move, are left out. [How this is measured](/methods#radar)." />
        </p>
      </div>
    </main>
  );
}

function TrackLink({ t }: { t: { name: string; common: string | null; animals: number } }) {
  return (
    <li>
      <Link href={`/?species=${encodeURIComponent(t.name)}`} prefetch={false} className="text-cyan-400 hover:underline">{t.common || <i>{t.name}</i>}</Link>{" "}
      <span className="text-slate-500"><TR k="{n} animals" v={{ n: t.animals }} /></span>
    </li>
  );
}

function label(r: RadarNight): string {
  const city = near(r);
  const code = r.radar.toUpperCase();
  return city ? `${code}, near ${city}` : `${code} (${Math.abs(r.lat).toFixed(1)}°${r.lat >= 0 ? "N" : "S"}, ${Math.abs(r.lon).toFixed(1)}°${r.lon >= 0 ? "E" : "W"})`;
}
