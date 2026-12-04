/*
 * ONE-OFF: move rows encrypted with the OLD OPTIN_KEY (Vercel) to the server's OPTIN_KEY. Delete this route when done.
 *
 * Why: the DigitalOcean server (since 2026-11-13) has a new OPTIN_KEY, so rows written on Vercel are skipped by tryDecrypt.
 * The old key only exists in Vercel env (write-only), so this must run ON VERCEL, where process.env.OPTIN_KEY is the old key.
 * Rows written on Vercel before OPTIN_KEY was set there used `optin:${CRON_SECRET}`: both are tried (src/lib/reencrypt.ts).
 *
 * Runbook (Vercel unpauses 13 Dec 2026):
 *  1. Database: the server and the old Vercel env both used the same Neon host on 2026-12-04
 *     (compare host only: ~/wlnw-server.env vs Vercel production DATABASE_URL). If they differ, or the DB has
 *     moved to the droplet, set Vercel's DATABASE_URL to the database the server uses before step 3, or this runs on the wrong DB.
 *  2. Vercel production env: REENCRYPT_NEW_KEY = OPTIN_KEY from ~/wlnw-server.env (exact string, no quotes). Do NOT change
 *     OPTIN_KEY or CRON_SECRET there: they are the old keys being read. Vercel's CRON_SECRET is write-only, so to call the route
 *     also set REENCRYPT_AUTH to a fresh random string (32+ chars) and use that as the bearer.
 *  3. Deploy this commit to Vercel production (redeploy after changing env).
 *  4. Dry run:  curl -H "Authorization: Bearer $REENCRYPT_AUTH" https://<vercel deployment>/api/cron/reencrypt
 *     Expect `migrated` (would migrate) > 0 and few `failed`. `failed` = no key we hold opens it (e.g. rows from local dev).
 *  5. Apply:    same URL with ?apply=1. Run it again: every count should now be `alreadyNew` (it is idempotent).
 *  6. Check on the server: alerts/updates/digests stop logging skips; /admin shows emails again.
 *  7. Remove REENCRYPT_NEW_KEY and REENCRYPT_AUTH from Vercel, then delete this route, src/lib/reencrypt.ts and its test
 *     in a follow-up commit (src/lib/cryptoBox.ts stays: optin.ts uses it).
 *
 * Never returns or logs plaintext: responses hold counts only.
 */
import { timingSafeEqual } from "node:crypto";
import { cronAuthorized } from "@/lib/auth";
import { sql } from "@/lib/db";
import { currentKeySecrets, makeKeys, reencryptValue, type Keys } from "@/lib/reencrypt";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Every place encryptToken/encryptEmail output is stored (callers in src/lib and src/app/api, checked 2026-12-04). */
const TABLES = [
  { table: "alert_subs", pk: "id", col: "email_enc" },          // species alerts
  { table: "update_subs", pk: "id", col: "email_enc" },         // update emails
  { table: "researchers", pk: "orcid", col: "email_enc" },      // study digests, project contacts
  { table: "research_proposals", pk: "id", col: "email_enc" },  // proposal form
  { table: "feedback", pk: "id", col: "email_enc" },            // feedback form
  { table: "bw_optin", pk: "station_id", col: "token_enc" },    // BirdWeather opt-in tokens
] as const;

interface Counts { rows: number; migrated: number; alreadyNew: number; failed: number; changedMeanwhile: number; error?: string }

function authorized(req: Request): boolean {
  if (cronAuthorized(req)) return true;
  const extra = process.env.REENCRYPT_AUTH;
  if (!extra || extra.length < 32) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${extra}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Row = { pk: string; enc: string };
type Update = (tx: typeof sql, r: Row, next: string) => Promise<number>;

async function migrate(rows: Row[], keys: Keys, apply: boolean, update: Update): Promise<Counts> {
  const c: Counts = { rows: rows.length, migrated: 0, alreadyNew: 0, failed: 0, changedMeanwhile: 0 };
  const plan: { r: Row; next: string }[] = [];
  for (const r of rows) {
    const o = reencryptValue(r.enc, keys);
    if (o.status === "new") c.alreadyNew++;
    else if (o.status === "failed") c.failed++;
    else { c.migrated++; plan.push({ r, next: o.value }); }
  }
  if (apply && plan.length) {
    await sql.begin(async (tx) => {
      // Only overwrite the exact value read, so a row rewritten meanwhile (e.g. re-subscribed on the server) is left alone.
      for (const { r, next } of plan) if ((await update(tx as unknown as typeof sql, r, next)) === 0) c.changedMeanwhile++;
    });
    c.migrated -= c.changedMeanwhile;
  }
  return c;
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!process.env.REENCRYPT_NEW_KEY) return Response.json({ error: "REENCRYPT_NEW_KEY not set: nothing to do" }, { status: 404 });
  let keys: Keys;
  try { keys = makeKeys(process.env.REENCRYPT_NEW_KEY, currentKeySecrets({ OPTIN_KEY: process.env.OPTIN_KEY, CRON_SECRET: process.env.CRON_SECRET })); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
  const apply = new URL(req.url).searchParams.get("apply") === "1";
  const out: Record<string, Counts> = {};

  for (const t of TABLES) {
    try {
      const rows = await sql<Row[]>`SELECT ${sql(t.pk)}::text AS pk, ${sql(t.col)} AS enc FROM ${sql(t.table)} WHERE ${sql(t.col)} IS NOT NULL`;
      out[`${t.table}.${t.col}`] = await migrate(rows, keys, apply, async (tx, r, next) =>
        (await tx`UPDATE ${sql(t.table)} SET ${sql(t.col)} = ${next} WHERE ${sql(t.pk)}::text = ${r.pk} AND ${sql(t.col)} = ${r.enc}`).count);
    } catch (e) {
      out[`${t.table}.${t.col}`] = { rows: 0, migrated: 0, alreadyNew: 0, failed: 0, changedMeanwhile: 0, error: (e as Error).message.slice(0, 200) };
    }
  }

  // Lost species community reports keep the reporter's email inside the detail JSON.
  try {
    const rows = await sql<Row[]>`SELECT id::text AS pk, detail->>'emailEnc' AS enc FROM lost_flags WHERE detail->>'emailEnc' IS NOT NULL`;
    out["lost_flags.detail.emailEnc"] = await migrate(rows, keys, apply, async (tx, r, next) =>
      (await tx`UPDATE lost_flags SET detail = jsonb_set(detail, '{emailEnc}', to_jsonb(${next}::text))
                WHERE id = ${r.pk}::bigint AND detail->>'emailEnc' = ${r.enc}`).count);
  } catch (e) {
    out["lost_flags.detail.emailEnc"] = { rows: 0, migrated: 0, alreadyNew: 0, failed: 0, changedMeanwhile: 0, error: (e as Error).message.slice(0, 200) };
  }

  return Response.json({ apply, note: apply ? "written" : "dry run: add ?apply=1 to write", tables: out });
}
