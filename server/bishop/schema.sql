-- Bishop keeps everything in its own schema, so existing tables are never touched.
-- Safe to run again: it only creates what is missing.
CREATE SCHEMA IF NOT EXISTS bishop;
SET LOCAL search_path TO bishop;

CREATE TABLE IF NOT EXISTS services (
  id       text PRIMARY KEY,
  category text NOT NULL,
  runs_in  text NOT NULL CHECK (runs_in IN ('engine', 'browser')),
  enabled  boolean NOT NULL DEFAULT true              -- the switch that hides a service from everyone
);

CREATE TABLE IF NOT EXISTS users (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username        text NOT NULL CHECK (username <> '' AND username !~ '\s'),
  display_name    text NOT NULL CHECK (display_name <> ''),
  department      text,                               -- copied from the company directory at each sign-in
  status          text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_sign_in_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users (lower(username));

CREATE TABLE IF NOT EXISTS roles (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text NOT NULL CHECK (name <> ''),
  description text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS roles_name ON roles (lower(name));

CREATE TABLE IF NOT EXISTS role_services (
  role_id    bigint NOT NULL REFERENCES roles ON DELETE CASCADE,
  service_id text   NOT NULL REFERENCES services,
  PRIMARY KEY (role_id, service_id)
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id    bigint NOT NULL REFERENCES roles ON DELETE CASCADE,
  permission text   NOT NULL CHECK (permission IN ('manage-users', 'review-requests', 'view-activity')),
  PRIMARY KEY (role_id, permission)
);
CREATE TABLE IF NOT EXISTS user_roles (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  role_id bigint NOT NULL REFERENCES roles ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);
CREATE INDEX IF NOT EXISTS user_roles_role ON user_roles (role_id);
ALTER TABLE user_roles ADD COLUMN IF NOT EXISTS granted_at timestamptz;  -- empty for roles given before this was kept
ALTER TABLE user_roles ALTER COLUMN granted_at SET DEFAULT now();

-- A service given to one person on top of their roles.
CREATE TABLE IF NOT EXISTS user_services (
  user_id    bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  service_id text   NOT NULL REFERENCES services,
  expires_on date,                                    -- last day it works; empty means no end
  granted_by bigint REFERENCES users ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, service_id)
);

CREATE TABLE IF NOT EXISTS access_requests (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  service_id text   NOT NULL REFERENCES services,
  reason     text   NOT NULL CHECK (reason <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  status     text   NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  decided_by bigint REFERENCES users ON DELETE SET NULL,
  decided_at timestamptz,
  note       text   NOT NULL DEFAULT '',
  expires_on date,
  CHECK (decided_by IS DISTINCT FROM user_id)         -- nobody decides their own request
);
CREATE UNIQUE INDEX IF NOT EXISTS access_requests_one_pending ON access_requests (user_id, service_id) WHERE status = 'pending';

-- Documentation written in Bishop, next to the guides that come with it. A page in one language is shown to readers of both.
CREATE TABLE IF NOT EXISTS doc_pages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  service_id text REFERENCES services,                -- the service it's about; empty for a general page
  title_en   text NOT NULL DEFAULT '',
  title_id   text NOT NULL DEFAULT '',
  body_en    text NOT NULL DEFAULT '',
  body_id    text NOT NULL DEFAULT '',
  version    integer NOT NULL DEFAULT 1,              -- goes up at each change, so nobody overwrites a change they haven't seen
  updated_by bigint REFERENCES users ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((title_en = '') = (body_en = '') AND (title_id = '') = (body_id = '') AND (title_en <> '' OR title_id <> ''))
);

-- What someone has been shown once, such as the offer of a tour or word of a new service, so another computer doesn't show it again. It says nothing about their checks.
CREATE TABLE IF NOT EXISTS seen (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  what    text   NOT NULL CHECK (what ~ '^[a-z0-9:-]{1,80}$'),
  at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, what)
);

