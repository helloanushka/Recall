-- Indexes that match how Recall actually queries the data.
--
-- The Home feed orders by memory_date DESC, id DESC.
-- Photo lookups filter by memory_id.

CREATE INDEX IF NOT EXISTS memories_memory_date_idx
    ON memories (memory_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS memory_photos_memory_id_idx
    ON memory_photos (memory_id);
