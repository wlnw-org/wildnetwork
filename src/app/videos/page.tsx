import type { Metadata } from "next";
import Link from "next/link";
import { TR } from "@/components/TR";
import { SITE } from "@/lib/site";
import { CHANNEL, VIDEOS, VIDEO_GROUPS, clock, thumb } from "@/lib/videos";

export const metadata: Metadata = {
  title: "Video guides: bird sound ID, camera traps, listening stations and the live map",
  description: "Short, free video guides: identify the birds in your recordings, find animals in camera trap photos and videos, build a Raspberry Pi bird station, and follow migration on the live map.",
  alternates: { canonical: "/videos" },
};

const GROUP_TITLE: Record<string, string> = { "Getting started": "Getting started", Website: "The website and live map", Stations: "Listening stations", Studio: "Studio: recordings and camera traps" };

export default function Videos() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": `${SITE}/videos`, url: `${SITE}/videos`, name: "Wildlife Network video guides", isPartOf: { "@id": `${SITE}/#website` } },
      { "@type": "ItemList", itemListElement: VIDEOS.map((v, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/videos/${v.slug}` })) },
    ],
  };
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-4xl px-5 py-10 text-[15px] leading-relaxed">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-100"><TR k="Video guides" /></h1>
        <p className="mt-3"><TR k="Short guides, one to three minutes each, for the live map, listening stations and Studio. Each page has the full transcript and a link to the step-by-step guide. All videos are also on [our YouTube channel]({channel})." v={{ channel: CHANNEL }} /></p>
        {VIDEO_GROUPS.map((g) => (
          <section key={g}>
            <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k={GROUP_TITLE[g]} /></h2>
            <ul className="mt-4 grid gap-6 sm:grid-cols-2">
              {VIDEOS.filter((v) => v.group === g).map((v) => (
                <li key={v.slug}>
                  <Link href={`/videos/${v.slug}`} className="group block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(v.id)} alt="" loading="lazy" className="aspect-video w-full rounded-lg object-cover opacity-90 group-hover:opacity-100" />
                    <span className="mt-2 block font-medium text-cyan-400 group-hover:underline">{v.title}</span>
                  </Link>
                  <p className="mt-1 text-sm text-slate-400">{clock(v.seconds)} · {v.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