-- What a super administrator turned on or off for everyone, besides the services. What isn't here is off.
CREATE TABLE IF NOT EXISTS switches (
  name       text PRIMARY KEY CHECK (name IN ('assistant')),
  enabled    boolean NOT NULL,
  changed_by bigint REFERENCES users ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

-- Only a fingerprint of the cookie is stored, so a leaked table can't be used to sign in.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash     bytea PRIMARY KEY,
  user_id        bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  ends_at        timestamptz NOT NULL,
  terms_accepted boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- Signing in by face, for people who turned it on. No photo is kept here: it's locked, and stays in the person's own browser. It's never part of
-- the face search list either: whoever may add people there could otherwise add their own face under someone else's name.
CREATE TABLE IF NOT EXISTS face_sign_ins (
  user_id     bigint PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  password_at timestamptz NOT NULL DEFAULT now(),     -- their last sign-in with a password; the face only works for some days after it
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- The computers where they turned it on. As with sessions, only a fingerprint of the cookie is stored. Without `key`, the photo in that browser can't
-- be opened, and the key is itself locked with BISHOP_SECRET_KEY.
CREATE TABLE IF NOT EXISTS face_computers (
  token_hash bytea NOT NULL,
  user_id    bigint NOT NULL REFERENCES face_sign_ins ON DELETE CASCADE,
  tries      smallint NOT NULL DEFAULT 0,             -- faces turned down since the last good one
  added_at   timestamptz NOT NULL DEFAULT now(),
  slot       text  NOT NULL UNIQUE,                   -- what the browser calls the photo this key fits
  key        bytea NOT NULL,
  PRIMARY KEY (token_hash, user_id)
);
-- Before 0.12.0 the photos were kept here. They go, and whoever had turned it on turns it on again.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'bishop' AND table_name = 'face_sign_ins' AND column_name = 'photo') THEN
    TRUNCATE face_sign_ins, face_computers;
    ALTER TABLE face_sign_ins DROP COLUMN photo;
    ALTER TABLE face_computers ADD COLUMN slot text NOT NULL UNIQUE, ADD COLUMN key bytea NOT NULL;
  END IF;
END $$;

-- Names and roles are copied in, so an entry still reads correctly after someone's roles change.
CREATE TABLE IF NOT EXISTS activity_log (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at           timestamptz NOT NULL DEFAULT now(),
  username     text NOT NULL,
  display_name text,
  roles        text[] NOT NULL DEFAULT '{}',
  area         text NOT NULL,
  action       text NOT NULL,
  service_id   text,
  subject      text,
  outcome      text NOT NULL CHECK (outcome IN ('success', 'partial', 'rejected', 'failed')),
  code         text NOT NULL,
  seconds      integer NOT NULL DEFAULT 0
);
ALTER TABLE activity_log ADD COLUMN IF NOT EXISTS user_id bigint;        -- so someone's checks stay theirs when their username changes; empty in older entries
CREATE INDEX IF NOT EXISTS activity_log_at ON activity_log (at DESC, id DESC);
CREATE INDEX IF NOT EXISTS activity_log_failed_sign_ins ON activity_log (lower(username), at) WHERE action = 'signIn' AND code = 'badCredentials';

CREATE INDEX IF NOT EXISTS activity_log_own_checks ON activity_log (lower(username), at DESC) WHERE action IN ('run', 'batch', 'pairs');
CREATE INDEX IF NOT EXISTS activity_log_own_checks_by_number ON activity_log (user_id, at DESC) WHERE action IN ('run', 'batch', 'pairs');
CREATE INDEX IF NOT EXISTS activity_log_checks ON activity_log (service_id, at DESC) WHERE action IN ('run', 'batch', 'pairs');

CREATE OR REPLACE FUNCTION activity_log_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'The activity log can only be added to'; END $$;
CREATE OR REPLACE TRIGGER activity_log_append_only BEFORE UPDATE OR DELETE ON activity_log
  FOR EACH ROW EXECUTE FUNCTION activity_log_is_append_only();
