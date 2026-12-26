import type { Metadata } from "next";
import Link from "next/link";
import CampusRegister from "@/components/CampusRegister";
import { PriceNote, PriceRange } from "@/components/Price";
import { BUILD_COST_INR } from "@/lib/prices";
import { LEVELS } from "@/lib/campus";
import { liveCampuses } from "@/lib/campusData";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Campus Chorus: your campus is singing, let the world hear it",
  alternates: { canonical: "/campus" },
  description: "Campus Chorus helps schools and colleges in India put a small listening station on their grounds. It identifies the birds around you, and your campus gets its own public page with every species heard, levels, badges and a weekly card to share.",
  openGraph: { title: "Campus Chorus · Your campus is singing. Let the world hear it.", description: "A listening station for your school or college, and a public page of every species it hears." },
};

const HARDWARE = "https://github.com/arunrajiah/wildnetwork-base/blob/main/docs/HARDWARE.md";
const IMAGE = "https://github.com/arunrajiah/wildnetwork-base/releases";
const SPONSOR = "https://opencollective.com/wildlife-network";

const A = ({ href, children }: { href: string; children: React.ReactNode }) =>
  href.startsWith("/") ? <Link href={href} className="text-cyan-400 hover:underline">{children}</Link> : <a href={href} className="text-cyan-400 hover:underline">{children}</a>;
const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className="mt-12 mb-3 text-2xl font-semibold text-slate-100 scroll-mt-6">{children}</h2>;

const BUILDS = [
  { name: "Indoor", where: "A window sill or a verandah facing the garden", power: "Wall socket", net: "Campus Wi-Fi", cost: BUILD_COST_INR.indoor },
  { name: "Outdoor", where: "A garden, a tree line, a playground edge", power: "Wall socket through an outdoor cable", net: "Campus Wi-Fi or a 4G SIM", cost: BUILD_COST_INR.outdoor, extra4g: BUILD_COST_INR.modem4g },
  { name: "Solar", where: "A far corner of the grounds with no socket", power: "Solar panel and battery", net: "4G SIM, or a phone collects the data", cost: BUILD_COST_INR.solar },
];

const FAQ: [string, string][] = [
  ["Does it record our students or teachers?", "No. Human speech is filtered on the station itself: voices are never stored, uploaded or published. Only the names of the species the station recognises, with the time, leave the station."],
  ["Do we need someone who can code?", "No. You write a ready-made image to a memory card, plug in a microphone and power, and finish the setup from a phone. A science or computer teacher with a free afternoon is enough."],
  ["What does it cost to run?", "Nothing beyond electricity (a few watts, about the same as a phone charger) and, if you use one, a 4G data plan. The software, the website and the campus page are free."],
  ["Which species can it hear?", "Birds above all, and some frogs and insects. Bats call too high for an ordinary microphone. The station uses BirdNET, which knows thousands of species, and only counts a species once it is confident about it."],
  ["Who can see our page?", "Anyone. It shows your institution's name, your city and every species heard. It never shows people, contact details or the station's exact position (it is rounded to about 1 km)."],
  ["What if our station stops working?", "Your page keeps every species heard so far. You can check the station's health from the BirdEcho app or My stations, and we help you fix it."],
  ["We cannot afford the parts. Can we still join?", "Yes. Tick \"We need help to pay for the parts\" when you register. We look for sponsors, and anyone can sponsor a station through Open Collective."],
];

