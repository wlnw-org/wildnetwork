-- "My stations" saved to an ORCID sign-in, so the list follows the person to any browser.
-- Only the ORCID iD and device ids: no key, no email. Rows go when the device is deleted.
CREATE TABLE IF NOT EXISTS orcid_stations (
  orcid      text NOT NULL,
  device_id  text NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  added_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (orcid, device_id)
);
CREATE INDEX IF NOT EXISTS orcid_stations_device_idx ON orcid_stations (device_id);
