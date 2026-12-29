-- =============================================================================
-- Petitions Tables
-- =============================================================================
-- Migration: 20261229190300_add_petitions
-- Description: Store public Parliament petitions and their committee steps.
--              New tables only; nothing existing is altered or dropped.
--              Author names are never indexed for search.

CREATE TABLE petitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE NOT NULL,
  number TEXT NOT NULL,
  session TEXT,
  legislature INTEGER NOT NULL DEFAULT 17,
  legislature_roman TEXT NOT NULL DEFAULT 'XVII',
  subject TEXT NOT NULL,
  author TEXT,
  status TEXT NOT NULL,
  entered_at DATE,
  signatures INTEGER,
  initial_signatures INTEGER,
  text_url TEXT,
  debate_at DATE,
  archived_at DATE,
  originated_initiative_external_ids TEXT[] NOT NULL DEFAULT '{}',
  observations TEXT,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_petitions_legislature ON petitions(legislature);
CREATE INDEX idx_petitions_status ON petitions(status);
CREATE INDEX idx_petitions_entered_at ON petitions(entered_at DESC);
CREATE INDEX idx_petitions_subject_search ON petitions USING GIN(subject gin_trgm_ops);

COMMENT ON TABLE petitions IS 'Public petitions submitted to the Portuguese Parliament (Assembleia da Republica)';
COMMENT ON COLUMN petitions.external_id IS 'Parliament PetId identifier';
COMMENT ON COLUMN petitions.author IS 'Petitioner as published by Parliament; displayed on the petition detail page only and never searchable';
COMMENT ON COLUMN petitions.originated_initiative_external_ids IS 'Parliament IniId values from Iniciativasoriginadas';

CREATE TABLE petition_committee_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  petition_id UUID NOT NULL REFERENCES petitions(id) ON DELETE CASCADE,
  committee_external_id TEXT NOT NULL,
  committee_name TEXT NOT NULL,
  committee_number TEXT,
  step_order INTEGER NOT NULL DEFAULT 0,
  status TEXT,
  referred_at DATE,
  admitted_at DATE,
  reopened_at DATE,
  sent_to_par_at DATE,
  archived_at DATE,
  hearings JSONB NOT NULL DEFAULT '[]'::jsonb,
  final_reports JSONB NOT NULL DEFAULT '[]'::jsonb,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (petition_id, committee_external_id, step_order)
);

CREATE INDEX idx_petition_committee_steps_petition ON petition_committee_steps(petition_id);

COMMENT ON TABLE petition_committee_steps IS 'Committee appraisal steps, hearings, and final reports for each petition';

-- =============================================================================
-- Row Level Security
-- =============================================================================

ALTER TABLE petitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE petition_committee_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read petitions"
  ON petitions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read petition_committee_steps"
  ON petition_committee_steps FOR SELECT
  TO anon, authenticated
  USING (true);
