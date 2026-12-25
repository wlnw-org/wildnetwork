import { sql } from "@/lib/db";

/**
 * Counts one request that could email an address the caller typed (alert and update sign-ups), whether or not an email
 * goes out, and says whether this address (ip hash) is still under its daily limit. Rows older than a day are deleted.
 */
export async function mailAttempt(scope: string, ipHash: string, perDay: number): Promise<boolean> {
  await sql`DELETE FROM mail_attempts WHERE at < now() - interval '1 day'`;
  const [{ n }] = await sql<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM mail_attempts WHERE scope = ${scope} AND ip_hash = ${ipHash}`;
  if (n >= perDay) return false;
  await sql`INSERT INTO mail_attempts (scope, ip_hash) VALUES (${scope}, ${ipHash})`;
  return true;
}
