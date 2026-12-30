-- Migration: Add theme_items
-- Description: Which themes each initiative, diploma, petition, question to the Government
--              and agenda item belongs to, as computed by the watcher from the published
--              rule in packages/shared/src/themes.ts (official committee or ministry first,
--              title keywords second). Plus views that count and list per theme, so the web
--              app never downloads a table to count it.
--              New objects only; nothing existing is altered or dropped.

-- =============================================================================
-- TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS theme_items (
  item_type TEXT NOT NULL
    CHECK (item_type IN ('initiative', 'diploma', 'petition', 'question', 'agenda')),
  -- The Parliament identifier of the item: initiatives.external_id, diplomas.external_id,
  -- petitions.external_id, government_questions.external_id or agenda_events.external_id.
  external_id TEXT NOT NULL,
  -- A theme id from the published list, or 'outros' when no rule applied.
  theme TEXT NOT NULL,
  -- The committee or member of Government that gave the theme. NULL when only words did.
  official_signal TEXT,
  -- The word or expression of the title that gave or confirmed the theme. NULL when none.
  keyword TEXT,
  legislature INTEGER NOT NULL DEFAULT 17,
  classified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (item_type, external_id, theme)
);

CREATE INDEX IF NOT EXISTS idx_theme_items_theme
  ON theme_items (theme, item_type, legislature);

COMMENT ON TABLE theme_items IS 'Theme of each parliamentary item, from a published rule: official committee or ministry first, title keywords second. One row per item and theme; items with no theme have one row with theme = outros';
COMMENT ON COLUMN theme_items.official_signal IS 'Committee or member of Government that gave the theme; NULL when only title keywords did';
COMMENT ON COLUMN theme_items.keyword IS 'Title word or expression that gave or confirmed the theme; NULL when none';

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE theme_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read theme_items" ON theme_items;
CREATE POLICY "Public read theme_items"
  ON theme_items FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role full access theme_items" ON theme_items;
CREATE POLICY "Service role full access theme_items"
  ON theme_items FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON theme_items TO anon, authenticated;

-- =============================================================================
-- LISTS PER THEME (one row per item and theme; paginate with PostgREST ranges)
-- =============================================================================

CREATE OR REPLACE VIEW theme_initiative_items
WITH (security_invoker = true) AS
SELECT
  t.theme,
  t.legislature,
  i.external_id,
  i.number,
  i.type,
  i.type_desc,
  i.title,
  i.status,
  i.submitted_at,
  EXISTS (SELECT 1 FROM party_votes v WHERE v.initiative_id = i.id) AS has_vote
FROM theme_items t
JOIN initiatives i ON i.external_id = t.external_id
WHERE t.item_type = 'initiative';

-- A vote has the themes of the initiative that was voted.
CREATE OR REPLACE VIEW theme_vote_items
WITH (security_invoker = true) AS
SELECT
  t.theme,
  t.legislature,
  v.external_id,
  v.session_number,
  v.voted_at,
  v.result,
  v.is_unanimous,
  v.parties_favor,
  v.parties_against,
  v.parties_abstain,
  i.external_id AS initiative_external_id,
  i.number AS initiative_number,
  i.type AS initiative_type,
  i.title AS initiative_title
FROM theme_items t
JOIN initiatives i ON i.external_id = t.external_id
JOIN party_votes v ON v.initiative_id = i.id
WHERE t.item_type = 'initiative';

-- Canonical diplomas only, as on /diplomas.
CREATE OR REPLACE VIEW theme_diploma_items
WITH (security_invoker = true) AS
SELECT
  t.theme,
  t.legislature,
  d.external_id,
  d.type,
  d.number,
  d.civil_year,
  d.title,
  d.is_published_dr,
  d.published_at,
  d.dr_url,
  d.activity_date
FROM theme_items t
JOIN diplomas d ON d.external_id = t.external_id
WHERE t.item_type = 'diploma'
  AND d.superseded_by_external_id IS NULL;

