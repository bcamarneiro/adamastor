-- =============================================================================
-- Parliamentary Agenda Events
-- =============================================================================
-- Stores upcoming and past parliamentary events from Parliament's official
-- AgendaParlamentar open data file (plenary sessions, committee meetings,
-- subcommittees, working groups, and other scheduled events).
-- Past events are preserved across syncs via idempotent upserts on external_id.

CREATE TABLE agenda_events (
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

-- Indexes for paginated day-by-day queries, filters, and search
CREATE INDEX idx_agenda_events_schedule
  ON agenda_events (event_date ASC, plenary_sort ASC, start_time ASC NULLS LAST, order_value ASC, external_id ASC);

CREATE INDEX idx_agenda_events_type_date
  ON agenda_events (event_type, event_date);

CREATE INDEX idx_agenda_events_committee
  ON agenda_events (committee)
  WHERE committee IS NOT NULL;

CREATE INDEX idx_agenda_events_title_trgm
  ON agenda_events USING GIN (title gin_trgm_ops);

CREATE INDEX idx_agenda_events_summary_trgm
  ON agenda_events USING GIN (summary gin_trgm_ops);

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
COMMENT ON COLUMN agenda_events.end_time IS 'Event end time in Europe/Lisbon local time (23:59:00 is used by Parliament as open-ended)';
COMMENT ON COLUMN agenda_events.event_type IS 'Normalized category from Parliament ThemeId/SectionId: plenary, committee, other';
COMMENT ON COLUMN agenda_events.initiative_external_ids IS 'Parliament initiative BIDs (initiatives.external_id) referenced in the agenda text';
COMMENT ON VIEW agenda_committees IS 'Distinct committee and organ names present in agenda_events (SECURITY INVOKER)';
