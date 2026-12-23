import { hashIp } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendMail } from "@/lib/alerts";
import { clientIp } from "@/lib/devices";
import { encryptToken } from "@/lib/optin";
import { MAINTAINER } from "@/lib/projects";
import { KIND_LABEL, validateRegistration } from "@/lib/campus";
import { SITE } from "@/lib/site";

const PER_DAY = 3;

/**
 * Campus Chorus registrations from /campus#register. Stored with the teacher's email and phone encrypted, emailed to the
 * maintainer (reply goes to the teacher), and the teacher gets a short thank-you. 3 per IP per day.
 */
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return Response.json({ error: "Body must be JSON." }, { status: 400 }); }
  if (!b || typeof b !== "object") return Response.json({ error: "Body must be JSON." }, { status: 400 });
  if (b.website) return Response.json({ ok: true, message: "Thank you." }); // honeypot field, hidden from people
  const v = validateRegistration(b);
  if (!v.ok) return Response.json({ error: v.error }, { status: 400 });
  const r = v.reg;
  const ipHash = hashIp("campus", clientIp(req));
  const [{ n }] = await sql<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM campus_registrations WHERE ip_hash = ${ipHash} AND created_at > now() - interval '1 day'`;
  if (n >= PER_DAY) return Response.json({ error: `Thank you, we already have your registration. Please email ${MAINTAINER.email} to add anything.` }, { status: 429 });
  const [{ id }] = await sql<{ id: number }[]>`
    INSERT INTO campus_registrations (institution, kind, city, state, teacher_name, teacher_subject, teacher_email_enc, teacher_phone_enc,
      students, build, needs_funding, notes, ip_hash)
    VALUES (${r.institution}, ${r.kind}, ${r.city}, ${r.state}, ${r.teacherName}, ${r.teacherSubject}, ${encryptToken(r.teacherEmail)},
      ${r.teacherPhone ? encryptToken(r.teacherPhone) : null}, ${r.students}, ${r.build}, ${r.needsFunding}, ${r.notes}, ${ipHash})
    RETURNING id`;
  const lines = [
    `Institution: ${r.institution} (${KIND_LABEL[r.kind]})`,
    `Place: ${r.city}, ${r.state}`,
    `Teacher: ${r.teacherName}${r.teacherSubject ? ` (${r.teacherSubject})` : ""}`,
    `Email: ${r.teacherEmail}`,
    `Phone: ${r.teacherPhone ?? "not given"}`,
    `Students: ${r.students ?? "not given"}`,
    `Build: ${r.build ?? "not given"}`,
    `Needs funding: ${r.needsFunding ? "yes" : "no"}`,
    r.notes ? `\nNotes:\n${r.notes}` : "",
    `\n(campus registration #${id}; manage at ${SITE}/admin/campus)\n\nReply to this email to answer the teacher.`,
  ];
  await sendMail("campus", MAINTAINER.email, `Campus Chorus: ${r.institution}, ${r.city}`, lines.join("\n"), undefined, undefined, { replyTo: r.teacherEmail }).catch(() => false);
  await sendMail("campus", r.teacherEmail, "Campus Chorus: thank you for registering",
    `Thank you for registering ${r.institution} for Campus Chorus. We will write to you within a few days to help you get started. The build guide is at wlnw.org/campus.\n\nWildlife Network\n${SITE}/campus`,
    undefined, undefined, { replyTo: MAINTAINER.email }).catch(() => false);
  return Response.json({ ok: true, message: `Thank you for registering ${r.institution}. We will write to ${r.teacherEmail} within a few days to help you get started.` });
}
