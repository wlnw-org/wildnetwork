import data from "@/data/videos.json";
import { SITE, SITE_NAME } from "@/lib/site";

/**
 * Video guides from the YouTube channel, one watch page each at /videos/<slug>. src/data/videos.json is built from the
 * narration scripts in ../wlnw-media (beats*.json) plus each video's YouTube length, date and chapters. Rebuild it after
 * publishing or re-recording a video, and keep the help guide's { video } block in step.
 */
export type Video = {
  id: string; slug: string; title: string; summary: string; group: string; help: string;
  seconds: number; uploaded: string; chapters: [number, string][]; transcript: { h: string; p: string }[];
};
export const VIDEOS = data as Video[];
export const VIDEO_GROUPS = ["Getting started", "Website", "Stations", "Studio"] as const;
export const CHANNEL = "https://www.youtube.com/@wlnw-org";
export const videoBySlug = (slug: string) => VIDEOS.find((v) => v.slug === slug);
export const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const isoDuration = (s: number) => `PT${Math.floor(s / 60)}M${s % 60}S`;

/** schema.org VideoObject, with the chapters as key moments (Clip) and the narration as transcript. */
export function videoJsonLd(v: Video) {
  const url = `${SITE}/videos/${v.slug}`;
  return {
    "@type": "VideoObject",
    "@id": `${url}#video`,
    name: v.title,
    description: v.summary,
    thumbnailUrl: [`https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`, thumb(v.id)],
    uploadDate: v.uploaded,
    duration: isoDuration(v.seconds),
    embedUrl: `https://www.youtube.com/embed/${v.id}`,
    url,
    inLanguage: "en",
    isFamilyFriendly: true,
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE, logo: { "@type": "ImageObject", url: `${SITE}/logo.svg` } },
    transcript: v.transcript.map((t) => t.p).join(" "),
    ...(v.chapters.length ? {
      hasPart: v.chapters.map(([start, name], i) => ({
        "@type": "Clip", name, startOffset: start, endOffset: v.chapters[i + 1]?.[0] ?? v.seconds,
        url: `https://www.youtube.com/watch?v=${v.id}&t=${start}s`,
      })),
    } : {}),
  };
}
