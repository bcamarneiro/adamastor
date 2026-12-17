-- «Ausência em Missão Parlamentar (AMP)» is an authorised absence, not an unjustified one.
-- The watcher classifier was fixed (apps/watcher/src/scrapers/attendance-status.ts); this
-- reclassifies rows scraped before the fix. Idempotent.
UPDATE plenary_attendance
SET status = 'absent_justified'
WHERE status = 'absent_unjustified'
  AND status_raw ILIKE '%miss%o parlamentar%';
