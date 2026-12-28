import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TR } from "@/components/TR";
import { VideoGuide } from "@/components/VideoGuide";
import { SITE } from "@/lib/site";
import { CHANNEL, VIDEOS, clock, thumb, videoBySlug, videoJsonLd } from "@/lib/videos";

export const dynamicParams = false;
export function generateStaticParams() { return VIDEOS.map((v) => ({ slug: v.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = videoBySlug((await params).slug);
  if (!v) return {};
  return {
    title: `${v.title} (video)`,
    description: v.summary,
    alternates: { canonical: `/videos/${v.slug}` },
    openGraph: { type: "video.other", title: v.title, description: v.summary, images: [thumb(v.id)], videos: [{ url: `https://www.youtube.com/embed/${v.id}` }] },
  };
}

export default async function VideoPage({ params }: { params: Promise<{ slug: string }> }) {
  const v = videoBySlug((await params).slug);
  if (!v) notFound();
  const url = `${SITE}/videos/${v.slug}`;
  const more = [...VIDEOS.filter((o) => o.group === v.group && o.slug !== v.slug), ...VIDEOS.filter((o) => o.group !== v.group)].slice(0, 6);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": url, url, name: v.title, isPartOf: { "@id": `${SITE}/#website` }, mainEntity: { "@id": `${url}#video` } },
      videoJsonLd(v),
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Video guides", item: `${SITE}/videos` },
        { "@type": "ListItem", position: 2, name: v.title, item: url },
      ] },
    ],
  };
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <p className="text-sm"><Link href="/videos" className="text-cyan-400 hover:underline"><TR k="Video guides" /></Link></p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-100">{v.title}</h1>
        <p className="mt-3">{v.summary}</p>
        <div className="mt-6"><VideoGuide id={v.id} caption={`${clock(v.seconds)} · [Watch on YouTube](https://www.youtube.com/watch?v=${v.id}) · [Step-by-step guide](${v.help})`} /></div>

        {v.chapters.length > 0 && (
          <section>
            <h2 className="mt-8 text-xl font-semibold text-slate-100"><TR k="In this video" /></h2>
            <ol className="mt-3 space-y-1 text-sm">
              {v.chapters.map(([s, name]) => (
                <li key={s}><a href={`https://www.youtube.com/watch?v=${v.id}&t=${s}s`} className="font-mono text-cyan-400 hover:underline">{clock(s)}</a> <span>{name}</span></li>
              ))}
            </ol>
          </section>
        )}

        <section lang="en">
          <h2 className="mt-8 text-xl font-semibold text-slate-100"><TR k="Transcript" /></h2>
          {v.transcript.map((t, i) => (
            <div key={i}>
              {t.h && <h3 className="mt-5 font-semibold text-slate-100">{t.h}</h3>}
              <p className="mt-2">{t.p}</p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k="More video guides" /></h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {more.map((o) => (
              <li key={o.slug}>
                <Link href={`/videos/${o.slug}`} className="group flex gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(o.id)} alt="" width={120} height={68} loading="lazy" className="h-[68px] w-[120px] shrink-0 rounded object-cover" />
                  <span className="text-sm text-cyan-400 group-hover:underline">{o.title} <span className="text-slate-500">{clock(o.seconds)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm"><TR k="Every video is also on [our YouTube channel]({channel})." v={{ channel: CHANNEL }} /></p>
        </section>
      </div>
    </main>
  );
}
