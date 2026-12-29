-- ===================
-- Backfill XVII Legislature on Initiatives
-- ===================
-- Migration: 20261229193000_fix_initiatives_legislature_17
-- Description: Reclassify XVII Legislature initiatives that remained at legislature = 16
--
-- Background (verified read-only against production):
--   - 808 initiatives with submitted_at >= '2025-06-03' (start of the XVII Legislature)
--     still carry legislature = 16 because they were inserted before the column default
--     changed to 17 and the watcher upsert did not include the legislature column.
--   - 632 of those 808 initiatives have recorded party_votes.
--   - Before backfill: 1719 initiatives with legislature = 17.
--   - After backfill: 2527 initiatives with legislature = 17 (1719 + 808).
--
-- Idempotent: running this migration more than once updates 0 rows on subsequent runs.

UPDATE initiatives
SET
  legislature = 17,
  updated_at = NOW()
WHERE legislature = 16
  AND submitted_at >= '2025-06-03';
