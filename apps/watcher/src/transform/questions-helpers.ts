import {
  CURRENT_LEGISLATURE,
  CURRENT_LEGISLATURE_ROMAN,
  type GovernmentQuestionsSummary,
  type QuestionAddresseeInput,
  questionOfficialUrl,
  summarizeGovernmentQuestions,
} from 'shared';
import { parseLegislature } from './deputies/helpers.js';

export interface ParliamentQuestionAuthor {
  GP?: string | null;
  idCadastro?: string | number | null;
  nome?: string | null;
}

export interface ParliamentQuestionRespostaFile {
  tipo?: string | null;
  url?: string | null;
}

export interface ParliamentQuestionResposta {
  dataResposta?: string | null;
  entidade?: string | null;
  ficheiro?: string | null;
  ficheiroComTipo?: ParliamentQuestionRespostaFile | ParliamentQuestionRespostaFile[] | null;
}

export interface ParliamentQuestionDestinatario {
  nomeEntidade?: string | null;
  dataEnvio?: string | null;
  dataProrrogacao?: string | null;
  prazoProrrogacao?: string | number | null;
  prorrogado?: string | null;
  dataReenvio?: string | null;
  reenviado?: string | null;
  devolvido?: string | null;
  retirado?: string | null;
  respostas?: ParliamentQuestionResposta | ParliamentQuestionResposta[] | null;
}

export interface ParliamentRequerimentoRecord {
  Id?: string | number | null;
  Nr?: string | number | null;
  Legislatura?: string | null;
  Sessao?: string | number | null;
  Tipo?: string | null;
  ReqTipo?: string | null;
  Assunto?: string | null;
  DtEntrada?: string | null;
  DataEnvio?: string | null;
  Ficheiro?: string | null;
  Autores?: ParliamentQuestionAuthor | ParliamentQuestionAuthor[] | null;
  Destinatarios?: ParliamentQuestionDestinatario | ParliamentQuestionDestinatario[] | null;
}

export interface DbGovernmentQuestionRow {
  external_id: string;
  number: string;
  legislature: number;
  legislature_roman: string;
  session: number | null;
  question_type: string;
  req_type: string | null;
  subject: string;
  submitted_at: string | null;
  sent_at: string | null;
  document_url: string | null;
  official_url: string;
}

export interface ParsedGovernmentQuestionAuthor {
  external_question_id: string;
  deputy_id: string | null;
  cadastro_id: number;
  author_name: string;
  party_acronym: string;
  author_order: number;
}

export interface ParsedGovernmentQuestionAddressee {
  external_question_id: string;
  addressee_index: number;
  entity_name: string | null;
  sent_at: string | null;
  is_extended: boolean;
  extended_at: string | null;
  extension_days: number | null;
  is_resent: boolean;
  resent_at: string | null;
  is_returned: boolean;
  is_withdrawn: boolean;
  answered_at: string | null;
  answer_entity: string | null;
  answer_url: string | null;
  answer_count: number;
}

export interface ParsedGovernmentQuestionsResult {
  questions: DbGovernmentQuestionRow[];
  authors: ParsedGovernmentQuestionAuthor[];
  addressees: ParsedGovernmentQuestionAddressee[];
  skippedNonPerguntas: number;
  summary: GovernmentQuestionsSummary;
}

/** Strip a leading UTF-8 BOM if present. */
export function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

/** Parse a JSON text that may start with a UTF-8 BOM. */
export function parseJsonWithBom<T = unknown>(text: string): T {
  return JSON.parse(stripBom(text)) as T;
}

