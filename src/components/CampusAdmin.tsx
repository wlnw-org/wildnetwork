"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cleanSlug, CAMPUS_STATUSES, KINDS, REG_STATUSES } from "@/lib/campus";

export interface AdminRegistration {
  id: number; at: string; institution: string; kind: string; city: string; state: string; teacher: string; subject: string | null;
  email: string; phone: string | null; students: number | null; build: string | null; needsFunding: boolean; notes: string | null;
  status: string; campusSlug: string | null;
}
export interface AdminCampus {
  id: number; slug: string; name: string; kind: string; city: string | null; state: string | null; website: string | null;
  about: string | null; stations: string; status: string;
  mascot: { sci: string; name: string; note: string };
  /** The campus's own named species, the only possible mascots. */
  options: { sci: string; name: string | null }[];
}
export interface AdminDawn { day: string; title: string; published: boolean; hasResults: boolean }
type Draft = Omit<AdminCampus, "id" | "mascot" | "options"> & { id?: number; registrationId?: number };

const input = "mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-slate-100";
const empty: Draft = { slug: "", name: "", kind: "school", city: "", state: "", website: "", about: "", stations: "", status: "draft" };

async function post(body: Record<string, unknown>) {
  const r = await fetch("/api/v1/admin/campus", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; slug?: string };
  if (!r.ok || !j.ok) throw new Error(j.error ?? "Could not save.");
  return j;
}

function CampusForm({ draft, onDone }: { draft: Draft; onDone: () => void }) {
  const [d, setD] = useState<Draft>(draft);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { const j = await post({ action: "save", ...d }); setMsg(`Saved: /campus/${j.slug}`); onDone(); }
    catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} className="mt-3 grid gap-3 rounded-lg border border-cyan-400/30 bg-slate-900/60 p-4 sm:grid-cols-2">
      <label className="text-sm">Name<input className={input} value={d.name} onChange={set("name")} onBlur={() => !d.slug && setD({ ...d, slug: cleanSlug(d.name) })} required /></label>
      <label className="text-sm">Slug (wlnw.org/campus/...)<input className={input} value={d.slug} onChange={set("slug")} placeholder={cleanSlug(d.name)} /></label>
      <label className="text-sm">Kind<select className={input} value={d.kind} onChange={set("kind")}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label className="text-sm">Status<select className={input} value={d.status} onChange={set("status")}>{CAMPUS_STATUSES.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label className="text-sm">City<input className={input} value={d.city ?? ""} onChange={set("city")} /></label>
      <label className="text-sm">State<input className={input} value={d.state ?? ""} onChange={set("state")} /></label>
      <label className="text-sm sm:col-span-2">Website<input className={input} value={d.website ?? ""} onChange={set("website")} placeholder="https://" /></label>
      <label className="text-sm sm:col-span-2">About (shown on the page, 600 characters at most)<textarea className={input} rows={3} maxLength={600} value={d.about ?? ""} onChange={set("about")} /></label>
      <label className="text-sm sm:col-span-2">Stations (one per line: station page slug like wildnetwork-base~b56b39863ae3, or id)<textarea className={`${input} font-mono`} rows={3} value={d.stations} onChange={set("stations")} /></label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={busy} className="rounded bg-cyan-500 px-4 py-1.5 text-sm font-medium text-slate-950 hover:bg-cyan-400 disabled:opacity-60">{d.id ? "Save changes" : "Create campus page"}</button>
        {msg && <span className="text-sm text-slate-300">{msg}</span>}
      </div>
    </form>
  );
}

function MascotForm({ c, onDone }: { c: AdminCampus; onDone: () => void }) {
  const [m, setM] = useState(c.mascot);
  const [msg, setMsg] = useState<string | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try { await post({ action: "mascot", id: c.id, ...m }); setMsg(m.sci ? "Mascot saved." : "Mascot cleared."); onDone(); }
    catch (err) { setMsg((err as Error).message); }
  }
  return (
    <form onSubmit={save} className="mt-3 grid gap-2 rounded-lg border border-white/10 p-3 sm:grid-cols-2">
      <label className="text-sm">Mascot species
        <select className={input} value={m.sci} onChange={(e) => setM({ ...m, sci: e.target.value })}>
          <option value="">No mascot</option>
          {c.options.map((o) => <option key={o.sci} value={o.sci}>{o.name ? `${o.name} (${o.sci})` : o.sci}</option>)}
        </select>
      </label>
      <label className="text-sm">Nickname chosen by the students<input className={input} maxLength={60} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="Kuyil the Koel" /></label>
      <label className="text-sm sm:col-span-2">Students&apos; note (280 characters at most)<textarea className={input} rows={2} maxLength={280} value={m.note} onChange={(e) => setM({ ...m, note: e.target.value })} /></label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="rounded bg-cyan-500 px-3 py-1 text-sm font-medium text-slate-950 hover:bg-cyan-400">Save mascot</button>
        {msg && <span className="text-sm text-slate-300">{msg}</span>}
      </div>
    </form>
  );
}

