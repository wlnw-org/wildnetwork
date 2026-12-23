import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CampusAdmin, { type AdminCampus, type AdminRegistration } from "@/components/CampusAdmin";
import SignInAgain from "@/components/SignInAgain";
import { sql } from "@/lib/db";
import { tryDecrypt } from "@/lib/optin";
import { getAdminSession, ORCID_ENABLED } from "@/lib/orcid";
import { MAINTAINER } from "@/lib/projects";
import { stationSlug } from "@/lib/stations";

export const metadata: Metadata = { title: "Campus Chorus admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Maintainer only: Campus Chorus registrations (contact details decrypted here only) and campus pages. */
export default async function CampusAdminPage() {
  const a = await getAdminSession();
  if (a?.session.orcid !== MAINTAINER.orcid) {
    if (!a && ORCID_ENABLED) return (
      <main className="flex-1 bg-slate-950 text-slate-300"><div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="text-2xl font-semibold text-slate-100">Campus Chorus admin</h1>
        <p className="mt-3"><a href="/api/auth/orcid?next=/admin/campus" className="text-cyan-400 hover:underline">Sign in with ORCID</a> to continue.</p>
      </div></main>
    );
    notFound();
  }
  if (!a.fresh) return <SignInAgain next="/admin/campus" />;
  const [regs, campuses] = await Promise.all([
    sql<{ id: number; created_at: Date; institution: string; kind: string; city: string; state: string; teacher_name: string; teacher_subject: string | null; teacher_email_enc: string; teacher_phone_enc: string | null; students: number | null; build: string | null; needs_funding: boolean; notes: string | null; status: string; campus_slug: string | null }[]>`
      SELECT r.*, c.slug AS campus_slug FROM campus_registrations r LEFT JOIN campuses c ON c.id = r.campus_id ORDER BY r.id DESC LIMIT 200`,
    sql<{ id: number; slug: string; name: string; kind: string; city: string | null; state: string | null; website: string | null; about: string | null; station_ids: string[]; status: string }[]>`
      SELECT id, slug, name, kind, city, state, website, about, station_ids, status FROM campuses ORDER BY (status = 'live') DESC, name`,
  ]);
  const registrations: AdminRegistration[] = regs.map((r) => ({
    id: Number(r.id), at: r.created_at.toISOString(), institution: r.institution, kind: r.kind, city: r.city, state: r.state,
    teacher: r.teacher_name, subject: r.teacher_subject, email: tryDecrypt(r.teacher_email_enc) ?? "(cannot decrypt)",
    phone: r.teacher_phone_enc ? tryDecrypt(r.teacher_phone_enc) ?? "(cannot decrypt)" : null,
    students: r.students, build: r.build, needsFunding: r.needs_funding, notes: r.notes, status: r.status, campusSlug: r.campus_slug,
  }));
  const list: AdminCampus[] = campuses.map((c) => ({ ...c, stations: c.station_ids.map(stationSlug).join("\n") }));
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-5xl px-5 py-10 text-[15px] leading-relaxed">
        <p className="text-sm"><Link href="/admin" className="text-cyan-400 hover:underline">Admin</Link></p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-100">Campus Chorus</h1>
        <p className="mt-2 text-sm text-slate-400">Registrations from <Link href="/campus#register" className="text-cyan-400 hover:underline">/campus</Link> and the campus pages. Contact details are decrypted only on this page.</p>
        <CampusAdmin registrations={registrations} campuses={list} />
      </div>
    </main>
  );
}
