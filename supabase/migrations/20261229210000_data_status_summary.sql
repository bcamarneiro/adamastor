-- ===================
-- Data Status Summary View
-- ===================
-- Migration: 20261229210000_data_status_summary
-- Description: Single-row aggregated counts and data gaps for the public /dados page.
-- Uses SECURITY INVOKER so existing table RLS policies apply.
-- Never exposes legacy work_score, grade, or rank columns.

CREATE OR REPLACE VIEW data_status_summary
WITH (security_invoker = true)
AS
SELECT
  -- Current legislature (XVII = 17) entity counts
  (SELECT COUNT(*) FROM deputies WHERE is_active = true AND legislature = 17)::INTEGER
    AS active_deputies_total,
  (SELECT COUNT(*) FROM deputies WHERE legislature = 17)::INTEGER
    AS deputies_total,
  (SELECT COUNT(*) FROM parties)::INTEGER
    AS parties_total,
  (SELECT COUNT(*) FROM districts)::INTEGER
    AS districts_total,
  (SELECT COUNT(*) FROM initiatives)::INTEGER
    AS initiatives_total,
  (SELECT COUNT(*) FROM party_votes)::INTEGER
    AS party_votes_total,
  (SELECT COUNT(*) FROM plenary_meetings WHERE legislature = 17)::INTEGER
    AS plenary_meetings_total,
  (
    SELECT COUNT(*)
    FROM plenary_attendance pa
    JOIN plenary_meetings pm ON pm.id = pa.meeting_id
    WHERE pm.legislature = 17
  )::INTEGER
    AS plenary_attendance_total,
  (
    SELECT COUNT(*)
    FROM deputy_biographies bio
    JOIN deputies d ON d.id = bio.deputy_id
    WHERE d.is_active = true AND d.legislature = 17
  )::INTEGER
    AS deputy_biographies_total,
  (
    SELECT COUNT(*)
    FROM deputy_roles dr
    JOIN deputies d ON d.id = dr.deputy_id
    WHERE d.legislature = 17
  )::INTEGER
    AS deputy_roles_total,
  (
    SELECT COUNT(*)
    FROM deputy_party_history dph
    JOIN deputies d ON d.id = dph.deputy_id
    WHERE d.legislature = 17
  )::INTEGER
    AS deputy_party_history_total,
  (
    SELECT COUNT(*)
    FROM deputy_status_history dsh
    JOIN deputies d ON d.id = dsh.deputy_id
    WHERE d.legislature = 17
  )::INTEGER
    AS deputy_status_history_total,

  -- Freshness timestamps for scraped tables
  (
    SELECT MAX(pa.created_at)
    FROM plenary_attendance pa
    JOIN plenary_meetings pm ON pm.id = pa.meeting_id
    WHERE pm.legislature = 17
  )
    AS latest_attendance_at,
  (
    SELECT MAX(bio.scraped_at)
    FROM deputy_biographies bio
    JOIN deputies d ON d.id = bio.deputy_id
    WHERE d.legislature = 17
  )
    AS latest_biography_at,

  -- Counted gaps ("O que falta")
  (
    SELECT COUNT(*)
    FROM deputies d
    WHERE d.is_active = true
      AND d.legislature = 17
      AND (d.photo_url IS NULL OR btrim(d.photo_url) = '')
  )::INTEGER
    AS deputies_without_photo,
  (
    SELECT COUNT(*)
    FROM deputies d
    LEFT JOIN deputy_biographies bio ON bio.deputy_id = d.id
    WHERE d.is_active = true
      AND d.legislature = 17
      AND bio.deputy_id IS NULL
  )::INTEGER
    AS deputies_without_biography,
  (
    SELECT COUNT(*)
    FROM deputies d
    WHERE d.is_active = true
      AND d.legislature = 17
      AND NOT EXISTS (
        SELECT 1
        FROM plenary_attendance pa
        JOIN plenary_meetings pm ON pm.id = pa.meeting_id
        WHERE pa.deputy_id = d.id
          AND pm.legislature = 17
      )
  )::INTEGER
    AS deputies_without_attendance,
  (
    SELECT COUNT(*)
    FROM initiatives i
    WHERE NOT EXISTS (
      SELECT 1
      FROM party_votes pv
      WHERE pv.initiative_id = i.id
    )
  )::INTEGER
    AS initiatives_without_votes,
  (
    SELECT COUNT(*)
    FROM party_votes pv
    WHERE COALESCE(pv.is_unanimous, false) = false
      AND COALESCE(pv.result, '') NOT ILIKE '%unanim%'
      AND COALESCE(array_length(pv.parties_favor, 1), 0) = 0
      AND COALESCE(array_length(pv.parties_against, 1), 0) = 0
      AND COALESCE(array_length(pv.parties_abstain, 1), 0) = 0
  )::INTEGER
    AS votes_without_party_detail;

GRANT SELECT ON data_status_summary TO anon, authenticated;

COMMENT ON VIEW data_status_summary IS
  'Single-row aggregated record counts and data gaps for the public /dados page (XVII legislature).';
