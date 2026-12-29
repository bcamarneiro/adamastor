/**
 * Pure helpers for the petitions transform.
 *
 * Extracted from `petitions.ts` so all Parliament JSON normalization (including
 * BOM stripping, single-object-instead-of-array quirks, nulls, and committee
 * steps) can be unit-tested without importing supabase.
 */

import { CURRENT_LEGISLATURE, CURRENT_LEGISLATURE_ROMAN } from 'shared';

export type MaybeList<T> = T | T[] | null | undefined;

export interface ParliamentPeticaoDocumento {
  DataDocumento?: string | null;
  Descricao?: string | null;
  TipoDocumento?: string | null;
  TituloDocumento?: string | null;
  URL?: string | null;
}

export interface ParliamentPeticaoAudicao {
  id?: string | number | null;
  data?: string | null;
  entidades?: string | null;
  tipo?: string | null;
  titulo?: string | null;
}

export interface ParliamentPeticaoRelatorioVotacao {
  data?: string | null;
  resultado?: string | null;
  unanime?: string | null;
  detalhe?: string | null;
  reuniao?: string | null;
}

export interface ParliamentPeticaoRelatorioFinal {
  data?: string | null;
  votacao?: ParliamentPeticaoRelatorioVotacao | null;
}

export interface ParliamentPeticaoDocumentosComissao {
  DocsOutros?: MaybeList<ParliamentPeticaoDocumento>;
  DocsPedidoInformacoes?: MaybeList<ParliamentPeticaoDocumento>;
  DocsRelatorioFinal?: MaybeList<ParliamentPeticaoDocumento>;
  DocsRespostaPedidoInformacoes?: MaybeList<ParliamentPeticaoDocumento>;
}

export interface ParliamentDadosComissao {
  IdComissao?: string | number | null;
  Nome?: string | null;
  Numero?: string | number | null;
  Situacao?: string | null;
  DataBaixaComissao?: string | null;
  DataAdmissibilidade?: string | null;
  DataReaberta?: string | null;
  DataEnvioPAR?: string | null;
  DataArquivo?: string | null;
  Audicoes?: MaybeList<ParliamentPeticaoAudicao>;
  DadosRelatorioFinal?: MaybeList<ParliamentPeticaoRelatorioFinal>;
  DocumentosPeticao?: ParliamentPeticaoDocumentosComissao | null;
}

export interface ParliamentPeticao {
  PetId: string | number;
  PetNr?: string | number | null;
  PetLeg?: string | null;
  PetSel?: string | number | null;
  PetAssunto?: string | null;
  PetAutor?: string | null;
  PetDataEntrada?: string | null;
  PetNrAssinaturas?: string | number | null;
  PetNrAssinaturasInicial?: string | number | null;
  PetSituacao?: string | null;
  PetUrlTexto?: string | null;
  PetObs?: string | null;
  DataDebate?: string | null;
  DadosComissao?: MaybeList<ParliamentDadosComissao>;
  Iniciativasoriginadas?: MaybeList<string | number>;
  Documentos?: MaybeList<ParliamentPeticaoDocumento>;
  Links?: MaybeList<ParliamentPeticaoDocumento>;
}

export interface PetitionDocument {
  title: string;
  type: string | null;
  date: string | null;
  url: string;
}

export interface PetitionLink {
  title: string;
  date: string | null;
  url: string;
}

export interface PetitionHearing {
  id: string | null;
  date: string | null;
  title: string;
  entities: string | null;
  type: string | null;
}

export interface PetitionFinalReport {
  date: string | null;
  vote_date: string | null;
  result: string | null;
  unanimous: boolean | null;
  title: string | null;
  url: string | null;
}

export interface DbPetition {
  external_id: string;
  number: string;
  session: string | null;
  legislature: number;
  legislature_roman: string;
  subject: string;
  author: string | null;
  status: string;
  entered_at: string | null;
  signatures: number | null;
  initial_signatures: number | null;
  text_url: string | null;
  debate_at: string | null;
  archived_at: string | null;
  originated_initiative_external_ids: string[];
  observations: string | null;
  documents: PetitionDocument[];
  links: PetitionLink[];
}

export interface DbPetitionCommitteeStepInput {
  petition_external_id: string;
  committee_external_id: string;
  committee_name: string;
  committee_number: string | null;
  step_order: number;
  status: string | null;
  referred_at: string | null;
  admitted_at: string | null;
  reopened_at: string | null;
  sent_to_par_at: string | null;
  archived_at: string | null;
  hearings: PetitionHearing[];
  final_reports: PetitionFinalReport[];
  documents: PetitionDocument[];
}

