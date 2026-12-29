-- Migration: Add deputy declared positions, professional activity, and parliamentary organs
-- Source: Parliament open data RegistoBiograficoXVII_json.txt
--         https://www.parlamento.pt/Cidadania/Paginas/DARegistoBiografico.aspx
--
-- Scope: Public-role fields only (professional activity, declared positions/functions
-- with current/former marker, and parliamentary commissions/working groups/subcommissions).
-- Personal details (date of birth, sex, marital status, spouse/family, address, contacts)
-- are intentionally excluded.

-- =============================================================================
-- 1. DEPUTY DECLARED PROFILES (one row per deputy per legislature)
-- =============================================================================

CREATE TABLE IF NOT EXISTS deputy_declared_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deputy_id UUID NOT NULL REFERENCES deputies(id) ON DELETE CASCADE,
  cadastro_id INTEGER NOT NULL,
  legislature INTEGER NOT NULL DEFAULT 17,
  profession TEXT,
  source_url TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (deputy_id, legislature)
);

CREATE INDEX IF NOT EXISTS idx_deputy_declared_profiles_deputy_leg
  ON deputy_declared_profiles(deputy_id, legislature);

DROP TRIGGER IF EXISTS set_deputy_declared_profiles_updated_at ON deputy_declared_profiles;
CREATE TRIGGER set_deputy_declared_profiles_updated_at
  BEFORE UPDATE ON deputy_declared_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- 2. DEPUTY DECLARED POSITIONS AND FUNCTIONS (CadCargosFuncoes)
-- =============================================================================

CREATE TABLE IF NOT EXISTS deputy_declared_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deputy_id UUID NOT NULL REFERENCES deputies(id) ON DELETE CASCADE,
  legislature INTEGER NOT NULL DEFAULT 17,
  external_id INTEGER NOT NULL,
  description TEXT NOT NULL,
  is_former BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (deputy_id, legislature, external_id)
);

CREATE INDEX IF NOT EXISTS idx_deputy_declared_positions_deputy_leg
  ON deputy_declared_positions(deputy_id, legislature, is_former, sort_order);

-- =============================================================================
-- 3. DEPUTY PARLIAMENTARY ORGANS AND COMMITTEES (CadActividadeOrgaos)
-- =============================================================================

CREATE TABLE IF NOT EXISTS deputy_parliamentary_organs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deputy_id UUID NOT NULL REFERENCES deputies(id) ON DELETE CASCADE,
  legislature INTEGER NOT NULL DEFAULT 17,
  organ_type TEXT NOT NULL CHECK (organ_type IN ('commission', 'working_group', 'subcommission')),
  organ_external_id INTEGER NOT NULL,
  organ_acronym TEXT,
  organ_name TEXT NOT NULL,
  membership_type TEXT,
  roles TEXT[] NOT NULL DEFAULT '{}',
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (deputy_id, legislature, organ_type, organ_external_id)
);

CREATE INDEX IF NOT EXISTS idx_deputy_parliamentary_organs_deputy_leg
  ON deputy_parliamentary_organs(deputy_id, legislature, organ_type);

-- =============================================================================
-- ROW LEVEL SECURITY & GRANTS
-- =============================================================================

ALTER TABLE deputy_declared_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE deputy_declared_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE deputy_parliamentary_organs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read deputy_declared_profiles" ON deputy_declared_profiles;
CREATE POLICY "Public read deputy_declared_profiles"
  ON deputy_declared_profiles FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read deputy_declared_positions" ON deputy_declared_positions;
CREATE POLICY "Public read deputy_declared_positions"
  ON deputy_declared_positions FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read deputy_parliamentary_organs" ON deputy_parliamentary_organs;
CREATE POLICY "Public read deputy_parliamentary_organs"
  ON deputy_parliamentary_organs FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role full access deputy_declared_profiles" ON deputy_declared_profiles;
CREATE POLICY "Service role full access deputy_declared_profiles"
  ON deputy_declared_profiles FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access deputy_declared_positions" ON deputy_declared_positions;
CREATE POLICY "Service role full access deputy_declared_positions"
  ON deputy_declared_positions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access deputy_parliamentary_organs" ON deputy_parliamentary_organs;
CREATE POLICY "Service role full access deputy_parliamentary_organs"
  ON deputy_parliamentary_organs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON deputy_declared_profiles TO anon, authenticated;
GRANT SELECT ON deputy_declared_positions TO anon, authenticated;
GRANT SELECT ON deputy_parliamentary_organs TO anon, authenticated;

COMMENT ON TABLE deputy_declared_profiles IS 'Public-role professional activity declared in Parliament biographical register (RegistoBiografico)';
COMMENT ON TABLE deputy_declared_positions IS 'Declared positions and functions (CadCargosFuncoes) as published in RegistoBiografico';
COMMENT ON TABLE deputy_parliamentary_organs IS 'Parliamentary committees, working groups, and subcommittees (CadActividadeOrgaos) for the legislature';
