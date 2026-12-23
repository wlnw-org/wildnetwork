-- Campus Chorus: schools, colleges and institutes that run stations, their public pages and the sign-up form.
CREATE TABLE IF NOT EXISTS campuses (
  id          serial PRIMARY KEY,
  slug        text UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('school', 'college', 'university', 'institute', 'other')),
  city        text,
  state       text,
  country     text DEFAULT 'India',
  website     text,
  about       text CHECK (about IS NULL OR length(about) <= 600),
  station_ids text[] NOT NULL DEFAULT '{}',   -- deployment ids, e.g. 'wildnetwork-base:b56b39863ae3'
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'sample')),
  created_at  timestamptz DEFAULT now()
);

-- Teacher contact details are encrypted (optin encryptToken) and only shown on /admin/campus and in the maintainer's email.
CREATE TABLE IF NOT EXISTS campus_registrations (
  id                bigserial PRIMARY KEY,
  created_at        timestamptz DEFAULT now(),
  institution       text NOT NULL,
  kind              text NOT NULL,
  city              text NOT NULL,
  state             text NOT NULL,
  teacher_name      text NOT NULL,
  teacher_subject   text,
  teacher_email_enc text NOT NULL,
  teacher_phone_enc text,
  students          int,
  build             text CHECK (build IN ('indoor', 'outdoor', 'solar', 'unsure')),
  needs_funding     boolean DEFAULT false,
  notes             text,
  ip_hash           text,
  status            text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'building', 'live', 'declined')),
  campus_id         int REFERENCES campuses(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS campus_registrations_ip_idx ON campus_registrations (ip_hash, created_at);

INSERT INTO campuses (slug, name, kind, city, state, station_ids, status, about) VALUES ('sample', 'Sample Campus', 'other', 'Chennai', 'Tamil Nadu', ARRAY['wildnetwork-base:b56b39863ae3'], 'sample', 'A sample Campus Chorus page, made from the arun-home-station Wildlife Network Base in Chennai, to show what a school or college page looks like.') ON CONFLICT (slug) DO NOTHING;
