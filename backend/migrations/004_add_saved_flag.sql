-- Saved memories ("the moments you want to keep close").
--
-- A single flag on the memory is enough for V1 and keeps Saved in sync
-- everywhere without a separate join table.

ALTER TABLE memories
    ADD COLUMN IF NOT EXISTS is_saved boolean NOT NULL DEFAULT false;

-- Partial index: only saved rows are ever looked up this way.
CREATE INDEX IF NOT EXISTS memories_saved_idx
    ON memories (memory_date DESC, id DESC)
    WHERE is_saved;
