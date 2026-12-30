-- =============================================================================
-- Approved Diplomas ("Do voto à lei")
-- =============================================================================
-- Migration: 20261229210100_add_diplomas
-- Description:
--   Stores official diplomas approved by the Portuguese Parliament
--   (DiplomasXVII_json.txt), links them to originating initiatives by external
--   id, and provides an aggregated summary RPC so the web app never downloads
--   the full table to compute counts or medians.
--
-- Notes on deduplication:
--   Parliament publishes both the parliamentary-stage record (Decreto da
--   Assembleia da República / Resolução, published in DAR II série A) and the
--   subsequent Diário da República record (Lei / Lei Orgânica / Resolução da
--   Assembleia da República, published in DR I série) as separate entries in
--   the same JSON file. Both are stored for traceability, and the superseded
--   parliamentary record points to its resulting act via
--   `superseded_by_external_id`. Counts and default listings include only
--   canonical acts (`superseded_by_external_id IS NULL`) so nothing is double
--   counted.

-- =============================================================================
-- TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS diplomas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL,
  type_code TEXT,
  -- Full official number including suffix (e.g. "73-A", "19-B", "4-PL")
  number TEXT,
  civil_year INTEGER,
  session INTEGER,
  legislature INTEGER NOT NULL DEFAULT 17,
  title TEXT NOT NULL,
  text_url TEXT,
  observations TEXT,
  -- Diário da República (DR I série) publication
  is_published_dr BOOLEAN NOT NULL DEFAULT false,
  published_at DATE,
  dr_number TEXT,
  dr_type TEXT,
  dr_url TEXT,
  -- Diário da Assembleia da República (DAR II série A) publication
  -- On a DR-published act, propagated from its paired non-rectification Decreto/Resolução
  dar_published_at DATE,
  dar_number TEXT,
  dar_url TEXT,
  -- Paired parliamentary-stage diploma reference (when this row is the DR act)
  decree_external_id TEXT,
  decree_number TEXT,
  decree_year INTEGER,
  -- Canonical activity date for stable chronological ordering (DR date, else DAR date)
  activity_date DATE,
  -- Non-NULL when this parliamentary-stage record was superseded by a promulgated/published
  -- act or a re-approved Decreto. Canonical rows have superseded_by_external_id IS NULL.
  superseded_by_external_id TEXT,
  -- Full chronological list of official publications (DR and/or DAR, incl. rectifications)
  publications JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diplomas_canonical_order
  ON diplomas(legislature, activity_date DESC NULLS LAST, external_id DESC)
  WHERE superseded_by_external_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_diplomas_canonical_filters
  ON diplomas(legislature, type, is_published_dr, civil_year)
  WHERE superseded_by_external_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_diplomas_official_number
  ON diplomas(legislature, type, number, civil_year)
  WHERE number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_diplomas_superseded_by
  ON diplomas(superseded_by_external_id)
  WHERE superseded_by_external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_diplomas_title_search
  ON diplomas USING GIN(title gin_trgm_ops);

COMMENT ON TABLE diplomas IS 'Approved parliamentary diplomas from parlamento.pt (DiplomasXVII_json.txt)';
COMMENT ON COLUMN diplomas.number IS 'Official diploma number including any Numero2 suffix (e.g. 73-A, 19-B, 4-PL)';
COMMENT ON COLUMN diplomas.superseded_by_external_id IS 'External ID of the promulgated/published diploma (or re-approved decree) that superseded this parliamentary-stage record';

CREATE TABLE IF NOT EXISTS diploma_initiatives (
  diploma_id UUID NOT NULL REFERENCES diplomas(id) ON DELETE CASCADE,
  initiative_external_id TEXT NOT NULL,
  initiative_number TEXT,
  initiative_type TEXT,
  initiative_text_url TEXT,
  PRIMARY KEY (diploma_id, initiative_external_id)
);

CREATE INDEX IF NOT EXISTS idx_diploma_initiatives_external_id
  ON diploma_initiatives(initiative_external_id);

COMMENT ON TABLE diploma_initiatives IS 'Links diplomas to originating initiatives by Parliament external_id (IniId), even when the initiative is not yet in the initiatives table';

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE diplomas ENABLE ROW LEVEL SECURITY;
ALTER TABLE diploma_initiatives ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read diplomas" ON diplomas;
CREATE POLICY "Public read diplomas"
  ON diplomas FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role full access diplomas" ON diplomas;