function DawnAdmin({ days, onDone }: { days: AdminDawn[]; onDone: () => void }) {
  const [d, setD] = useState({ day: "", title: "Dawn Chorus Day" });
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (body: Record<string, unknown>, ok: string) => {
    setMsg(null);
    try { await post(body); setMsg(ok); onDone(); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <>
      <h2 className="mt-10 text-xl font-semibold text-slate-100">Dawn Chorus Days</h2>
      <form onSubmit={(e) => { e.preventDefault(); run({ action: "dawn", ...d }, "Saved. Publish it to show it on /campus/dawn-chorus."); }} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm">Date<input type="date" className={input} value={d.day} onChange={(e) => setD({ ...d, day: e.target.value })} required /></label>
        <label className="min-w-0 flex-1 text-sm">Title<input className={input} maxLength={120} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
        <button className="rounded bg-cyan-500 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-cyan-400">Create or rename</button>
      </form>
      {msg && <p className="mt-2 text-sm text-slate-300">{msg}</p>}
      <ul className="mt-3 space-y-2">
        {days.map((x) => (
          <li key={x.day} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
            <span>{x.day} · {x.title} · {x.published ? "published" : "hidden"}{x.hasResults ? " · results stored" : ""}</span>
            <span className="flex gap-3">
              <Link href={`/campus/dawn-chorus/${x.day}`} className="text-cyan-400 hover:underline">Open</Link>
              <button className="text-cyan-400 hover:underline" onClick={() => run({ action: "dawnPublish", day: x.day, published: !x.published }, x.published ? "Hidden." : "Published.")}>{x.published ? "Hide" : "Publish"}</button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CampusAdmin({ registrations, campuses, dawn }: { registrations: AdminRegistration[]; campuses: AdminCampus[]; dawn: AdminDawn[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ key: string; draft: Draft } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const refresh = () => router.refresh();
  async function setStatus(id: number, status: string) {
    setErr(null);
    try { await post({ action: "status", id, status }); refresh(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <>
      <h2 className="mt-8 text-xl font-semibold text-slate-100">Registrations ({registrations.length})</h2>
      {err && <p role="alert" className="mt-2 text-sm text-amber-300">{err}</p>}
      {registrations.length === 0 ? <p className="mt-2 text-slate-400">None yet.</p> : (
        <ul className="mt-3 space-y-3">
          {registrations.map((r) => (
            <li key={r.id} className="rounded-lg border border-white/10 bg-white/5 p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-100 [overflow-wrap:anywhere]">{r.institution} <span className="font-normal text-slate-400">({r.kind}) · {r.city}, {r.state}</span></p>
                  <p className="text-slate-400">#{r.id} · {new Date(r.at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                </div>
                <select aria-label="Status" value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm">
                  {REG_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <p className="mt-2 [overflow-wrap:anywhere]">{r.teacher}{r.subject ? ` (${r.subject})` : ""} · <a href={`mailto:${r.email}`} className="text-cyan-400 hover:underline">{r.email}</a>{r.phone ? ` · ${r.phone}` : ""}</p>
              <p className="text-slate-400">Students: {r.students ?? "?"} · Build: {r.build ?? "?"} · Needs funding: {r.needsFunding ? "yes" : "no"}</p>
              {r.notes && <p className="mt-1 whitespace-pre-line text-slate-300">{r.notes}</p>}
              <p className="mt-2">
                {r.campusSlug
                  ? <Link href={`/admin/campus/${r.campusSlug}`} className="text-cyan-400 hover:underline">Campus page: {r.campusSlug}</Link>
                  : <button className="text-cyan-400 hover:underline" onClick={() => setEditing({ key: `r${r.id}`, draft: { ...empty, name: r.institution, slug: "", kind: (KINDS as readonly string[]).includes(r.kind) ? r.kind : "other", city: r.city, state: r.state, registrationId: r.id } })}>Create campus page</button>}
              </p>
              {editing?.key === `r${r.id}` && <CampusForm draft={editing.draft} onDone={() => { setEditing(null); refresh(); }} />}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-xl font-semibold text-slate-100">Campuses ({campuses.length})</h2>
      <p className="mt-1"><button className="text-sm text-cyan-400 hover:underline" onClick={() => setEditing({ key: "new", draft: empty })}>New campus</button></p>
      {editing?.key === "new" && <CampusForm draft={editing.draft} onDone={() => { setEditing(null); refresh(); }} />}
      <ul className="mt-3 space-y-3">
        {campuses.map((c) => (
          <li key={c.id} className="rounded-lg border border-white/10 bg-white/5 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-slate-100 [overflow-wrap:anywhere]">{c.name} <span className="font-normal text-slate-400">· {c.status} · {c.stations.split("\n").filter(Boolean).length} station(s)</span></p>
              <span className="flex gap-3">
                <Link href={c.status === "draft" ? `/admin/campus/${c.slug}` : `/campus/${c.slug}`} className="text-cyan-400 hover:underline">{c.status === "draft" ? "Preview" : "Open"}</Link>
                <button className="text-cyan-400 hover:underline" onClick={() => { const { mascot: _m, options: _o, ...rest } = c; void _m; void _o; setEditing({ key: `c${c.id}`, draft: rest }); }}>Edit</button>
              </span>
            </div>
            {editing?.key === `c${c.id}` && <CampusForm draft={editing.draft} onDone={() => { setEditing(null); refresh(); }} />}
            <p className="mt-1 text-slate-400">Mascot: {c.mascot.sci ? `${c.mascot.name || c.mascot.sci}` : "none"} <button className="text-cyan-400 hover:underline" onClick={() => setEditing(editing?.key === `m${c.id}` ? null : { key: `m${c.id}`, draft: empty })}>{c.options.length ? "Set mascot" : ""}</button></p>
            {editing?.key === `m${c.id}` && <MascotForm c={c} onDone={refresh} />}
          </li>
        ))}
      </ul>
      <DawnAdmin days={dawn} onDone={refresh} />
    </>
  );
}
