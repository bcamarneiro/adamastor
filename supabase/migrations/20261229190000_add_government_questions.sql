-- ===================
-- Government Questions (Perguntas ao Governo)
-- ===================
-- Migration: 20261229190000_add_government_questions
-- Description: Store written parliamentary questions (Tipo = 'Pergunta') sent to
--              the Government, their authors, and each addressee with sent,
--              extended, and answered dates. New tables only; nothing altered or dropped.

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

-- Comments
COMMENT ON TABLE government_questions IS 'Written parliamentary questions to the Government (Tipo = Pergunta) from parlamento.pt open data';
COMMENT ON TABLE government_question_authors IS 'Authors listed by parlamento.pt for each government question, linked to deputies when matched';
COMMENT ON TABLE government_question_addressees IS 'Per-addressee delivery, extension, withdrawal/return, and answer tracking for each government question';
