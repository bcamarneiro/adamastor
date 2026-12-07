-- Missão parlamentar (AMP) é trabalho do deputado em nome do Parlamento: na taxa de presença
-- conta como presença, tal como a Presença Noutro Órgão (que já é 'present').
-- Continua a aparecer como «missão parlamentar» na ficha (status_raw).
CREATE OR REPLACE VIEW deputy_attendance_summary
WITH (security_invoker = true)
AS
SELECT d.id AS deputy_id,
    d.name,
    d.short_name,
    d.legislature,
    p.acronym AS party,
    count(pa.id) AS total_meetings,
    count(CASE WHEN pa.status = 'present' OR COALESCE(pa.status_raw, '') ILIKE '%miss%o parlamentar%' THEN 1 END) AS meetings_present,
    count(CASE WHEN pa.status <> 'present' AND COALESCE(pa.status_raw, '') NOT ILIKE '%miss%o parlamentar%' THEN 1 END) AS meetings_absent,
    round(
        CASE
            WHEN count(pa.id) > 0 THEN
                count(CASE WHEN pa.status = 'present' OR COALESCE(pa.status_raw, '') ILIKE '%miss%o parlamentar%' THEN 1 END)::numeric
                / count(pa.id)::numeric * 100
            ELSE 0
        END, 1) AS attendance_rate
FROM deputies d
    LEFT JOIN plenary_attendance pa ON pa.deputy_id = d.id
    LEFT JOIN plenary_meetings pm ON pa.meeting_id = pm.id
    LEFT JOIN parties p ON d.party_id = p.id
WHERE d.is_active = true AND d.legislature = 17 AND (pm.legislature = 17 OR pm.id IS NULL)
GROUP BY d.id, d.name, d.short_name, d.legislature, p.acronym;

CREATE OR REPLACE FUNCTION recalculate_all_stats()
RETURNS void AS $$
DECLARE
  avg_proposals DECIMAL;
  avg_interventions DECIMAL;
  avg_questions DECIMAL;
BEGIN
  -- Step 1: Update attendance stats from plenary attendance summary (filtered by legislature)
  -- FIX 2026-12-06: o JOIN a deputies referia ds dentro do FROM e o Postgres recusava
  -- (42P01) desde 30/12/2025; o erro era engolido no watcher e as notas pararam.
  UPDATE deputy_stats ds
  SET
    meetings_attended = COALESCE(att.meetings_present, 0),
    meetings_total = COALESCE(att.total_meetings, 0),
    attendance_rate = COALESCE(att.attendance_rate, 0)
  FROM deputy_attendance_summary att
  WHERE att.deputy_id = ds.deputy_id
    AND att.legislature = 17;

  -- Step 2: Calculate averages for work score formula (only current legislature)
  -- UNCHANGED from original
  SELECT
    COALESCE(AVG(ds.proposal_count), 1),
    COALESCE(AVG(ds.intervention_count), 1),
    COALESCE(AVG(ds.question_count), 1)
  INTO avg_proposals, avg_interventions, avg_questions
  FROM deputy_stats ds
  JOIN deputies d ON ds.deputy_id = d.id
  WHERE d.legislature = 17;

  -- Step 3: Calculate work score using the formula (only current legislature)
  -- UNCHANGED from original - uses calculate_work_score() with normalization
  UPDATE deputy_stats ds
  SET
    work_score = calculate_work_score(
      ds.attendance_rate,
      ds.proposal_count,
      avg_proposals,
      ds.intervention_count,
      avg_interventions,
      ds.question_count,
      avg_questions
    ),
    calculated_at = NOW()
  FROM deputies d
  WHERE ds.deputy_id = d.id
    AND d.legislature = 17;

  -- Step 4: Update grades based on work score (only current legislature)
  -- UNCHANGED from original
  UPDATE deputy_stats ds
  SET grade = score_to_grade(ds.work_score)
  FROM deputies d
  WHERE ds.deputy_id = d.id
    AND d.legislature = 17;

  -- Step 5: Update national rankings (only for ACTIVE current legislature deputies)
  -- FIX: Added d.is_active = true filter to exclude inactive/suspended deputies
  WITH ranked AS (
    SELECT ds.deputy_id, ROW_NUMBER() OVER (ORDER BY ds.work_score DESC NULLS LAST) as rank
    FROM deputy_stats ds
    JOIN deputies d ON ds.deputy_id = d.id
    WHERE d.legislature = 17
      AND d.is_active = true  -- FIX: Only rank active deputies
  )
  UPDATE deputy_stats ds
  SET national_rank = r.rank
  FROM ranked r
  WHERE ds.deputy_id = r.deputy_id;

  -- Set NULL rank for inactive deputies (they shouldn't appear in rankings)
  UPDATE deputy_stats ds
  SET national_rank = NULL
  FROM deputies d
  WHERE ds.deputy_id = d.id
    AND d.legislature = 17
    AND d.is_active = false;

  -- Step 6: Update district rankings (only for ACTIVE current legislature deputies)
  -- FIX: Added d.is_active = true filter to exclude inactive/suspended deputies
  WITH district_ranked AS (
    SELECT
      ds.deputy_id,
      ROW_NUMBER() OVER (
        PARTITION BY d.district_id
        ORDER BY ds.work_score DESC NULLS LAST
      ) as rank
    FROM deputy_stats ds
    JOIN deputies d ON ds.deputy_id = d.id
    WHERE d.legislature = 17
      AND d.is_active = true  -- FIX: Only rank active deputies
  )
  UPDATE deputy_stats ds
  SET district_rank = dr.rank
  FROM district_ranked dr
  WHERE ds.deputy_id = dr.deputy_id;

  -- Set NULL rank for inactive deputies (they shouldn't appear in rankings)
  UPDATE deputy_stats ds
  SET district_rank = NULL
  FROM deputies d
  WHERE ds.deputy_id = d.id
    AND d.legislature = 17
    AND d.is_active = false;
END;
$$ LANGUAGE plpgsql
SET search_path = pg_catalog, public  -- Security fix: Set search_path for SECURITY DEFINER
SECURITY DEFINER;

SELECT recalculate_all_stats();
