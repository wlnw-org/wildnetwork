-- Who first pushed a station or a record: "device:<id>" for a registered device, "key:<id>" for a plain push key, NULL for
-- pulled sources and rows stored before this column existed. A push may only change rows it owns (src/lib/wdx/ingest.ts).
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS owner_key text;
ALTER TABLE events ADD COLUMN IF NOT EXISTS owner_key text;

-- Every request that could send an email to an address the caller typed, so one address cannot be used to flood
-- someone else's inbox (or the shared daily mail cap). Rows older than a day are deleted on the next request.
CREATE TABLE IF NOT EXISTS mail_attempts (
  scope   text NOT NULL,
  ip_hash text NOT NULL,
  at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mail_attempts_ip_idx ON mail_attempts (scope, ip_hash, at);

-- When the last confirmation email for an alert went out: a repeat sign-up resends it at most once a day.
ALTER TABLE alert_subs ADD COLUMN IF NOT EXISTS confirm_sent_at timestamptz;