/** Normalize Parliament fields that may arrive as null, a single object, or an array. */
export function toArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function cleanString(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanDate(value: string | null | undefined): string | null {
  const s = cleanString(value);
  if (!s) return null;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

function parsePositiveInt(value: string | number | null | undefined): number | null {
  const s = cleanString(value);
  if (!s) return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isYesFlag(value: string | null | undefined): boolean {
  const s = cleanString(value);
  if (!s) return false;
  const upper = s.toUpperCase();
  return upper === 'S' || upper === 'SIM' || upper === 'TRUE';
}

/** Upgrade http://app.parlamento.pt links to https:// and drop empty strings. */
export function normalizeParliamentUrl(value: string | null | undefined): string | null {
  const s = cleanString(value);
  if (!s) return null;
  if (s.startsWith('http://app.parlamento.pt/')) {
    return `https://${s.slice('http://'.length)}`;
  }
  if (s.startsWith('http://www.parlamento.pt/')) {
    return `https://${s.slice('http://'.length)}`;
  }
  if (s.startsWith('https://') || s.startsWith('http://')) {
    return s;
  }
  return null;
}

function extractAnswerInfo(respostas: ParliamentQuestionResposta[]): {
  answeredAt: string | null;
  answerEntity: string | null;
  answerUrl: string | null;
  answerCount: number;
} {
  if (respostas.length === 0) {
    return { answeredAt: null, answerEntity: null, answerUrl: null, answerCount: 0 };
  }

  const withDates = respostas
    .map((r) => ({
      date: cleanDate(r.dataResposta),
      entity: cleanString(r.entidade),
      url: extractResponseUrl(r),
    }))
    .filter((r) => r.date !== null || r.url !== null || r.entity !== null);

  if (withDates.length === 0) {
    return { answeredAt: null, answerEntity: null, answerUrl: null, answerCount: 0 };
  }

  const dated = withDates
    .filter((r): r is typeof r & { date: string } => r.date !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const earliest = dated[0] ?? null;
  const firstUrl = withDates.find((r) => r.url !== null)?.url ?? null;

  return {
    answeredAt: earliest?.date ?? null,
    answerEntity: earliest?.entity ?? withDates[0]?.entity ?? null,
    answerUrl: firstUrl,
    answerCount: dated.length || withDates.length,
  };
}

function extractResponseUrl(resposta: ParliamentQuestionResposta): string | null {
  const typedFiles = toArray(resposta.ficheiroComTipo);
  for (const file of typedFiles) {
    const url = normalizeParliamentUrl(file?.url);
    if (url) return url;
  }
  return normalizeParliamentUrl(resposta.ficheiro);
}

/**
 * Parse raw RequerimentosXVII JSON records into normalized rows for
 * `government_questions`, `government_question_authors`, and
 * `government_question_addressees`, plus the shared summary counts.
 */
export function parseGovernmentQuestions(
  rawRecords: unknown,
  deputyByCadastroId: Map<number, string>,
  asOfIso: string = new Date().toISOString().slice(0, 10)
): ParsedGovernmentQuestionsResult {
  const records = toArray(
    rawRecords as ParliamentRequerimentoRecord | ParliamentRequerimentoRecord[] | null | undefined
  );

  const questions: DbGovernmentQuestionRow[] = [];
  const authors: ParsedGovernmentQuestionAuthor[] = [];
  const addressees: ParsedGovernmentQuestionAddressee[] = [];
  const summaryInputs: QuestionAddresseeInput[] = [];
  const seenExternalIds = new Set<string>();
  let skippedNonPerguntas = 0;

  for (const raw of records) {
    if (!raw || typeof raw !== 'object') continue;

    const tipo = cleanString(raw.Tipo);
    if (tipo !== 'Pergunta') {
      skippedNonPerguntas++;
      continue;
    }

    const externalId = cleanString(raw.Id);
    if (!externalId || seenExternalIds.has(externalId)) continue;
    seenExternalIds.add(externalId);

    const legislatureRoman = cleanString(raw.Legislatura) ?? CURRENT_LEGISLATURE_ROMAN;
    const legislature = cleanString(raw.Legislatura)
      ? parseLegislature(legislatureRoman)
      : CURRENT_LEGISLATURE;

    questions.push({
      external_id: externalId,
      number: cleanString(raw.Nr) ?? '',
      legislature,
      legislature_roman: legislatureRoman,
      session: parsePositiveInt(raw.Sessao),
      question_type: tipo,
      req_type: cleanString(raw.ReqTipo),
      subject: cleanString(raw.Assunto) ?? 'Sem assunto',
      submitted_at: cleanDate(raw.DtEntrada),
      sent_at: cleanDate(raw.DataEnvio),
      document_url: normalizeParliamentUrl(raw.Ficheiro),
      official_url: questionOfficialUrl(externalId),
    });

    const rawAuthors = toArray(raw.Autores);
    const seenCadastroIds = new Set<number>();
    const authorGroups: string[] = [];

    let order = 0;
    for (const rawAuthor of rawAuthors) {
      if (!rawAuthor || typeof rawAuthor !== 'object') continue;
      const cadastroId = parsePositiveInt(rawAuthor.idCadastro);
      const authorName = cleanString(rawAuthor.nome);
      const partyAcronym = cleanString(rawAuthor.GP) ?? 'Sem GP';
      if (cadastroId === null || !authorName) continue;
      if (seenCadastroIds.has(cadastroId)) continue;
      seenCadastroIds.add(cadastroId);

      authors.push({
        external_question_id: externalId,
        deputy_id: deputyByCadastroId.get(cadastroId) ?? null,
        cadastro_id: cadastroId,
        author_name: authorName,
        party_acronym: partyAcronym,
        author_order: order++,
      });
      authorGroups.push(partyAcronym);
    }

    const rawAddressees = toArray(raw.Destinatarios);
    rawAddressees.forEach((rawDest, index) => {
      if (!rawDest || typeof rawDest !== 'object') return;
      const answer = extractAnswerInfo(toArray(rawDest.respostas));
      const row: ParsedGovernmentQuestionAddressee = {
        external_question_id: externalId,
        addressee_index: index,
        entity_name: cleanString(rawDest.nomeEntidade),
        sent_at: cleanDate(rawDest.dataEnvio),
        is_extended: isYesFlag(rawDest.prorrogado),
        extended_at: cleanDate(rawDest.dataProrrogacao),
        extension_days: parsePositiveInt(rawDest.prazoProrrogacao),
        is_resent: isYesFlag(rawDest.reenviado),
        resent_at: cleanDate(rawDest.dataReenvio),
        is_returned: isYesFlag(rawDest.devolvido),
        is_withdrawn: isYesFlag(rawDest.retirado),
        answered_at: answer.answeredAt,
        answer_entity: answer.answerEntity,
        answer_url: answer.answerUrl,
        answer_count: answer.answerCount,
      };
      addressees.push(row);

      summaryInputs.push({
        questionId: externalId,
        entityName: row.entity_name,
        sentAt: row.sent_at,
        isExtended: row.is_extended,
        extendedAt: row.extended_at,
        extensionDays: row.extension_days,
        answeredAt: row.answered_at,
        isWithdrawn: row.is_withdrawn,
        isReturned: row.is_returned,
        authorGroups,
      });
    });
  }

  return {
    questions,
    authors,
    addressees,
    skippedNonPerguntas,
    summary: summarizeGovernmentQuestions(summaryInputs, asOfIso),
  };
}

export interface UpsertTableClient {
  from: (table: string) => {
    upsert: (
      rows: unknown[],
      options: { onConflict: string }
    ) => PromiseLike<{ error: { message: string } | null }> & {
      select?: (columns: string) => PromiseLike<{
        data: Array<{ id: string; external_id: string }> | null;
        error: { message: string } | null;
      }>;
    };
  };
}

export interface TransformQuestionsResult {
  questionsUpserted: number;
  authorsUpserted: number;
  addresseesUpserted: number;
  skippedNonPerguntas: number;
  failedBatches: number;
  summary: GovernmentQuestionsSummary;
}

const BATCH_SIZE = 100;

/** Idempotently upsert parsed questions, authors, and addressees via any Supabase-compatible client. */
export async function upsertGovernmentQuestions(
  rawRecords: unknown,
  deputyByCadastroId: Map<number, string>,
  client: UpsertTableClient,
  asOfIso?: string
): Promise<TransformQuestionsResult> {
  const parsed = parseGovernmentQuestions(rawRecords, deputyByCadastroId, asOfIso);
  console.log(
    `📦 Transforming ${parsed.questions.length} government questions (${parsed.skippedNonPerguntas} non-Pergunta skipped)...`
  );

  const questionIdByExternal = new Map<string, string>();
  let questionsUpserted = 0;
  let authorsUpserted = 0;
  let addresseesUpserted = 0;
  let failedBatches = 0;

  for (let i = 0; i < parsed.questions.length; i += BATCH_SIZE) {
    const batch = parsed.questions.slice(i, i + BATCH_SIZE);
    const query = client.from('government_questions').upsert(batch, {
      onConflict: 'external_id',
    });
    const { data, error } = query.select
      ? await query.select('id, external_id')
      : { data: null, error: { message: 'Missing select on upsert builder' } };

    if (error) {
      console.error(`  ❌ Error upserting government_questions batch ${i}:`, error.message);
      failedBatches++;
      continue;
    }

    for (const row of data ?? []) {
      questionIdByExternal.set(String(row.external_id), row.id);
    }
    questionsUpserted += (data ?? []).length;
  }

  const authorRows = parsed.authors
    .map((a) => {
      const questionId = questionIdByExternal.get(a.external_question_id);
      if (!questionId) return null;
      return {
        question_id: questionId,
        deputy_id: a.deputy_id,
        cadastro_id: a.cadastro_id,
        author_name: a.author_name,
        party_acronym: a.party_acronym,
        author_order: a.author_order,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  for (let i = 0; i < authorRows.length; i += BATCH_SIZE) {
    const batch = authorRows.slice(i, i + BATCH_SIZE);
    const { error } = await client.from('government_question_authors').upsert(batch, {
      onConflict: 'question_id,cadastro_id',
    });
    if (error) {
      console.error(`  ❌ Error upserting government_question_authors batch ${i}:`, error.message);
      failedBatches++;
      continue;
    }
    authorsUpserted += batch.length;
  }

  const addresseeRows = parsed.addressees
    .map((d) => {
      const questionId = questionIdByExternal.get(d.external_question_id);
      if (!questionId) return null;
      return {
        question_id: questionId,
        addressee_index: d.addressee_index,
        entity_name: d.entity_name,
        sent_at: d.sent_at,
        is_extended: d.is_extended,
        extended_at: d.extended_at,
        extension_days: d.extension_days,
        is_resent: d.is_resent,
        resent_at: d.resent_at,
        is_returned: d.is_returned,
        is_withdrawn: d.is_withdrawn,
        answered_at: d.answered_at,
        answer_entity: d.answer_entity,
        answer_url: d.answer_url,
        answer_count: d.answer_count,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  for (let i = 0; i < addresseeRows.length; i += BATCH_SIZE) {
    const batch = addresseeRows.slice(i, i + BATCH_SIZE);
    const { error } = await client.from('government_question_addressees').upsert(batch, {
      onConflict: 'question_id,addressee_index',
    });
    if (error) {
      console.error(
        `  ❌ Error upserting government_question_addressees batch ${i}:`,
        error.message
      );
      failedBatches++;
      continue;
    }
    addresseesUpserted += batch.length;
  }

  const { totals } = parsed.summary;
  console.log(
    `✅ Government questions: ${questionsUpserted} questions, ${authorsUpserted} authors, ${addresseesUpserted} addressees (${totals.sent} sent, ${totals.answered} answered, ${totals.overdue} overdue)\n`
  );

  return {
    questionsUpserted,
    authorsUpserted,
    addresseesUpserted,
    skippedNonPerguntas: parsed.skippedNonPerguntas,
    failedBatches,
    summary: parsed.summary,
  };
}
