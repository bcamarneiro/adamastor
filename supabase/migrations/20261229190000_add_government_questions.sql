-- ===================
-- Government Questions (Perguntas ao Governo)
-- ===================
-- Migration: 20261229190000_add_government_questions
-- Description: Store written parliamentary questions (Tipo = 'Pergunta') sent to
--              the Government, their authors, and each addressee with sent,
--              extended, and answered dates, plus read-only summary RPC and
--              lightweight paginated list view. New objects only; nothing altered or dropped.

-- Questions sent to the Government (Tipo = 'Pergunta' from Requerimentos open data)
CREATE TABLE IF NOT EXISTS government_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT NOT NULL UNIQUE,
  number TEXT NOT NULL,
  legislature INTEGER NOT NULL DEFAULT 17,
  legislature_roman TEXT NOT NULL DEFAULT 'XVII',
  session INTEGER,
  question_type TEXT NOT NULL,
  req_type TEXT,
  subject TEXT NOT NULL,
  submitted_at DATE,
  sent_at DATE,
  document_url TEXT,
  official_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Authors of each question, preserving official author ordering and parliamentary group
CREATE TABLE IF NOT EXISTS government_question_authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES government_questions(id) ON DELETE CASCADE,
  deputy_id UUID REFERENCES deputies(id) ON DELETE SET NULL,
  cadastro_id INTEGER NOT NULL,
  author_name TEXT NOT NULL,
  party_acronym TEXT NOT NULL,
  author_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (question_id, cadastro_id)
);

-- Addressees (ministries/entities) of each question with deadline and answer dates
CREATE TABLE IF NOT EXISTS government_question_addressees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES government_questions(id) ON DELETE CASCADE,
  addressee_index INTEGER NOT NULL,
  entity_name TEXT,
  sent_at DATE,
  is_extended BOOLEAN NOT NULL DEFAULT false,
  extended_at DATE,
  extension_days INTEGER,
  is_resent BOOLEAN NOT NULL DEFAULT false,
  resent_at DATE,
  is_returned BOOLEAN NOT NULL DEFAULT false,
  is_withdrawn BOOLEAN NOT NULL DEFAULT false,
  answered_at DATE,
  answer_entity TEXT,
  answer_url TEXT,
  answer_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (question_id, addressee_index)
);

