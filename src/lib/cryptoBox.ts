import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** AES-256-GCM box used for stored emails and opt-in tokens. Format: iv.tag.data, each base64url. Pure: the key is passed in. */

/** The 32-byte key for a secret string (OPTIN_KEY, or `optin:${CRON_SECRET}` when OPTIN_KEY is unset). */
export const deriveKey = (secret: string): Buffer => createHash("sha256").update(secret).digest();

export function encryptWith(key: Buffer, text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

/** Throws when the value was not encrypted with this key (GCM auth tag check). */
export function decryptWith(key: Buffer, enc: string): string {
  const [iv, tag, data] = enc.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}
