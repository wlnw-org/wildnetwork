import type { Metadata } from "next";
import Link from "next/link";
import { TR } from "@/components/TR";
import { LocalName } from "@/components/T";
import { BirdTable } from "@/components/CityBirds";
import { sql } from "@/lib/db";
import { getNames } from "@/lib/names";
import { SITE, speciesSlug } from "@/lib/site";
import { AREA_WORD, MIN_MIGRANTS, STATES_GENERATED, STATES_YEARS, listedStates, type CountryState, type Migrant, type Status } from "@/lib/countryStates";
import SEASONS from "@/data/country-seasons.json";

// /arrivals/<country>/<state> for the countries in src/data/country-states.json (scripts/country-states.mts): Kenya's counties,
// US states, UK nations. English only; the page text translates in the browser like other visitor pages. India has its own
// (IndiaStateArrivals.tsx, with Hindi and Tamil pages).

const [FROM, TO] = STATES_YEARS;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map((m) => m.slice(0, 3));
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString("en-GB"));
/** English names of every country's migrants (country-seasons.json migrants: [sci, en, ...]). */
const EN = new Map(Object.values(SEASONS.countries as unknown as Record<string, { migrants: [string, string | null][] }>).flatMap((c) => c.migrants.map((m) => [m[0], m[1]] as const)));
const nameOf = (sci: string) => EN.get(sci) ?? sci;
const byStatus = (s: CountryState, st: Status) => s.migrants.filter((m) => m[1] === st);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const mode = (xs: (number | null)[]) => {
  const n = new Map<number, number>();
  for (const x of xs) if (x) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};
const href = (s: CountryState) => `/arrivals/${s.country}/${s.slug}`;
const WORD: Record<Status, string> = { summer: "summer visitors", winter: "winter visitors", passage: "passage migrants" };
/** The biggest group first: summer visitors in the UK and most of the US, winter visitors in Kenya. */
const order = (s: CountryState) => (["summer", "winter", "passage"] as Status[]).map((st) => ({ st, items: byStatus(s, st) })).filter((x) => x.items.length).sort((a, b) => b.items.length - a.items.length);

function faq(s: CountryState): [string, string][] {
  const out: [string, string][] = [];
  for (const { st, items } of order(s).filter((x) => x.st !== "passage")) {
    const arr = mode(items.map((m) => m[3])), lv = mode(items.map((m) => m[4]));
    out.push([`Which birds come to ${s.name} in ${st}?`, `About ${items.length} species, going by ten years of records. Among the most recorded are ${list(items.slice(0, 6).map((m) => nameOf(m[0])))}.`]);
    if (arr) out.push([`When do ${WORD[st]} arrive in ${s.name}?`, `Most arrive in ${MONTHS[arr - 1]}${lv ? ` and leave again by ${MONTHS[lv - 1]}` : ""}.`]);
  }
  out.push(["How is this worked out?", `From ${fmt(s.records)} bird records in ${s.name} from ${FROM} to ${TO}, shared openly through GBIF, most of them from eBird. Each species is compared with all birds recorded there in the same month, so it does not look common just because more people go birding then. A bird is listed only when its months in ${s.name} show the same pattern as across ${s.countryName}.`]);
  return out;
}

export function stateMetadata(s: CountryState): Metadata {
  const groups = order(s);
  const lead = groups[0];
  const full = lead ? `${lead.items.length} ${WORD[lead.st]} come to ${s.name}, among them ${list(lead.items.slice(0, 3).map((m) => nameOf(m[0])))}. See the months each is here and what is arriving now.` : `Birds of ${s.name} month by month.`;
  const description = full.length <= 160 ? full : `${lead.items.length} ${WORD[lead.st]} come to ${s.name}. See the months each is here and what is arriving now, from ${fmt(s.records)} records.`;
  const title = `Migratory birds in ${s.name}: when they arrive and leave`;
  return {
    title: { absolute: title }, description,
    alternates: { canonical: href(s) },
    openGraph: { title, description, url: href(s), type: "article" },
    robots: s.migrants.length >= MIN_MIGRANTS ? undefined : { index: false },
  };
}

