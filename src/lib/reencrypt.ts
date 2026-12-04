import { decryptWith, deriveKey, encryptWith } from "@/lib/cryptoBox";

/**
 * Key selection for the one-off move of encrypted rows from the old (Vercel) OPTIN_KEY to the server's key.
 * Pure: secrets are passed in. Used by src/app/api/cron/reencrypt/route.ts.
 */

/**
 * Secrets this deployment may have encrypted with, in the order optin.ts would use them. optin.ts uses OPTIN_KEY when it is
 * set and otherwise `optin:${CRON_SECRET}`; rows written before OPTIN_KEY was set on Vercel used the fallback, so both are tried.
 */
export function currentKeySecrets(env: { OPTIN_KEY?: string; CRON_SECRET?: string }): string[] {
  const out: string[] = [];
  if (env.OPTIN_KEY !== undefined) out.push(env.OPTIN_KEY);
  out.push(`optin:${env.CRON_SECRET ?? ""}`);
  return [...new Set(out)];
}

export type Outcome =
  | { status: "new" }                     // already readable with the new key: nothing to do
  | { status: "migrated"; value: string } // read with an old key, here re-encrypted with the new one
  | { status: "failed" };                 // no key we hold opens it

export interface Keys { newKey: Buffer; oldKeys: Buffer[] }

/** Throws when the new key is missing or is also one of the old keys (that would mean the env is set up wrongly). */
export function makeKeys(newSecret: string | undefined, oldSecrets: string[]): Keys {
  if (!newSecret) throw new Error("REENCRYPT_NEW_KEY is not set");
  const newKey = deriveKey(newSecret);
  const oldKeys = oldSecrets.map(deriveKey);
  if (oldKeys.some((k) => k.equals(newKey))) throw new Error("REENCRYPT_NEW_KEY equals this deployment's own key: nothing to migrate");
  return { newKey, oldKeys };
}

const opens = (key: Buffer, enc: string): string | null => { try { return decryptWith(key, enc); } catch { return null; } };

/** New key first (so a second run changes nothing), then each old key. The plaintext never leaves this function. */
export function reencryptValue(enc: string, keys: Keys): Outcome {
  if (opens(keys.newKey, enc) !== null) return { status: "new" };
  for (const k of keys.oldKeys) {
    const plain = opens(k, enc);
    if (plain !== null) return { status: "migrated", value: encryptWith(keys.newKey, plain) };
  }
  return { status: "failed" };
}
