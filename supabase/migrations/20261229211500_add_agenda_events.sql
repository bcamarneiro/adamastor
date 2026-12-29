-- =============================================================================
-- Parliamentary Agenda Events
-- =============================================================================
-- Stores upcoming and past parliamentary events from Parliament's official
-- AgendaParlamentar open data file (plenary sessions, committee meetings,
-- subcommittees, working groups, and other institutional events).
-- Past events are preserved across syncs; cancelled future events are pruned
-- by the watcher when a valid non-empty file is synced.

CREATE TABLE IF NOT EXISTS agenda_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id INTEGER UNIQUE NOT NULL,
  event_date DATE NOT NULL,
  end_date DATE,
  start_time TIME,
  end_time TIME,
  all_day BOOLEAN NOT NULL DEFAULT false,
  post_plenary BOOLEAN NOT NULL DEFAULT false,
  title TEXT NOT NULL,
  subtitle TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('plenary', 'committee', 'other')),
  section TEXT,
  section_id INTEGER,
  theme TEXT,
  theme_id INTEGER,
  committee TEXT,
  location TEXT,
  meeting_number TEXT,
  official_url TEXT,
  summary TEXT,
  -- Lightweight excerpt for paginated list queries while keeping full summary searchable.
  summary_excerpt TEXT GENERATED ALWAYS AS (
    CASE
      WHEN summary IS NULL THEN NULL
      WHEN LENGTH(summary) > 320 THEN LEFT(summary, 320) || '…'
      ELSE summary
    END
  ) STORED,
  has_more_summary BOOLEAN GENERATED ALWAYS AS (
    summary IS NOT NULL AND LENGTH(summary) > 320
  ) STORED,
  initiative_external_ids TEXT[] NOT NULL DEFAULT '{}',
  legislature TEXT,
  order_value INTEGER NOT NULL DEFAULT 0,
  -- Enables SQL sorting: plenary first within each day, then by time.
  plenary_sort SMALLINT GENERATED ALWAYS AS (
    CASE WHEN event_type = 'plenary' THEN 0 ELSE 1 END
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for paginated day-by-day queries, filters, and full-summary search
CREATE INDEX IF NOT EXISTS idx_agenda_events_schedule
  ON agenda_events (event_date ASC, plenary_sort ASC, start_time ASC NULLS LAST, order_value ASC, external_id ASC);

CREATE INDEX IF NOT EXISTS idx_agenda_events_type_date
  ON agenda_events (event_type, event_date);

CREATE INDEX IF NOT EXISTS idx_agenda_events_committee
  ON agenda_events (committee)
  WHERE committee IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_agenda_events_title_trgm
  ON agenda_events USING GIN (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_agenda_events_summary_trgm
  ON agenda_events USING GIN (summary gin_trgm_ops);

-- Keep updated_at current whenever a row is updated via upsert or SQL
CREATE OR REPLACE FUNCTION set_agenda_events_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agenda_events_updated_at ON agenda_events;
CREATE TRIGGER trg_agenda_events_updated_at
  BEFORE UPDATE ON agenda_events
  FOR EACH ROW
  EXECUTE FUNCTION set_agenda_events_updated_at();

-- Distinct organs/committees for filter options without scanning the full table in the browser
CREATE OR REPLACE VIEW agenda_committees
WITH (security_invoker = true) AS
SELECT DISTINCT committee
FROM agenda_events
WHERE committee IS NOT NULL AND committee <> ''
ORDER BY committee ASC;

-- =============================================================================
-- Row Level Security
-- =============================================================================
ALTER TABLE agenda_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read agenda_events" ON agenda_events;
CREATE POLICY "Public read agenda_events"
  ON agenda_events FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON agenda_events TO anon, authenticated;
GRANT SELECT ON agenda_committees TO anon, authenticated;

-- =============================================================================
-- Comments
-- =============================================================================
COMMENT ON TABLE agenda_events IS 'Parliamentary agenda events from parlamento.pt AgendaParlamentar open data';
COMMENT ON COLUMN agenda_events.external_id IS 'Official Parliament agenda event Id';
COMMENT ON COLUMN agenda_events.event_date IS 'Event start date in Europe/Lisbon local date';
COMMENT ON COLUMN agenda_events.start_time IS 'Event start time in Europe/Lisbon local time (NULL when unscheduled)';
COMMENT ON COLUMN agenda_events.end_time IS 'Event end time in Europe/Lisbon local time (23:59:00 is treated as open-ended)';
COMMENT ON COLUMN agenda_events.event_type IS 'Normalized category from Parliament ThemeId/SectionId: plenary, committee, other';
COMMENT ON COLUMN agenda_events.summary IS 'Full plain-text order of the day for institutional themes only (NULL for non-institutional themes)';
COMMENT ON COLUMN agenda_events.summary_excerpt IS 'Generated 320-character excerpt for lightweight paginated list queries';
COMMENT ON COLUMN agenda_events.has_more_summary IS 'True when full summary exceeds summary_excerpt and can be fetched on demand';
COMMENT ON COLUMN agenda_events.initiative_external_ids IS 'Parliament initiative BIDs (initiatives.external_id) referenced in institutional agenda text';
COMMENT ON VIEW agenda_committees IS 'Distinct committee and organ names present in agenda_events (SECURITY INVOKER)';