function Months({ p }: { p: number[] }) {
  return (
    <span className="inline-flex gap-px align-middle" aria-hidden>
      {p.map((v, i) => <span key={i} title={SHORT[i]} className="h-3 w-2 rounded-[1px]" style={{ background: `rgba(34, 211, 238, ${Math.max(0.08, v)})` }} />)}
    </span>
  );
}

function List({ items, thumbs, pages, names }: { items: Migrant[]; thumbs: Map<string, string>; pages: Set<string>; names: Record<string, Record<string, string>> }) {
  return (
    <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
      {items.map(([sci, , , arrive, leave, p]) => {
        const en = nameOf(sci), label = <LocalName en={en} names={names[sci]} />;
        return (
          <li key={sci} className="flex items-center gap-3 text-sm">
            {thumbs.get(sci)
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={thumbs.get(sci)} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 shrink-0 rounded object-cover" />
              : <span className="h-10 w-10 shrink-0 rounded bg-white/5" />}
            <span className="min-w-0">
              {pages.has(sci)
                ? <Link href={`/species/${speciesSlug(sci)}`} prefetch={false} className="text-cyan-400 hover:underline">{label}</Link>
                : <span className="text-slate-100">{label}</span>}
              {en !== sci && <span className="text-slate-400 italic"> {sci}</span>}
              <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-400"><Months p={p} />
                {arrive && leave ? <TR k="{arrive} to {leave}" v={{ arrive: SHORT[arrive - 1], leave: SHORT[leave - 1] }} />
                  : arrive ? <TR k="arrives in {month}" v={{ month: SHORT[arrive - 1] }} />
                  : leave ? <TR k="leaves in {month}" v={{ month: SHORT[leave - 1] }} /> : null}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const SECTION: Record<Status, [string, string]> = {
  summer: ["Summer visitors", "Here for the warm months, most of them to breed. Most recorded first."],
  winter: ["Winter visitors", "Here for the cold months and gone again by spring. Most recorded first."],
  passage: ["Passing through", "Seen mostly for a few weeks in spring or autumn, on the way somewhere else."],
};

export default async function CountryStateArrivals({ s, countryHref }: { s: CountryState; countryHref: string }) {
  const m = new Date().getUTCMonth() + 1, next = (m % 12) + 1;
  const now = s.migrants.filter((x) => x[3] === m || x[3] === next).slice(0, 12);
  const leaving = s.migrants.filter((x) => x[4] === m || x[4] === next).slice(0, 8);
  const all = [...new Set([...s.migrants.map((x) => x[0]), ...s.top.map((x) => x[0])])];
  const thumbRows = await sql<{ scientific_name: string; thumb_url: string | null }[]>`
    SELECT scientific_name, thumb_url FROM species_media WHERE scientific_name IN ${sql(all)} AND thumb_url IS NOT NULL`.catch(() => []);
  const thumbs = new Map(thumbRows.map((r) => [r.scientific_name, r.thumb_url as string]));
  const pages = new Set((await sql<{ scientific_name: string }[]>`
    SELECT scientific_name FROM species_group WHERE scientific_name IN ${sql(all)} AND is_species`.catch(() => [])).map((r) => r.scientific_name));
  const names = await getNames(all).catch(() => ({}));
  const many = (AREA_WORD[s.country] ?? ["area", "areas"])[1];
  const others = listedStates(s.country).filter((x) => x.slug !== s.slug);
  const groups = order(s);
  const FAQ = faq(s), title = `Migratory birds in ${s.name}: when they arrive and leave`;
  const url = `${SITE}${href(s)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": url, url, name: title, inLanguage: "en", isPartOf: { "@id": `${SITE}/#website` },
        about: { "@type": "AdministrativeArea", name: s.name, containedInPlace: { "@type": "Country", name: s.countryName } }, dateModified: STATES_GENERATED },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wildlife Network", item: SITE },
        { "@type": "ListItem", position: 2, name: "Arrivals", item: `${SITE}/arrivals` },
        { "@type": "ListItem", position: 3, name: s.countryName, item: `${SITE}${countryHref}` },
        { "@type": "ListItem", position: 4, name: s.name, item: url },
      ] },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  const counts = groups.map((g) => `${g.items.length} ${WORD[g.st]}`);
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <nav className="text-sm text-slate-400">
          <Link href="/arrivals" className="text-cyan-400 hover:underline"><TR k="Arrivals" /></Link> / <Link href={countryHref} className="text-cyan-400 hover:underline">{s.countryName}</Link> / {s.name}
        </nav>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100">{title}</h1>
        <p className="mt-3">
          <TR k="{counts} come to {place}. Below are the months each one is here, worked out from {records} bird records in {place} from {from} to {to}." v={{ counts: list(counts), place: s.name, records: fmt(s.records), from: FROM, to: TO }} />
        </p>
        <p className="mt-2 text-sm text-slate-400"><TR k="Each row shows January to December. Darker means the bird is recorded more in that month." /></p>

        {now.length > 0 && (
          <section>
            <h2 className="mt-8 text-xl font-semibold text-slate-100"><TR k="Arriving around now" /></h2>
            <p className="mt-1 text-sm text-slate-400"><TR k="Birds that usually arrive in {m1} or {m2}." v={{ m1: MONTHS[m - 1], m2: MONTHS[next - 1] }} /></p>
            <List items={now} thumbs={thumbs} pages={pages} names={names} />
          </section>
        )}
        {leaving.length > 0 && (
          <section>
            <h2 className="mt-8 text-xl font-semibold text-slate-100"><TR k="Leaving around now" /></h2>
            <p className="mt-1 text-sm text-slate-400"><TR k="Birds that usually leave in {m1} or {m2}." v={{ m1: MONTHS[m - 1], m2: MONTHS[next - 1] }} /></p>
            <List items={leaving} thumbs={thumbs} pages={pages} names={names} />
          </section>
        )}

        {groups.map(({ st, items }) => (
          <section key={st}>
            <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k={SECTION[st][0]} /> <span className="text-sm font-normal text-slate-400">{items.length}</span></h2>
            <p className="mt-1 text-sm text-slate-400"><TR k={SECTION[st][1]} /></p>
            <List items={items} thumbs={thumbs} pages={pages} names={names} />
          </section>
        ))}

        <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k="Birds of {place} through the year" v={{ place: s.name }} /></h2>
        <p className="mt-1 text-sm text-slate-400"><TR k="The {n} birds recorded most in {place}, residents and visitors together. The strip shows the months each is recorded, darker where it makes up more of what people record that month." v={{ n: s.top.length, place: s.name }} /></p>
        <BirdTable species={s.top} names={names} linked={pages} short={SHORT} />

        <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k="Questions" /></h2>
        <dl className="mt-3 space-y-4">
          {FAQ.map(([q, a]) => <div key={q}><dt className="font-medium text-slate-100">{q}</dt><dd className="mt-1">{a}</dd></div>)}
        </dl>

        <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k={`Other ${many}`} /></h2>
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <Link href={countryHref} className="text-cyan-400 hover:underline"><TR k="All of {place}" v={{ place: s.countryName }} /></Link>
          {others.map((x) => <Link key={x.slug} href={href(x)} prefetch={false} className="text-cyan-400 hover:underline">{x.name}</Link>)}
        </p>

        <p className="mt-10 text-xs text-slate-400">
          <TR k="Data: {records} bird records {in} from {from} to {to}, under CC0 or CC BY 4.0, from [GBIF.org](https://www.gbif.org), most of them from the [eBird](https://ebird.org) Observation Dataset of the Cornell Lab of Ornithology. Thanks to every birder who shares their lists. Updated {date}. [How Wildlife Network works](/methods)." v={{ records: fmt(s.records), in: `in ${s.name}`, from: FROM, to: TO, date: STATES_GENERATED }} />
        </p>
      </div>
    </main>
  );
}

/** Links to a country's state pages, for the country page. */
export function StateLinks({ country, heading }: { country: string; heading: string }) {
  const st = listedStates(country);
  if (!st.length) return null;
  return (<>
    <h2 className="mt-10 text-xl font-semibold text-slate-100">{heading}</h2>
    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {st.map((x) => <Link key={x.slug} href={href(x)} prefetch={false} className="text-cyan-400 hover:underline">{x.name}</Link>)}
    </p>
  </>);
}
