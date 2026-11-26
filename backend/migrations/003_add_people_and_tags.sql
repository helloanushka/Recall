-- People, feelings and tags.
--
-- people        one row per person, shared across memories.
-- memory_people links a memory to the people in it.
-- tags          one row per label. kind = 'tag' or 'feeling'.
-- memory_tags   links a memory to its tags and feelings.
--
-- Deleting a memory removes its links automatically (ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS people (
    id bigserial PRIMARY KEY,
    name varchar NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS people_lower_name_idx
    ON people (lower(name));

CREATE TABLE IF NOT EXISTS memory_people (
    memory_id bigint NOT NULL REFERENCES memories (id) ON DELETE CASCADE,
    person_id bigint NOT NULL REFERENCES people (id) ON DELETE CASCADE,
    PRIMARY KEY (memory_id, person_id)
);

CREATE INDEX IF NOT EXISTS memory_people_person_id_idx
    ON memory_people (person_id);

CREATE TABLE IF NOT EXISTS tags (
    id bigserial PRIMARY KEY,
    name varchar NOT NULL,
    kind varchar NOT NULL DEFAULT 'tag',
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT tags_kind_check CHECK (kind IN ('tag', 'feeling'))
);

CREATE UNIQUE INDEX IF NOT EXISTS tags_kind_lower_name_idx
    ON tags (kind, lower(name));

CREATE TABLE IF NOT EXISTS memory_tags (
    memory_id bigint NOT NULL REFERENCES memories (id) ON DELETE CASCADE,
    tag_id bigint NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    PRIMARY KEY (memory_id, tag_id)
);

CREATE INDEX IF NOT EXISTS memory_tags_tag_id_idx
    ON memory_tags (tag_id);