const ROMAN_TO_LEGISLATURE: Record<string, number> = {
  XIV: 14,
  XV: 15,
  XVI: 16,
  XVII: 17,
  XVIII: 18,
  XIX: 19,
  XX: 20,
};

/** Remove UTF-8 BOM when Parliament serves BOM-prefixed JSON files. */
export function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

/** Normalize Parliament fields that may arrive as null, a single object, or a list. */
export function toArray<T>(value: MaybeList<T>): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function cleanText(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeDate(value: string | null | undefined): string | null {
  const text = cleanText(value);
  if (!text) return null;
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  const iso = match?.[1];
  if (!iso) return null;
  const parsed = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(parsed) ? iso : null;
}

/**
 * Parse a signature count without inventing zero when missing or malformed.
 */
export function parseSignatureCount(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.trunc(value) : null;
  }
  const compact = value.replace(/[\s\u00a0.]/g, '');
  if (!/^\d+$/.test(compact)) return null;
  const parsed = Number.parseInt(compact, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function parseLegislature(roman: string | null | undefined): {
  number: number;
  roman: string;
} {
  const cleaned = cleanText(roman)?.toUpperCase();
  if (!cleaned) {
    return { number: CURRENT_LEGISLATURE, roman: CURRENT_LEGISLATURE_ROMAN };
  }
  if (ROMAN_TO_LEGISLATURE[cleaned]) {
    return { number: ROMAN_TO_LEGISLATURE[cleaned], roman: cleaned };
  }
  const asNum = Number.parseInt(cleaned, 10);
  if (Number.isFinite(asNum) && asNum > 0) {
    return { number: asNum, roman: cleaned };
  }
  return { number: CURRENT_LEGISLATURE, roman: cleaned };
}

/**
 * Normalize official URLs: require http(s), and upgrade app.parlamento.pt links to HTTPS.
 */
export function normalizeParliamentUrl(value: string | null | undefined): string | null {
  const raw = cleanText(value);
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) return null;
  return raw.replace(/^http:\/\/((?:app|www)\.parlamento\.pt\/)/i, 'https://$1');
}

export function normalizeDocuments(
  docs: MaybeList<ParliamentPeticaoDocumento>
): PetitionDocument[] {
  const result: PetitionDocument[] = [];
  for (const doc of toArray(docs)) {
    if (!doc || typeof doc !== 'object') continue;
    const url = normalizeParliamentUrl(doc.URL);
    if (!url) continue;
    const title =
      cleanText(doc.TituloDocumento) ??
      cleanText(doc.TipoDocumento) ??
      cleanText(doc.Descricao) ??
      'Documento oficial';
    result.push({
      title,
      type: cleanText(doc.TipoDocumento),
      date: normalizeDate(doc.DataDocumento),
      url,
    });
  }
  return result;
}

export function normalizeLinks(links: MaybeList<ParliamentPeticaoDocumento>): PetitionLink[] {
  const result: PetitionLink[] = [];
  for (const link of toArray(links)) {
    if (!link || typeof link !== 'object') continue;
    const url = normalizeParliamentUrl(link.URL);
    if (!url) continue;
    const title = cleanText(link.TituloDocumento) ?? cleanText(link.Descricao) ?? 'Ligação';
    result.push({
      title,
      date: normalizeDate(link.DataDocumento),
      url,
    });
  }
  return result;
}

export function extractOfficialTextUrl(
  pet: Pick<ParliamentPeticao, 'PetUrlTexto' | 'Documentos'>,
  normalizedDocs?: PetitionDocument[]
): string | null {
  const direct = normalizeParliamentUrl(pet.PetUrlTexto);
  if (direct) return direct;

  const docs = normalizedDocs ?? normalizeDocuments(pet.Documentos);
  if (docs.length === 0) return null;

  const finalText = docs.find(
    (doc) => /texto final/i.test(doc.type ?? '') || /texto final/i.test(doc.title)
  );
  if (finalText) return finalText.url;

  const anyText = docs.find((doc) => /texto/i.test(doc.type ?? '') || /texto/i.test(doc.title));
  if (anyText) return anyText.url;

  return docs[0]?.url ?? null;
}

export function normalizeHearings(
  audicoes: MaybeList<ParliamentPeticaoAudicao>
): PetitionHearing[] {
  const result: PetitionHearing[] = [];
  for (const item of toArray(audicoes)) {
    if (!item || typeof item !== 'object') continue;
    const title = cleanText(item.titulo);
    const date = normalizeDate(item.data);
    const entities = cleanText(item.entidades);
    if (!title && !date && !entities) continue;
    result.push({
      id: cleanText(item.id),
      date,
      title: title ?? entities ?? 'Audição em comissão',
      entities,
      type: cleanText(item.tipo),
    });
  }
  return result;
}

function parseUnanimous(value: string | null | undefined): boolean | null {
  const text = cleanText(value)?.toLowerCase();
  if (!text) return null;
  if (text === 's' || text === 'sim') return true;
  if (text === 'n' || text === 'não' || text === 'nao') return false;
  return null;
}

export function normalizeFinalReports(
  reports: MaybeList<ParliamentPeticaoRelatorioFinal>,
  reportDocs: MaybeList<ParliamentPeticaoDocumento>
): PetitionFinalReport[] {
  const rawReports = toArray(reports);
  const docs = normalizeDocuments(reportDocs);
  const total = Math.max(rawReports.length, docs.length);
  const result: PetitionFinalReport[] = [];

  for (let i = 0; i < total; i++) {
    const raw = rawReports[i];
    const doc = docs[i];
    const voteDate = normalizeDate(raw?.votacao?.data);
    const date = normalizeDate(raw?.data) ?? voteDate ?? doc?.date ?? null;
    const outcome = cleanText(raw?.votacao?.resultado);
    const unanimous = parseUnanimous(raw?.votacao?.unanime);
    const title = doc?.title ?? null;
    const url = doc?.url ?? null;

    if (!date && !outcome && !title && !url) continue;

    result.push({
      date,
      vote_date: voteDate,
      result: outcome,
      unanimous,
      title,
      url,
    });
  }

  return result;
}

export function normalizeOriginatedInitiatives(raw: MaybeList<string | number>): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of toArray(raw)) {
    const id = cleanText(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export function normalizePetition(raw: ParliamentPeticao): {
  petition: DbPetition;
  committeeSteps: DbPetitionCommitteeStepInput[];
} {
  const externalId = String(raw.PetId).trim();
  const leg = parseLegislature(raw.PetLeg);
  const documents = normalizeDocuments(raw.Documentos);
  const links = normalizeLinks(raw.Links);
  const rawCommittees = toArray(raw.DadosComissao);

  const committeeSteps: DbPetitionCommitteeStepInput[] = rawCommittees.map((c, index) => {
    const comDocs = c?.DocumentosPeticao;
    const allComDocs = [
      ...normalizeDocuments(comDocs?.DocsOutros),
      ...normalizeDocuments(comDocs?.DocsRelatorioFinal),
      ...normalizeDocuments(comDocs?.DocsPedidoInformacoes),
      ...normalizeDocuments(comDocs?.DocsRespostaPedidoInformacoes),
    ];

    return {
      petition_external_id: externalId,
      committee_external_id: cleanText(c?.IdComissao) ?? `unknown-${index}`,
      committee_name: cleanText(c?.Nome) ?? 'Comissão sem designação',
      committee_number: cleanText(c?.Numero),
      step_order: index,
      status: cleanText(c?.Situacao),
      referred_at: normalizeDate(c?.DataBaixaComissao),
      admitted_at: normalizeDate(c?.DataAdmissibilidade),
      reopened_at: normalizeDate(c?.DataReaberta),
      sent_to_par_at: normalizeDate(c?.DataEnvioPAR),
      archived_at: normalizeDate(c?.DataArquivo),
      hearings: normalizeHearings(c?.Audicoes),
      final_reports: normalizeFinalReports(c?.DadosRelatorioFinal, comDocs?.DocsRelatorioFinal),
      documents: allComDocs,
    };
  });

  // When a petition was redistributed to a second committee, only the final
  // committee's archive date represents the petition's own archive date.
  const latestStep = committeeSteps[committeeSteps.length - 1];
  const archivedAt = latestStep?.archived_at ?? null;

  const petition: DbPetition = {
    external_id: externalId,
    number: cleanText(raw.PetNr) ?? externalId,
    session: cleanText(raw.PetSel),
    legislature: leg.number,
    legislature_roman: leg.roman,
    subject: cleanText(raw.PetAssunto) ?? 'Sem assunto',
    author: cleanText(raw.PetAutor),
    status: cleanText(raw.PetSituacao) ?? 'Sem estado',
    entered_at: normalizeDate(raw.PetDataEntrada),
    signatures: parseSignatureCount(raw.PetNrAssinaturas),
    initial_signatures: parseSignatureCount(raw.PetNrAssinaturasInicial),
    text_url: extractOfficialTextUrl(raw, documents),
    debate_at: normalizeDate(raw.DataDebate),
    archived_at: archivedAt,
    originated_initiative_external_ids: normalizeOriginatedInitiatives(raw.Iniciativasoriginadas),
    observations: cleanText(raw.PetObs),
    documents,
    links,
  };

  return { petition, committeeSteps };
}