-- Indexes for filtering, deputy lookups, and ordering
CREATE INDEX IF NOT EXISTS idx_gov_questions_legislature_sent
  ON government_questions(legislature, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_gov_question_authors_question
  ON government_question_authors(question_id);

CREATE INDEX IF NOT EXISTS idx_gov_question_authors_question_order
  ON government_question_authors(question_id, author_order, cadastro_id);

CREATE INDEX IF NOT EXISTS idx_gov_question_authors_deputy
  ON government_question_authors(deputy_id);

CREATE INDEX IF NOT EXISTS idx_gov_question_authors_party
  ON government_question_authors(party_acronym);

CREATE INDEX IF NOT EXISTS idx_gov_question_addressees_question
  ON government_question_addressees(question_id);

CREATE INDEX IF NOT EXISTS idx_gov_question_addressees_entity
  ON government_question_addressees(entity_name);

CREATE INDEX IF NOT EXISTS idx_gov_question_addressees_sent
  ON government_question_addressees(sent_at DESC);

-- ===================
-- Row Level Security (public read, service role writes)
-- ===================
ALTER TABLE government_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE government_question_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE government_question_addressees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read government_questions"
  ON government_questions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read government_question_authors"
  ON government_question_authors FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read government_question_addressees"
  ON government_question_addressees FOR SELECT
  TO anon, authenticated
  USING (true);

-- ===================
-- Shared counting rules in SQL (mirrors packages/shared/src/government-questions.ts)
-- ===================

-- Reply deadline for a question addressee:
-- Base: sent_at + 30 days.
-- Extended: GREATEST(sent_at + 30, extended_at + COALESCE(positive extension_days, 30)),
-- or sent_at + 30 + COALESCE(positive extension_days, 30) when extended_at is null.
CREATE OR REPLACE FUNCTION government_question_deadline(
  p_sent_at DATE,
  p_is_extended BOOLEAN,
  p_extended_at DATE,
  p_extension_days INTEGER
)
RETURNS DATE
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_sent_at IS NULL THEN NULL
    WHEN NOT COALESCE(p_is_extended, false) THEN (p_sent_at + 30)
    WHEN p_extended_at IS NOT NULL THEN GREATEST(
      (p_sent_at + 30),
      (
        p_extended_at + CASE
          WHEN p_extension_days IS NOT NULL AND p_extension_days > 0 THEN p_extension_days
          ELSE 30
        END
      )
    )
    ELSE (
      p_sent_at + 30 + CASE
        WHEN p_extension_days IS NOT NULL AND p_extension_days > 0 THEN p_extension_days
        ELSE 30
      END
    )
  END;
$$;

GRANT EXECUTE ON FUNCTION government_question_deadline(DATE, BOOLEAN, DATE, INTEGER)
  TO anon, authenticated;

-- Aggregated totals, per-entity summary, and distinct-question per-group counts.
-- Keeps the first render of /perguntas to a single compact JSONB payload.
CREATE OR REPLACE FUNCTION get_government_questions_summary(
  p_legislature INTEGER DEFAULT 17,
  p_as_of DATE DEFAULT (NOW() AT TIME ZONE 'UTC')::DATE
)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH classified AS (
    SELECT
      a.question_id,
      NULLIF(BTRIM(a.entity_name), '') AS entity_name,
      a.sent_at,
      a.answered_at,
      q.submitted_at,
      CASE
        WHEN a.is_withdrawn THEN 'withdrawn'
        WHEN a.is_returned THEN 'returned'
        WHEN a.sent_at IS NULL THEN 'unsent'
        WHEN a.answered_at IS NOT NULL THEN 'answered'
        WHEN p_as_of > government_question_deadline(
          a.sent_at,
          a.is_extended,
          a.extended_at,
          a.extension_days
        ) THEN 'overdue'
        ELSE 'awaiting'
      END AS status,
      CASE
        WHEN NOT a.is_withdrawn
          AND NOT a.is_returned
          AND a.sent_at IS NOT NULL
          AND a.answered_at IS NOT NULL
          AND (a.answered_at - a.sent_at) >= 0
        THEN (a.answered_at - a.sent_at)::DOUBLE PRECISION
        ELSE NULL
      END AS answer_days
    FROM government_question_addressees a
    INNER JOIN government_questions q ON q.id = a.question_id
    WHERE q.legislature = p_legislature
      AND q.question_type = 'Pergunta'
  ),
  totals AS (
    SELECT
      COUNT(*) FILTER (WHERE status IN ('answered', 'awaiting', 'overdue'))::INTEGER AS sent,
      COUNT(*) FILTER (WHERE status = 'answered')::INTEGER AS answered,
      COUNT(*) FILTER (WHERE status = 'awaiting')::INTEGER AS awaiting,
      COUNT(*) FILTER (WHERE status = 'overdue')::INTEGER AS overdue,
      COUNT(*) FILTER (WHERE status = 'withdrawn')::INTEGER AS excluded_withdrawn,
      COUNT(*) FILTER (WHERE status = 'returned')::INTEGER AS excluded_returned,
      COUNT(*) FILTER (WHERE status = 'unsent')::INTEGER AS excluded_unsent,
      PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY answer_days)
        FILTER (WHERE status = 'answered' AND answer_days IS NOT NULL) AS median_answer_days,
      COUNT(*) FILTER (
        WHERE status IN ('answered', 'awaiting', 'overdue') AND entity_name IS NULL
      )::INTEGER AS unattributed_entity_count,
      MAX(GREATEST(answered_at, sent_at, submitted_at)) AS latest_record_date
    FROM classified
  ),
  by_ministry AS (
    SELECT
      entity_name,
      COUNT(*)::INTEGER AS sent,
      COUNT(*) FILTER (WHERE status = 'answered')::INTEGER AS answered,
      COUNT(*) FILTER (WHERE status = 'awaiting')::INTEGER AS awaiting,
      COUNT(*) FILTER (WHERE status = 'overdue')::INTEGER AS overdue,
      PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY answer_days)
        FILTER (WHERE status = 'answered' AND answer_days IS NOT NULL) AS median_answer_days
    FROM classified
    WHERE status IN ('answered', 'awaiting', 'overdue')
      AND entity_name IS NOT NULL
    GROUP BY entity_name
    ORDER BY entity_name
  ),
  counted_questions AS (
    SELECT DISTINCT question_id
    FROM classified
    WHERE status IN ('answered', 'awaiting', 'overdue')
  ),
  by_group AS (
    SELECT
      NULLIF(BTRIM(au.party_acronym), '') AS party_group,
      COUNT(DISTINCT au.question_id)::INTEGER AS questions
    FROM government_question_authors au
    INNER JOIN counted_questions cq ON cq.question_id = au.question_id
    WHERE NULLIF(BTRIM(au.party_acronym), '') IS NOT NULL
    GROUP BY NULLIF(BTRIM(au.party_acronym), '')
    ORDER BY NULLIF(BTRIM(au.party_acronym), '')
  )
  SELECT jsonb_build_object(
    'totals', (
      SELECT jsonb_build_object(
        'sent', COALESCE(sent, 0),
        'answered', COALESCE(answered, 0),
        'awaiting', COALESCE(awaiting, 0),
        'overdue', COALESCE(overdue, 0),
        'excludedWithdrawn', COALESCE(excluded_withdrawn, 0),
        'excludedReturned', COALESCE(excluded_returned, 0),
        'excludedUnsent', COALESCE(excluded_unsent, 0),
        'medianAnswerDays', median_answer_days
      )
      FROM totals
    ),
    'byMinistry', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'entityName', entity_name,
            'sent', sent,
            'answered', answered,
            'awaiting', awaiting,
            'overdue', overdue,
            'medianAnswerDays', median_answer_days
          )
          ORDER BY entity_name
        )
        FROM by_ministry
      ),
      '[]'::JSONB
    ),
    'byGroup', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'group', party_group,
            'questions', questions
          )
          ORDER BY party_group
        )
        FROM by_group
      ),
      '[]'::JSONB
    ),
    'unattributedEntityCount', (SELECT COALESCE(unattributed_entity_count, 0) FROM totals),
    'latestRecordDate', (SELECT to_char(latest_record_date, 'YYYY-MM-DD') FROM totals)
  );
