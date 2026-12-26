"use client";
import { useState } from "react";
import { TR, useBodyT } from "@/components/TR";

/** A video guide from the Wildlife Network YouTube channel. Nothing loads from YouTube until the visitor presses play:
 * before that only the cover image is shown, then the player comes from youtube-nocookie.com. */
export function VideoGuide({ id, caption }: { id: string; caption: string }) {
  const [on, setOn] = useState(false);
  const t = useBodyT();
  return (
    <figure className="overflow-hidden rounded-lg border border-cyan-400/30 bg-cyan-400/5">
      <div className="relative aspect-video w-full bg-black">
        {on ? (
          <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={t("Video guide")} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 h-full w-full" aria-label={t("Play the video guide")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 group-hover:opacity-100" />
            <span className="absolute left-1/2 top-1/2 flex h-14 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-red-600 text-2xl text-white shadow-lg group-hover:bg-red-500">&#9654;</span>
          </button>
        )}
      </div>
      <figcaption className="p-3 text-sm"><TR k={caption} /></figcaption>
    </figure>
  );
}