export default async function CampusLanding() {
  const live = await liveCampuses().catch(() => []);
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <p className="text-sm uppercase tracking-widest text-cyan-400">Campus Chorus</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-100 sm:text-5xl">Your campus is singing. Let the world hear it.</h1>
        <p className="mt-4 text-lg text-slate-300">
          Put a small listening station on your school or college grounds. It names the birds (and some frogs and insects) it hears, day and night, and your campus gets its
          own public page with every species you live with.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#register" className="rounded-lg bg-cyan-500 px-5 py-2.5 font-medium text-slate-950 hover:bg-cyan-400">Register your campus</a>
          <Link href="/campus/sample" className="rounded-lg border border-white/15 px-5 py-2.5 text-slate-100 hover:bg-white/5">See a sample campus page</Link>
        </div>

        {live.length > 0 && (
          <>
            <H2 id="listening">Campuses listening now</H2>
            <ul className="space-y-2">
              {live.map((c) => (
                <li key={c.slug} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-white/10 bg-white/5 p-3">
                  <span className="min-w-0">
                    <Link href={`/campus/${c.slug}`} className="font-medium text-cyan-400 hover:underline [overflow-wrap:anywhere]">{c.name}</Link>
                    <span className="text-sm text-slate-400"> · {[c.city, c.state].filter(Boolean).join(", ")}</span>
                  </span>
                  <span className="text-sm text-slate-300">{c.species} species{c.level.level ? ` · ${c.level.level.name}` : ""}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <H2 id="gets">What your campus gets</H2>
        <ul className="list-disc space-y-2 pl-5">
          <li><b className="text-slate-100">Its own page</b> on Wildlife Network, with a photo card for every species heard, when it was first heard and how often.</li>
          <li><b className="text-slate-100">Levels and badges</b> as the list grows, shown on the page and on the station.</li>
          <li><b className="text-slate-100">A weekly card</b> to share on WhatsApp, Instagram or the notice board: how many bird species the campus heard this week, and the top three.</li>
          <li><b className="text-slate-100">Real science.</b> Your detections join an open map of wildlife movement used by researchers, and students can explore them in the <A href="/studio">Studio</A> app.</li>
          <li><b className="text-slate-100">A project for every class:</b> biology, geography, computer science, art and language all find something in it.</li>
        </ul>

        <H2 id="levels">Three levels</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          {LEVELS.map((l, i) => (
            <div key={l.key} className="rounded-xl border border-cyan-400/30 bg-cyan-400/5 p-4">
              <p className="text-xs uppercase tracking-widest text-cyan-300">Level {i + 1}</p>
              <p className="mt-1 text-xl font-semibold text-slate-100">{l.name}</p>
              <p className="mt-1 text-sm text-slate-400">{l.min} species heard</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-400">Species are counted from the day the station starts. A species counts once the station is confident about it at least once, so one doubtful sound never adds a species.</p>

        <H2 id="station">What a station is</H2>
        <p>
          A Wildlife Network Base: a Raspberry Pi computer, a USB microphone and a memory card, in a small box. It listens all the time and runs BirdNET, a
          sound identification model from the Cornell Lab of Ornithology and Chemnitz University of Technology, on the station itself. When it recognises a species it sends the name and the time to Wildlife Network. Nothing else.
        </p>
        <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">
          <b>Privacy:</b> human speech is filtered on the device. Voices are never stored, uploaded or published. The station&apos;s position is rounded to about 1 km on every public page.
        </p>

        <H2 id="build">Pick your build</H2>
        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-white/5 text-slate-100"><tr><th className="p-3">Build</th><th className="p-3">Where</th><th className="p-3">Power</th><th className="p-3">Internet</th><th className="p-3">Parts cost</th></tr></thead>
            <tbody>
              {BUILDS.map((b) => (
                <tr key={b.name} className="border-t border-white/10 align-top"><td className="p-3 font-medium text-slate-100">{b.name}</td><td className="p-3">{b.where}</td><td className="p-3">{b.power}</td><td className="p-3">{b.net}</td><td className="p-3">about <PriceRange lo={b.cost[0]} hi={b.cost[1]} />{"extra4g" in b && b.extra4g && <>, plus <PriceRange lo={b.extra4g[0]} hi={b.extra4g[1]} /> for 4G</>}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-400"><PriceNote> The <A href={HARDWARE}>build guide</A> lists every part with its own price range.</PriceNote></p>

        <H2 id="parts">Parts</H2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Raspberry Pi 4 (2 GB or more) or Raspberry Pi 5, with its official power supply</li>
          <li>A 32 GB or larger microSD card from a known brand</li>
          <li>A USB microphone</li>
          <li>A case with a fan or a heatsink</li>
          <li>Outdoor builds: a weatherproof box, cable glands, a breather vent and a rain shield for the microphone</li>
          <li>Solar builds: a 50 W panel, a 12 V LiFePO4 battery, a charge controller and a 5 V converter</li>
        </ul>

        <H2 id="steps">Six steps to your first species</H2>
        <ol className="list-decimal space-y-2 pl-5">
          <li><b className="text-slate-100">Register</b> your campus below. We write back within a few days.</li>
          <li><b className="text-slate-100">Get the parts</b> from the <A href={HARDWARE}>build guide</A>, or ask us about a sponsored kit.</li>
          <li><b className="text-slate-100">Write the card:</b> download the <A href={IMAGE}>Wildlife Network Base image</A> and write it to the memory card with Raspberry Pi Imager.</li>
          <li><b className="text-slate-100">Test it on a table:</b> plug in the microphone and power, and play a bird call from a phone. It should appear within a minute or two.</li>
          <li><b className="text-slate-100">Set it up</b> with the free BirdEcho app or any browser: a name for the station (not a person&apos;s name), its location and the Wi-Fi.</li>
          <li><b className="text-slate-100">Put it in place</b> where it can hear the grounds. We connect it to your campus page, and the first species appear the same day.</li>
        </ol>

        <H2 id="who">Who does what</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-white/10 bg-white/5 p-4"><p className="font-semibold text-slate-100">Your campus</p><p className="mt-1 text-sm">A teacher who leads it, students who build and look after the station, a place with power and Wi-Fi.</p></div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-4"><p className="font-semibold text-slate-100">Wildlife Network</p><p className="mt-1 text-sm">The software, the guide, help by email, your campus page, the weekly card and the open data.</p></div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-4"><p className="font-semibold text-slate-100">Sponsors</p><p className="mt-1 text-sm">Alumni, parents, local businesses and nature groups who pay for the parts of a station.</p></div>
        </div>

        <H2 id="funding">Funding the parts</H2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Your school or college budget for science, eco club or lab equipment.</li>
          <li>Your alumni association, parent-teacher association or a local business.</li>
          <li>A sponsored station: anyone can give through <A href={SPONSOR}>Open Collective</A>, and we match sponsors with campuses that ask for help.</li>
        </ul>
        <p className="mt-3"><a href={SPONSOR} className="inline-block rounded-lg border border-white/15 px-4 py-2 text-slate-100 hover:bg-white/5">Sponsor a station</a></p>

        <H2 id="faq">Questions</H2>
        <dl className="space-y-4">
          {FAQ.map(([q, a]) => (
            <div key={q}><dt className="font-semibold text-slate-100">{q}</dt><dd className="mt-1">{a}</dd></div>
          ))}
        </dl>

        <H2 id="register">Register your campus</H2>
        <p>Tell us about your school, college or institute. We reply by email within a few days with the next steps.</p>
        <CampusRegister />
      </div>
    </main>
  );
}
