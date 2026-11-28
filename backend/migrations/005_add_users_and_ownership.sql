-- User accounts, sessions and per-user ownership.
--
-- Existing rows keep user_id = NULL until the first account is created.
-- Registration claims those rows, so the memories already on this device
-- stay with the person who creates the first account.

CREATE TABLE IF NOT EXISTS users (
    id bigserial PRIMARY KEY,
    email varchar NOT NULL,
    name varchar,
    password_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS users_lower_email_idx
    ON users (lower(email));

CREATE TABLE IF NOT EXISTS auth_sessions (
    id bigserial PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx
    ON auth_sessions (user_id);

ALTER TABLE memories
    ADD COLUMN IF NOT EXISTS user_id bigint
    REFERENCES users (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS memories_user_date_idx
    ON memories (user_id, memory_date DESC, id DESC);

ALTER TABLE people
    ADD COLUMN IF NOT EXISTS user_id bigint
    REFERENCES users (id) ON DELETE CASCADE;

-- People are now unique per account, not globally.
DROP INDEX IF EXISTS people_lower_name_idx;

CREATE UNIQUE INDEX IF NOT EXISTS people_user_lower_name_idx
    ON people (user_id, lower(name));

ALTER TABLE tags
    ADD COLUMN IF NOT EXISTS user_id bigint
    REFERENCES users (id) ON DELETE CASCADE;

-- Tags and feelings are unique per account and kind.
DROP INDEX IF EXISTS tags_kind_lower_name_idx;

CREATE UNIQUE INDEX IF NOT EXISTS tags_user_kind_lower_name_idx
    ON tags (user_id, kind, lower(name));
