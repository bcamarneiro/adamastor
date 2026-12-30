-- =============================================================================
-- Decree processes ("Depois da votação")
-- =============================================================================
-- Migration: 20261230120000_add_decree_processes
-- Description:
--   What happened to each Decreto da Assembleia da República after Parliament
--   approved it: sent for promulgation, promulgated, vetoed, re-examined,
--   confirmed, countersigned, published as law. Derived by the watcher from the
--   IniEventos of the initiatives dataset (IniciativasXVII_json.txt); nothing
--   here is inferred beyond what that file states.
--
--   One row per decree, never per initiative: one initiative can produce
--   several decrees with different outcomes, and a decree approved again after
--   a veto is a new decree with its own number (linked through
--   previous_decree_key / next_decree_key).
--
--   Adds only new objects. No existing table, view or function is changed.

CREATE TABLE IF NOT EXISTS decree_processes (
  -- diplomas.external_id of the decree (TextosAprovados of the "Decreto
  -- (Publicação)" event). When the file gives no text id, "evento-<OevId>".
  decree_key TEXT PRIMARY KEY,
  -- NULL when the file does not identify the decree's record.
  decree_external_id TEXT,
  legislature INTEGER NOT NULL DEFAULT 17,
  -- Official decree number and title, read from the diplomas dataset.
  decree_number TEXT,
  title TEXT,
  -- 2 when published by the phase "Decreto (2ª versão) (Publicação)".
  version INTEGER NOT NULL DEFAULT 1,
  previous_decree_key TEXT,
  next_decree_key TEXT,
  -- diplomas.external_id of the law (TextosAprovados of "Lei (Publicação DR)").
  law_external_id TEXT,
  -- Parliament IniId of every initiative whose events carry this decree.
  initiative_external_ids TEXT[] NOT NULL DEFAULT '{}',
  -- diplomas.external_id of every record in the same chain (this decree, its
  -- other version and the resulting law), so one lookup returns the chain.
  related_diploma_external_ids TEXT[] NOT NULL DEFAULT '{}',
  -- Dated steps in order: [{kind, code, phase, date, vote_result, court_ruling, url}]
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_vetoed BOOLEAN NOT NULL DEFAULT false,
  is_promulgated BOOLEAN NOT NULL DEFAULT false,
  -- Sent for promulgation, with no promulgation, veto or publication as law
  -- recorded after that, and not replaced by a new version.
  is_awaiting_promulgation BOOLEAN NOT NULL DEFAULT false,
  -- Vetoed, and the vote of the phase "Confirmação do decreto" was approved.
  is_confirmed_after_veto BOOLEAN NOT NULL DEFAULT false,
  first_step_at DATE,
  last_step_at DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_decree_processes_order
  ON decree_processes(legislature, last_step_at DESC NULLS LAST, decree_key DESC);

CREATE INDEX IF NOT EXISTS idx_decree_processes_initiatives
  ON decree_processes USING GIN(initiative_external_ids);

CREATE INDEX IF NOT EXISTS idx_decree_processes_related_diplomas
  ON decree_processes USING GIN(related_diploma_external_ids);

COMMENT ON TABLE decree_processes IS 'Post-approval steps of each Decreto da Assembleia da República, derived from IniEventos of the initiatives dataset (parlamento.pt)';
COMMENT ON COLUMN decree_processes.decree_key IS 'diplomas.external_id of the decree, or evento-<OevId> when the file gives no text id';
COMMENT ON COLUMN decree_processes.steps IS 'Ordered dated steps as published: kind, CodigoFase, Fase, date, vote result, Constitutional Court ruling named in the event, DAR page';
COMMENT ON COLUMN decree_processes.is_awaiting_promulgation IS 'Sent for promulgation with no promulgation, veto or publication as law recorded afterwards';

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE decree_processes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read decree_processes" ON decree_processes;
CREATE POLICY "Public read decree_processes"
  ON decree_processes FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role full access decree_processes" ON decree_processes;
CREATE POLICY "Service role full access decree_processes"
  ON decree_processes FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- =============================================================================
-- AGGREGATED SUMMARY RPC (counts of decrees, never per party or per author)
-- =============================================================================

CREATE OR REPLACE FUNCTION get_decree_processes_summary(p_legislature INTEGER DEFAULT 17)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
WITH rows AS (
  SELECT *
  FROM decree_processes
  WHERE legislature = p_legislature
),
sync_info AS (
  SELECT last_synced_at
  FROM sync_state
  WHERE dataset = 'iniciativas'
  LIMIT 1
)
SELECT json_build_object(
  'legislature', p_legislature,
  'total_decrees', (SELECT COUNT(*)::INTEGER FROM rows),
  'sent_count', (SELECT COUNT(*)::INTEGER FROM rows WHERE steps @> '[{"kind":"sent"}]'::jsonb),
  'promulgated_count', (SELECT COUNT(*)::INTEGER FROM rows WHERE is_promulgated),
  'vetoed_count', (SELECT COUNT(*)::INTEGER FROM rows WHERE is_vetoed),
  'awaiting_promulgation_count', (SELECT COUNT(*)::INTEGER FROM rows WHERE is_awaiting_promulgation),
  'confirmed_after_veto_count', (SELECT COUNT(*)::INTEGER FROM rows WHERE is_confirmed_after_veto),
  'unidentified_count', (SELECT COUNT(*)::INTEGER FROM rows WHERE decree_external_id IS NULL),
  'last_synced_at', (SELECT last_synced_at FROM sync_info)
);
$$;

GRANT EXECUTE ON FUNCTION get_decree_processes_summary(INTEGER) TO anon, authenticated;

COMMENT ON FUNCTION get_decree_processes_summary(INTEGER) IS
  'Counts of decrees by post-approval step for a legislature (sent, promulgated, vetoed, awaiting promulgation, confirmed after veto), with the date of the last initiatives sync.';
