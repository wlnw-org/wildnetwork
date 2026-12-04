import { test } from "node:test";
import assert from "node:assert/strict";
import { decryptWith, deriveKey, encryptWith } from "./cryptoBox";
import { currentKeySecrets, makeKeys, reencryptValue } from "./reencrypt";

const OLD = "old-optin-key", NEW = "new-optin-key", CRON = "old-cron";

test("old secrets: OPTIN_KEY first, then the CRON_SECRET fallback optin.ts uses when OPTIN_KEY is unset", () => {
  assert.deepEqual(currentKeySecrets({ OPTIN_KEY: OLD, CRON_SECRET: CRON }), [OLD, `optin:${CRON}`]);
  assert.deepEqual(currentKeySecrets({ CRON_SECRET: CRON }), [`optin:${CRON}`]);
  assert.deepEqual(currentKeySecrets({}), ["optin:"]);
});

test("refuses a missing new key or one equal to an old key", () => {
  assert.throws(() => makeKeys(undefined, [OLD]));
  assert.throws(() => makeKeys("", [OLD]));
  assert.throws(() => makeKeys(OLD, [OLD]));
});

test("old OPTIN_KEY rows are migrated and then read with the new key", () => {
  const keys = makeKeys(NEW, currentKeySecrets({ OPTIN_KEY: OLD, CRON_SECRET: CRON }));
  const r = reencryptValue(encryptWith(deriveKey(OLD), "a@example.org"), keys);
  assert.equal(r.status, "migrated");
  if (r.status !== "migrated") return;
  assert.equal(decryptWith(deriveKey(NEW), r.value), "a@example.org");
  assert.throws(() => decryptWith(deriveKey(OLD), r.value));
  // idempotent: the migrated value is now left alone
  assert.equal(reencryptValue(r.value, keys).status, "new");
});

test("rows written with the CRON_SECRET fallback are migrated too", () => {
  const keys = makeKeys(NEW, currentKeySecrets({ OPTIN_KEY: OLD, CRON_SECRET: CRON }));
  const r = reencryptValue(encryptWith(deriveKey(`optin:${CRON}`), "token-123"), keys);
  assert.equal(r.status, "migrated");
  if (r.status === "migrated") assert.equal(decryptWith(deriveKey(NEW), r.value), "token-123");
});

test("rows already on the new key are skipped; unknown keys and junk fail without throwing", () => {
  const keys = makeKeys(NEW, [OLD]);
  assert.equal(reencryptValue(encryptWith(deriveKey(NEW), "x"), keys).status, "new");
  assert.equal(reencryptValue(encryptWith(deriveKey("someone-else"), "x"), keys).status, "failed");
  assert.equal(reencryptValue("not-a-box", keys).status, "failed");
});
