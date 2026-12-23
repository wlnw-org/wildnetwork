"use client";

import { useState } from "react";

const field = "mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none";
const label = "block text-sm text-slate-300";

/** The Campus Chorus sign-up form (/campus#register). Posts to /api/v1/campus/register. */
export default function CampusRegister() {
  const [state, setState] = useState<{ busy: boolean; error?: string; done?: string }>({ busy: false });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(f.entries()) as Record<string, unknown>;
    body.needsFunding = f.get("needsFunding") === "on";
    setState({ busy: true });
    try {
      const r = await fetch("/api/v1/campus/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!r.ok || !j.ok) setState({ busy: false, error: j.error ?? "Something went wrong. Please try again." });
      else setState({ busy: false, done: j.message ?? "Thank you." });
    } catch {
      setState({ busy: false, error: "Could not reach the server. Please check your connection and try again." });
    }
  }

  if (state.done) return (
    <p role="status" className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-200">{state.done}</p>
  );

  return (
    <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>School, college or institute
          <input name="institution" required maxLength={150} className={field} autoComplete="organization" />
        </label>
        <label className={label}>Kind
          <select name="kind" required className={field} defaultValue="">
            <option value="" disabled>Choose one</option>
            <option value="school">School</option>
            <option value="college">College</option>
            <option value="university">University</option>
            <option value="institute">Institute</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className={label}>Number of students taking part (about)
          <input name="students" inputMode="numeric" pattern="[0-9]*" className={field} />
        </label>
        <label className={label}>City or town
          <input name="city" required maxLength={80} className={field} autoComplete="address-level2" />
        </label>
        <label className={label}>State
          <input name="state" required maxLength={80} className={field} autoComplete="address-level1" />
        </label>
        <label className={label}>Teacher or staff contact
          <input name="teacherName" required maxLength={120} className={field} autoComplete="name" />
        </label>
        <label className={label}>Subject they teach (optional)
          <input name="teacherSubject" maxLength={80} className={field} />
        </label>
        <label className={label}>Email
          <input name="teacherEmail" type="email" required maxLength={254} className={field} autoComplete="email" />
        </label>
        <label className={label}>Phone (optional)
          <input name="teacherPhone" type="tel" maxLength={20} className={field} autoComplete="tel" />
        </label>
        <label className={label}>Which station would you like to build?
          <select name="build" className={field} defaultValue="unsure">
            <option value="indoor">Indoor (by a window)</option>
            <option value="outdoor">Outdoor (mains power)</option>
            <option value="solar">Outdoor with solar power</option>
            <option value="unsure">Not sure yet</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-300">
          <input name="needsFunding" type="checkbox" className="h-4 w-4 accent-cyan-500" /> We need help to pay for the parts
        </label>
        <label className={`${label} sm:col-span-2`}>Anything else (optional)
          <textarea name="notes" rows={3} maxLength={2000} className={field} />
        </label>
        {/* Honeypot: hidden from people, filled in by some bots. */}
        <label className="hidden" aria-hidden="true">Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.error && <p role="alert" className="text-sm text-amber-300">{state.error}</p>}
      <button type="submit" disabled={state.busy} className="rounded-lg bg-cyan-500 px-5 py-2.5 font-medium text-slate-950 hover:bg-cyan-400 disabled:opacity-60">
        {state.busy ? "Sending..." : "Register our campus"}
      </button>
      <p className="text-xs text-slate-500">
        We use these details only to help you set up your station. Contact details are stored encrypted, are never shown on any page, and are never shared.
        See the <a href="/privacy#campus" className="text-cyan-400 hover:underline">privacy page</a>.
      </p>
    </form>
  );
}
