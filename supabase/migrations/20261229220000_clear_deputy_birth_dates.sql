-- The site never showed deputies' birth dates and has no use for them.
-- The watcher no longer reads them; this clears what older syncs stored.
-- The column and the deputy_details view stay as they are (the view simply
-- returns NULL), so nothing that reads them breaks.
UPDATE deputy_biographies
SET birth_date = NULL
WHERE birth_date IS NOT NULL;
