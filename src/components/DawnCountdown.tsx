"use client";
import { useEffect, useState } from "react";

/** Countdown to 05:00 India time on the day (the campaign's home time zone). */
export default function DawnCountdown({ day }: { day: string }) {
  const target = Date.parse(`${day}T05:00:00+05:30`);
  const [now, setNow] = useState(0);
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const t = setInterval(tick, 1000); return () => clearInterval(t); }, []);
  if (!now) return <div className="mt-6 h-24" />;
  const s = Math.max(0, Math.floor((target - now) / 1000));
  const parts: [number, string][] = [[Math.floor(s / 86400), "days"], [Math.floor((s % 86400) / 3600), "hours"], [Math.floor((s % 3600) / 60), "minutes"], [s % 60, "seconds"]];
  return (
    <div className="mt-6 grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-label="Time until the dawn chorus starts">
      {parts.map(([n, l]) => (
        <div key={l} className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-3 text-center">
          <p className="text-2xl font-semibold tabular-nums text-slate-100 sm:text-4xl">{n}</p>
          <p className="text-xs text-slate-400">{l}</p>
        </div>
      ))}
    </div>
  );
}
