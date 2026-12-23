"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { isLiveNow, type Clip, type LiveRow } from "@/lib/campus";
import { useAgo, useSensitiveLabel } from "@/components/StationFeed";

/**
 * One shared <audio> element per page, so only one clip plays at a time (preload none, never autoplay).
 * Clips come from /api/v1/campus/clip: a clip the station shared as wildlife, or a credited xeno-canto reference.
 */
type Target = { kind: "campus" | "station"; slug: string };
interface Player { playing: string | null; failed: string | null; fail: (key: string | null) => void; play: (key: string, src: string) => void; stop: () => void }
const Ctx = createContext<Player | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const current = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A recording that cannot be loaded or stops with an error: say so briefly, then the button resets.
  const fail = (key: string | null) => {
    setPlaying(null);
    if (!key) return;
    setFailed(key);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setFailed(null), 3000);
  };
  const player: Player = {
    playing,
    failed,
    fail,
    play: (key, src) => {
      const a = ref.current;
      if (!a) return;
      current.current = key;
      setFailed(null);
      if (a.src !== src) a.src = src;
      a.currentTime = 0;
      a.play().then(() => { if (current.current === key) setPlaying(key); }).catch((e: Error) => { if (e?.name !== "AbortError") fail(key); });
    },
    stop: () => { current.current = null; ref.current?.pause(); setPlaying(null); },
  };
  return (
    <Ctx.Provider value={player}>
      {children}
      <audio ref={ref} preload="none" onEnded={() => setPlaying(null)} onPause={() => setPlaying(null)}
        onError={() => { if (ref.current?.getAttribute("src")) fail(current.current); }} className="hidden" />
    </Ctx.Provider>
  );
}

const cache = new Map<string, Promise<Clip | null>>();
function loadClip(t: Target, sci: string): Promise<Clip | null> {
  const k = `${t.kind}|${t.slug}|${sci}`;
  if (!cache.has(k)) cache.set(k, fetch(`/api/v1/campus/clip?${t.kind}=${encodeURIComponent(t.slug)}&species=${encodeURIComponent(sci)}`)
    .then((r) => { if (r.ok) return r.json(); if (r.status === 404) return { clip: null }; throw new Error(String(r.status)); })
    .then((j: { clip: Clip | null }) => j.clip).catch((e) => { cache.delete(k); throw e; }));
  return cache.get(k)!;
}

/** Credit line under a player, as xeno-canto asks: recordist, licence and a link to the recording. */
export function ClipCredit({ clip }: { clip: Clip }) {
  if (clip.kind === "campus") return <span>Recorded on our campus</span>;
  return (
    <span>
      Reference recording by <a href={clip.page} className="underline hover:text-cyan-300" rel="noreferrer">{clip.recordist}</a> (xeno-canto,{" "}
      <a href={clip.licenseUrl} className="underline hover:text-cyan-300" rel="noreferrer">{clip.license}</a>)
    </span>
  );
}

export function PlayButton({ target, sci, label, compact = false }: { target: Target; sci: string; label: string; compact?: boolean }) {
  const player = useContext(Ctx);
  const [clip, setClip] = useState<Clip | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const key = `${target.slug}|${sci}`;
  const on = player?.playing === key;
  async function click() {
    if (!player) return;
    if (on) return player.stop();
    setBusy(true);
    let c: Clip | null;
    try { c = clip === undefined ? await loadClip(target, sci) : clip; }
    catch { setBusy(false); return player.fail(key); } // network trouble: not cached, a later click tries again
    setClip(c);
    setBusy(false);
    if (c) player.play(key, c.src);
  }
  const failedNow = player?.failed === key;
  return (
    <span className={compact ? "inline-flex max-w-full flex-wrap items-center justify-end gap-x-2" : "block"}>
      <button type="button" onClick={click} disabled={busy || clip === null} aria-label={on ? `Stop ${label}` : `Play ${label}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-400/20 disabled:opacity-50">
        <span aria-hidden="true">{on ? "■" : "▶"}</span>{busy ? "Loading" : failedNow ? "Recording not available" : on ? "Stop" : clip === null ? "No recording" : "Hear it"}
      </button>
      {clip && (!compact || on) && <span className={`block text-[10px] leading-snug text-slate-500 [overflow-wrap:anywhere] ${compact ? "basis-full" : "mt-1"}`}><ClipCredit clip={clip} /></span>}
    </span>
  );
}

/** "Live now": the newest 5 detections across the campus's stations, refreshed every minute (as StationFeed). */
export function LiveStrip({ target, initial, initialNewest }: { target: Target; initial: LiveRow[]; initialNewest: string | null }) {
  const [rows, setRows] = useState(initial);
  const [newest, setNewest] = useState(initialNewest);
  const ago = useAgo();
  const sensitive = useSensitiveLabel();
  const [now, setNow] = useState(0);
  useEffect(() => {
    let off = false;
    const tick = () => setNow(Date.now());
    const load = () => {
      tick();
      if (document.hidden) return;
      fetch(`/api/v1/campus/live?${target.kind}=${encodeURIComponent(target.slug)}`).then((r) => (r.ok ? r.json() : null))
        .then((j: { rows?: LiveRow[]; newest?: string | null } | null) => { if (!off && j?.rows) { setRows(j.rows); setNewest(j.newest ?? null); } }).catch(() => {});
    };
    tick();
    const t = setInterval(load, 60_000);
    return () => { off = true; clearInterval(t); };
  }, [target.kind, target.slug]);
  const live = now > 0 && isLiveNow(newest, now);
  return (
    <section aria-labelledby="live-now" className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-now" className="text-lg font-semibold text-slate-100">Live now</h2>
        {live ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" /></span>
            Listening live
          </span>
        ) : newest && now > 0 ? <span className="text-xs text-slate-400">Last heard {ago(newest)}</span> : null}
      </div>
      {rows.length === 0 ? <p className="mt-2 text-sm text-slate-400">Nothing heard in the time we keep.</p> : (
        <ul className="mt-3 divide-y divide-white/5">
          {rows.map((r, i) => (
            <li key={`${r.t}-${r.station}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {r.sci
                  ? <Link href={`/species/${r.sci.toLowerCase().replace(/\s+/g, "-")}`} className="text-slate-100 hover:text-cyan-300 hover:underline">{r.common ?? <i>{r.sci}</i>}</Link>
                  : <span className="text-slate-300">{sensitive(r.grp)}</span>}
              </span>
              <span className="text-xs text-slate-400">{now > 0 ? ago(r.t) : ""}</span>
              {r.sci && <PlayButton target={target} sci={r.sci} label={r.common ?? r.sci} compact />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