-- The petitioner's name is deliberately left out, as on /peticoes.
CREATE OR REPLACE VIEW theme_petition_items
WITH (security_invoker = true) AS
SELECT
  t.theme,
  t.legislature,
  p.external_id,
  p.number,
  p.session,
  p.legislature_roman,
  p.subject,
  p.status,
  p.entered_at,
  p.signatures
FROM theme_items t
JOIN petitions p ON p.external_id = t.external_id
WHERE t.item_type = 'petition';

CREATE OR REPLACE VIEW theme_question_items
WITH (security_invoker = true) AS
SELECT
  t.theme,
  t.legislature,
  q.external_id,
  q.number,
  q.legislature_roman,
  q.session,
  q.subject,
  q.submitted_at,
  q.official_url,
  (
    SELECT ARRAY_AGG(a.entity_name ORDER BY a.addressee_index)
    FROM government_question_addressees a
    WHERE a.question_id = q.id AND a.entity_name IS NOT NULL
  ) AS entity_names
FROM theme_items t
JOIN government_questions q ON q.external_id = t.external_id
WHERE t.item_type = 'question';

CREATE OR REPLACE VIEW theme_agenda_items
WITH (security_invoker = true) AS
SELECT
  t.theme,
  t.legislature,
  e.external_id,
  e.event_date,
  e.start_time,
  e.all_day,
  e.title,
  e.subtitle,
  e.event_type,
  e.committee,
  e.official_url,
  e.plenary_sort,
  e.order_value
FROM theme_items t
JOIN agenda_events e ON e.external_id::TEXT = t.external_id
WHERE t.item_type = 'agenda';

-- =============================================================================
-- COUNTS PER THEME
-- =============================================================================

-- One row per theme and legislature. A kind that was never classified has no rows in any
-- theme, 'outros' included, so the web app can tell "none" from "no data".
CREATE OR REPLACE VIEW theme_counts
WITH (security_invoker = true) AS
WITH kinds AS (
  SELECT theme, legislature, 'initiatives' AS kind, COUNT(*) AS n
  FROM theme_initiative_items GROUP BY theme, legislature
  UNION ALL
  SELECT theme, legislature, 'votes', COUNT(*)
  FROM theme_vote_items GROUP BY theme, legislature
  UNION ALL
  SELECT theme, legislature, 'diplomas', COUNT(*)
  FROM theme_diploma_items WHERE is_published_dr GROUP BY theme, legislature
  UNION ALL
  SELECT theme, legislature, 'petitions', COUNT(*)
  FROM theme_petition_items GROUP BY theme, legislature
  UNION ALL
  SELECT theme, legislature, 'questions', COUNT(*)
  FROM theme_question_items GROUP BY theme, legislature
)
SELECT
  k.theme,
  k.legislature,
  COALESCE(SUM(k.n) FILTER (WHERE k.kind = 'initiatives'), 0)::INTEGER AS initiatives,
  COALESCE(SUM(k.n) FILTER (WHERE k.kind = 'votes'), 0)::INTEGER AS votes,
  COALESCE(SUM(k.n) FILTER (WHERE k.kind = 'diplomas'), 0)::INTEGER AS diplomas,
  COALESCE(SUM(k.n) FILTER (WHERE k.kind = 'petitions'), 0)::INTEGER AS petitions,
  COALESCE(SUM(k.n) FILTER (WHERE k.kind = 'questions'), 0)::INTEGER AS questions,
  (
    SELECT MAX(t.classified_at) FROM theme_items t WHERE t.legislature = k.legislature
  ) AS classified_at
FROM kinds k
GROUP BY k.theme, k.legislature;

GRANT SELECT ON
  theme_initiative_items,
  theme_vote_items,
  theme_diploma_items,
  theme_petition_items,
  theme_question_items,
  theme_agenda_items,
  theme_counts
TO anon, authenticated;

COMMENT ON VIEW theme_counts IS 'Per theme and legislature: initiatives, votes held on them, diplomas published in Diário da República, petitions and questions to the Government. No party breakdown by design';
