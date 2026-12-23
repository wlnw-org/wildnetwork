import { parseMinConf } from "@/lib/campus";
import { campusSummary } from "@/lib/campusData";
import { liveTarget } from "@/lib/campusLive";
import { embedHtml, htmlHeaders, langOf, overlayHtml } from "@/lib/overlayHtml";

/** GET handlers shared by /campus/<slug>/{overlay,embed} and /stations/<slug>/{overlay,embed}. */
export function overlayRoute(kind: "campus" | "station") {
  return async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const p = new URL(req.url).searchParams;
    const t = await liveTarget(kind, (await params).slug).catch(() => null);
    if (!t) return new Response("Not found", { status: 404 });
    return new Response(overlayHtml({ kind, slug: t.slug, name: t.name, lang: langOf(p.get("lang")), sound: p.get("sound") === "1", minConf: parseMinConf(p.get("minconf")) }), { headers: htmlHeaders });
  };
}

export function embedRoute(kind: "campus" | "station") {
  return async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const p = new URL(req.url).searchParams;
    const t = await liveTarget(kind, (await params).slug).catch(() => null);
    if (!t) return new Response("Not found", { status: 404 });
    const s = await campusSummary(t.stations.map((x) => x.id)).catch(() => null);
    return new Response(embedHtml({ kind, slug: t.slug, name: t.name, href: t.href, lang: langOf(p.get("lang")), species: s?.total ?? 0 }), { headers: htmlHeaders });
  };
}
