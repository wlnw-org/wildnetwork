-- Campus Chorus phase 2 ("hear it live"). Safe to re-run.

-- A station marks an audio clip as wildlife that may be played publicly (WDX media.share or media.clipShared).
ALTER TABLE events ADD COLUMN IF NOT EXISTS media_shared boolean NOT NULL DEFAULT false;

-- Campus mascot, chosen by the students from the campus's own species.
ALTER TABLE campuses ADD COLUMN IF NOT EXISTS mascot_sci text;
ALTER TABLE campuses ADD COLUMN IF NOT EXISTS mascot_name text;
ALTER TABLE campuses ADD COLUMN IF NOT EXISTS mascot_note text;
DO $$ BEGIN
  ALTER TABLE campuses ADD CONSTRAINT campuses_mascot_note_len CHECK (mascot_note IS NULL OR char_length(mascot_note) <= 280);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE campuses ADD CONSTRAINT campuses_mascot_name_len CHECK (mascot_name IS NULL OR char_length(mascot_name) <= 60);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Dawn Chorus Day: one morning when every campus listens. Results are stored once the morning is over, because
-- raw events are only kept for about 30 days and the results page is permanent.
CREATE TABLE IF NOT EXISTS dawn_chorus_days (
  id         serial PRIMARY KEY,
  day        date NOT NULL UNIQUE,
  title      text NOT NULL,
  published  boolean NOT NULL DEFAULT false,
  results    jsonb,
  results_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
