"use client";
import Link from "next/link";
import { useState } from "react";

export interface ReportInitial {
  about: string | null; methods: string | null; results: string | null; stakeholders: string | null; spotlight: string | null;
  published: boolean; datasets: string[];
}

const FIELDS: { key: "about" | "methods" | "results" | "stakeholders"; label: string; hint: string }[] = [
  { key: "about", label: "About", hint: "What the project is and why it matters, in two or three sentences." },
  { key: "methods", label: "Methods", hint: "How the records were made and checked, in plain words. The page adds a line for each linked dataset." },
  { key: "results", label: "Key results", hint: "What you found so far. One finding per line works well." },
  { key: "stakeholders", label: "Stakeholders", hint: "Who takes part, who funds it and who uses the results." },
];

/** Owner's editor for the published project page: text, linked datasets, spotlight species, publish switch. */
export default function ProjectReportForm({ id, initial, datasets, species }: {
  id: string; initial: ReportInitial; datasets: { id: string; title: string; status: string }[]; species: { name: string; label: string }[];
}) {
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setMsg(null);
    const r = await fetch(`/api/v1/projects/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "report", ...v }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg(d.error ?? "Could not save.");
    location.reload();
  }
  const box = "mt-1 w-full rounded-md border border-white/10 bg-slate-900 px-3 py-2 text-sm text-slate-100";
  return (
    <div className="mt-3 space-y-4 text-sm">
      {FIELDS.map((f) => (
        <label key={f.key} className="block">
          <span className="font-medium text-slate-200">{f.label}</span>
          <span className="block text-xs text-slate-400">{f.hint}</span>
          <textarea rows={f.key === "about" ? 4 : 3} maxLength={3000} value={v[f.key] ?? ""} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} className={box} />
        </label>
      ))}
      <fieldset>
        <legend className="font-medium text-slate-200">Datasets behind this page</legend>
        <span className="block text-xs text-slate-400">Figures come from the checked records of linked datasets once they are live. Yours and your collaborators&apos; are listed.</span>
        {datasets.length === 0 && <p className="mt-1 text-slate-400">No datasets yet. <Link href="/datasets/new" className="text-cyan-400 hover:underline">Publish one</Link>, for example from Wildlife Network Studio.</p>}
        {datasets.map((d) => (
          <label key={d.id} className="mt-1 flex items-center gap-2">
            <input type="checkbox" checked={v.datasets.includes(d.id)}
              onChange={(e) => setV({ ...v, datasets: e.target.checked ? [...v.datasets, d.id] : v.datasets.filter((x) => x !== d.id) })} />
            {d.title}{d.status !== "live" && <span className="text-xs text-amber-300">({d.status === "draft" ? "draft, not counted yet" : "waiting for review, not counted yet"})</span>}
          </label>
        ))}
      </fieldset>
      <label className="block">
        <span className="font-medium text-slate-200">Species spotlight</span>
        <span className="block text-xs text-slate-400">One species to feature, with its picture and weekly records. Protected species are never offered.</span>
        <select value={v.spotlight ?? ""} onChange={(e) => setV({ ...v, spotlight: e.target.value || null })} className={box}>
          <option value="">None</option>
          {v.spotlight && !species.some((s) => s.name === v.spotlight) && <option value={v.spotlight}>{v.spotlight}</option>}
          {species.map((s) => <option key={s.name} value={s.name}>{s.label}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={v.published} onChange={(e) => setV({ ...v, published: e.target.checked })} />
        <span className="text-slate-200">Show this report to everyone</span>
      </label>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={busy} className="rounded-md bg-cyan-500 px-4 py-1.5 font-medium text-slate-950 disabled:opacity-50">{busy ? "Saving..." : "Save"}</button>
        {msg && <span className="text-rose-300">{msg}</span>}
      </div>
    </div>
  );
}
