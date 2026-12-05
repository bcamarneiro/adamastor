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

SELECT recalculate_all_stats();
