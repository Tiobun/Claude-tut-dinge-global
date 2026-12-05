-- Padel Fit – D1-Schema (SQLite)
-- Alle Datentabellen sind über user_id an users gebunden (ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,                 -- zufällige ID (base64url)
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pw_hash       TEXT NOT NULL,                    -- PBKDF2-SHA256 (base64url)
  pw_salt       TEXT NOT NULL,                    -- 16 Byte Salt pro User (base64url)
  pw_iter       INTEGER NOT NULL,                 -- Iterationen (>= 100000)
  recovery_hash TEXT NOT NULL,                    -- HMAC des Wiederherstellungs-Codes
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

-- Sessions: gespeichert wird nur der SHA-256-Hash des Cookie-Tokens
CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- Padel-Einträge (Match, Training, freies Spiel). deleted=1 = Löschmarker für die Synchronisierung.
CREATE TABLE IF NOT EXISTS matches (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id          TEXT NOT NULL,
  kind        TEXT NOT NULL,
  date        INTEGER NOT NULL,
  data        TEXT NOT NULL,                      -- validiertes JSON
  updated_at  INTEGER NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_matches_user_updated ON matches(user_id, updated_at);

-- Athletik-Sessions (Trainingsverlauf)
CREATE TABLE IF NOT EXISTS workouts (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id          TEXT NOT NULL,
  date        INTEGER NOT NULL,
  data        TEXT NOT NULL,
  updated_at  INTEGER NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_workouts_user_updated ON workouts(user_id, updated_at);

-- Sonstiger Zustand pro User (letzte Gewichte, eigene Trainingsthemen)
CREATE TABLE IF NOT EXISTS user_state (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data        TEXT NOT NULL,
  updated_at  INTEGER NOT NULL
);