CREATE POLICY "Service role full access diplomas"
  ON diplomas FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read diploma_initiatives" ON diploma_initiatives;
CREATE POLICY "Public read diploma_initiatives"
  ON diploma_initiatives FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role full access diploma_initiatives" ON diploma_initiatives;
CREATE POLICY "Service role full access diploma_initiatives"
  ON diploma_initiatives FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- =============================================================================
-- AGGREGATED SUMMARY RPC (lightweight first-render facts)
-- =============================================================================

CREATE OR REPLACE FUNCTION get_diplomas_summary(p_legislature INTEGER DEFAULT 17)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
WITH canonical AS (
  SELECT
    d.id,
    d.external_id,
    d.type,
    d.type_code,
    d.civil_year,
    d.is_published_dr,
    d.published_at,
    -- Deliberações are internal parliamentary decisions published only in DAR II série A;
    -- they never go to Diário da República and are excluded from DR-pending counts.
    (COALESCE(d.type_code, '') <> 'B' AND d.type <> 'Deliberação') AS goes_to_dr
  FROM diplomas d
  WHERE d.legislature = p_legislature
    AND d.superseded_by_external_id IS NULL
),
raw_counts AS (
  SELECT
    COUNT(*)::INTEGER AS total_raw,
    COUNT(*) FILTER (WHERE superseded_by_external_id IS NOT NULL)::INTEGER AS superseded_count
  FROM diplomas
  WHERE legislature = p_legislature
),
type_breakdown AS (
  SELECT
    type,
    COUNT(*)::INTEGER AS count,
    COUNT(*) FILTER (WHERE is_published_dr)::INTEGER AS published_dr
  FROM canonical
  GROUP BY type
  ORDER BY COUNT(*) DESC, type ASC
),
years AS (
  SELECT DISTINCT civil_year
  FROM canonical
  WHERE civil_year IS NOT NULL
  ORDER BY civil_year DESC
),
vote_to_dr AS (
  SELECT
    c.id,
    (c.published_at - MAX(pv.voted_at))::INTEGER AS days_to_dr
  FROM canonical c
  JOIN diploma_initiatives di ON di.diploma_id = c.id
  JOIN initiatives i ON i.external_id = di.initiative_external_id
  JOIN party_votes pv
    ON pv.initiative_id = i.id
   AND pv.result = 'approved'
   AND pv.voted_at <= c.published_at
  WHERE c.is_published_dr = true
    AND c.published_at IS NOT NULL
  GROUP BY c.id, c.published_at
),
median_stats AS (
  SELECT
    COUNT(*)::INTEGER AS sample_count,
    CASE
      WHEN COUNT(*) > 0 THEN
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY days_to_dr))::NUMERIC)::INTEGER
      ELSE NULL
    END AS median_days
  FROM vote_to_dr
),
sync_info AS (
  SELECT last_synced_at
  FROM sync_state
  WHERE dataset = 'diplomas'
  LIMIT 1
)
SELECT json_build_object(
  'legislature', p_legislature,
  'total_canonical', (SELECT COUNT(*)::INTEGER FROM canonical),
  'total_raw', (SELECT total_raw FROM raw_counts),
  'superseded_count', (SELECT superseded_count FROM raw_counts),
  'published_dr_count', (SELECT COUNT(*)::INTEGER FROM canonical WHERE is_published_dr),
  'not_published_dr_count', (SELECT COUNT(*)::INTEGER FROM canonical WHERE NOT is_published_dr AND goes_to_dr),
  'deliberacoes_count', (SELECT COUNT(*)::INTEGER FROM canonical WHERE NOT goes_to_dr),
  'by_type', COALESCE(
    (SELECT json_agg(json_build_object('type', type, 'count', count, 'published_dr', published_dr)) FROM type_breakdown),
    '[]'::json
  ),
  'available_years', COALESCE(
    (SELECT json_agg(civil_year) FROM years),
    '[]'::json
  ),
  'median_days_vote_to_dr', (SELECT median_days FROM median_stats),
  'median_sample_count', (SELECT sample_count FROM median_stats),
  'last_synced_at', (SELECT last_synced_at FROM sync_info)
);
$$;

GRANT EXECUTE ON FUNCTION get_diplomas_summary(INTEGER) TO anon, authenticated;

COMMENT ON FUNCTION get_diplomas_summary(INTEGER) IS
  'Returns deduplicated counts by type, DR publication totals (excluding internal DAR-only Deliberações from not_published_dr_count), available years, and median days from final approved plenary vote to DR publication for a legislature.';
