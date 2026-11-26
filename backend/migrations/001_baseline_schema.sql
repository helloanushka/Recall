-- Recall baseline schema.
--
-- This file describes the tables Recall already uses.
-- Every statement is idempotent, so running it against the existing database
-- is safe and changes nothing.

CREATE TABLE IF NOT EXISTS memories (
    id bigserial PRIMARY KEY,
    title varchar NOT NULL,
    story text,
    memory_date date NOT NULL,
    location text,
    created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS memory_photos (
    id bigserial PRIMARY KEY,
    memory_id bigint NOT NULL REFERENCES memories (id) ON DELETE CASCADE,
    s3_key text NOT NULL UNIQUE,
    file_name text,
    content_type varchar NOT NULL,
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT CURRENT_TIMESTAMP
);