$$;

GRANT EXECUTE ON FUNCTION get_government_questions_summary(INTEGER, DATE)
  TO anon, authenticated;

-- Lightweight view for paginated /perguntas list queries:
-- Only counted addressees (Tipo = 'Pergunta', not withdrawn/returned, sent_at present),
-- carrying only first author name, author count, and distinct parliamentary groups
-- instead of embedding every author row. `search_text` is filterable server-side
-- without needing to be selected in the response payload.
CREATE OR REPLACE VIEW government_question_list_items
WITH (security_invoker = true)
AS
SELECT
  a.id,
  a.question_id,
  q.external_id,
  q.number,
  q.legislature,
  q.legislature_roman,
  q.session,
  q.subject,
  q.submitted_at,
  q.document_url,
  q.official_url,
  a.addressee_index,
  a.entity_name,
  a.sent_at,
  a.is_extended,
  a.extended_at,
  a.extension_days,
  a.answered_at,
  a.answer_entity,
  a.answer_url,
  government_question_deadline(
    a.sent_at,
    a.is_extended,
    a.extended_at,
    a.extension_days
  ) AS deadline_date,
  aut.first_author_name,
  aut.first_author_group,
  COALESCE(aut.author_count, 0) AS author_count,
  COALESCE(aut.author_groups, ARRAY[]::TEXT[]) AS author_groups,
  CONCAT_WS(
    ' ',
    q.subject,
    q.number,
    a.entity_name,
    aut.authors_search_text
  ) AS search_text
FROM government_question_addressees a
INNER JOIN government_questions q ON q.id = a.question_id
LEFT JOIN LATERAL (
  SELECT
    (ARRAY_AGG(au.author_name ORDER BY au.author_order, au.cadastro_id))[1] AS first_author_name,
    (ARRAY_AGG(au.party_acronym ORDER BY au.author_order, au.cadastro_id))[1] AS first_author_group,
    COUNT(*)::INTEGER AS author_count,
    ARRAY_AGG(
      DISTINCT NULLIF(BTRIM(au.party_acronym), '')
      ORDER BY NULLIF(BTRIM(au.party_acronym), '')
    ) FILTER (WHERE NULLIF(BTRIM(au.party_acronym), '') IS NOT NULL) AS author_groups,
    STRING_AGG(
      CONCAT_WS(' ', au.author_name, au.party_acronym),
      ' '
      ORDER BY au.author_order, au.cadastro_id
    ) AS authors_search_text
  FROM government_question_authors au
  WHERE au.question_id = q.id
) aut ON true
WHERE q.question_type = 'Pergunta'
  AND NOT a.is_withdrawn
  AND NOT a.is_returned
  AND a.sent_at IS NOT NULL;

GRANT SELECT ON government_question_list_items TO anon, authenticated;

-- Comments
COMMENT ON TABLE government_questions IS 'Written parliamentary questions to the Government (Tipo = Pergunta) from parlamento.pt open data';
COMMENT ON TABLE government_question_authors IS 'Authors listed by parlamento.pt for each government question, linked to deputies when matched';
COMMENT ON TABLE government_question_addressees IS 'Per-addressee delivery, extension, withdrawal/return, and answer tracking for each government question';
COMMENT ON FUNCTION government_question_deadline(DATE, BOOLEAN, DATE, INTEGER) IS 'Reply deadline matching packages/shared/src/government-questions.ts';
COMMENT ON FUNCTION get_government_questions_summary(INTEGER, DATE) IS 'Aggregated totals, per-entity summary, and distinct-question per-group counts for /perguntas';
COMMENT ON VIEW government_question_list_items IS 'Paginated lightweight listing view for /perguntas with SECURITY INVOKER';
