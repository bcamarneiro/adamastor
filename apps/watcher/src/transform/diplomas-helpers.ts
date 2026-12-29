/**
 * Pure transformation and deduplication helpers for Parliament's approved diplomas
 * dataset (`DiplomasXVII_json.txt`).
 *
 * Parliament emits separate records for the parliamentary-stage act (Decreto da
 * Assembleia da República / Resolução, published in DAR II série A) and the
 * subsequent Diário da República act (Lei / Lei Orgânica / Resolução da Assembleia
 * da República, published in DR I série). These helpers keep every raw record
 * traceable while marking superseded parliamentary records so counts never
 * double-count the same act.
 */

import { readFile } from 'node:fs/promises';
import { parseLegislature } from './deputies/helpers.js';

export interface ParliamentDiplomaInitiative {
  IniId?: string | number | null;
  IniNr?: string | number | null;
  IniTipo?: string | null;
  IniLinkTexto?: string | null;
}

export interface ParliamentDiplomaPublication {
  idPag?: string | null;
  pubdt?: string | null;
  pubNr?: string | null;
  pubTipo?: string | null;
  pubTp?: string | null;
  supl?: string | null;
  obs?: string | null;
  URLDiario?: string | null;
}

export interface ParliamentDiplomaOcg {
  id?: string | null;
}

export interface ParliamentDiploma {
  Id: string | number;
  Numero?: string | null;
  Numero2?: string | null;
  Tipo: string;
  Tp?: string | null;
  Titulo: string;
  Sessao?: string | null;
  AnoCivil?: string | null;
  Legislatura?: string | null;
  LinkTexto?: string | null;
  Observacoes?: string | null;
  Versao?: string | null;
  Iniciativas?: ParliamentDiplomaInitiative | ParliamentDiplomaInitiative[] | null;
  Publicacao?: ParliamentDiplomaPublication | ParliamentDiplomaPublication[] | null;
  Actividades?: string | string[] | null;
  OrcamContasGerencia?: ParliamentDiplomaOcg | ParliamentDiplomaOcg[] | null;
}

export interface NormalizedPublication {
  date: string | null;
  number: string | null;
  type: string | null;
  type_code: string | null;
  is_dr: boolean;
  is_dar: boolean;
  supplement: string | null;
  observations: string | null;
  url: string | null;
}

export interface DbDiplomaRecord {
  external_id: string;
  type: string;
  type_code: string | null;
  number: string | null;
  civil_year: number | null;
  session: number | null;
  legislature: number;
  title: string;
  text_url: string | null;
  observations: string | null;
  is_published_dr: boolean;
  published_at: string | null;
  dr_number: string | null;
  dr_type: string | null;
  dr_url: string | null;
  dar_published_at: string | null;
  dar_number: string | null;
  dar_url: string | null;
  decree_external_id: string | null;
  decree_number: string | null;
  decree_year: number | null;
  activity_date: string | null;
  superseded_by_external_id: string | null;
  publications: NormalizedPublication[];
}

export interface DbDiplomaInitiativeInput {
  diploma_external_id: string;
  initiative_external_id: string;
  initiative_number: string | null;
  initiative_type: string | null;
  initiative_text_url: string | null;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const RECTIFICATION_TITLE_RE = /^declara[çc][aã]o\s+de\s+retifica[çc][aã]o\b/i;
const RECTIFICATION_OBS_RE = /retifica[çc][aã]o/i;

/** Normalises null, a single object, or an array into a plain array. */
export function normalizeList<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value.filter((item) => item != null) : [value];
}

/** Strips a leading UTF-8 BOM and parses the raw diplomas JSON payload. */
export function parseDiplomasJson(rawText: string): ParliamentDiploma[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const parsed: unknown = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed as ParliamentDiploma[];
  if (parsed && typeof parsed === 'object') {
    const firstArray = Object.values(parsed).find(Array.isArray);
    if (firstArray) return firstArray as ParliamentDiploma[];
  }
  throw new Error('Unexpected diplomas JSON shape: expected an array of records');
}

/**
 * Loads and parses a diplomas snapshot file.
 * Returns `null` ONLY when the file does not exist (`ENOENT`); I/O and JSON
 * parse errors are propagated so a corrupt file is reported as an error.
 */
export async function loadDiplomasFile(filePath: string): Promise<ParliamentDiploma[] | null> {
  let rawText: string;
  try {
    rawText = await readFile(filePath, 'utf8');
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'ENOENT'
    ) {
      return null;
    }
    throw err;
  }
  return parseDiplomasJson(rawText);
}

function cleanText(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Combines `Numero` and `Numero2` exactly as printed in the official journal
 * (e.g. `"73"` + `"A"` -> `"73-A"`, `"19"` + `"B"` -> `"19-B"`, `"4"` + `"PL"` -> `"4-PL"`).
 */
export function formatOfficialNumber(
  numero: string | null | undefined,
  numero2: string | null | undefined
): string | null {
  const base = cleanText(numero);
  const suffix = cleanText(numero2);
  if (!base && !suffix) return null;
  if (!base) return suffix;
  if (!suffix) return base;
  return suffix.startsWith('-') ? `${base}${suffix}` : `${base}-${suffix}`;
}

export function isRectificationTitle(title: string): boolean {
  return RECTIFICATION_TITLE_RE.test(title.trim());
}

function isRectificationObs(observations: string | null): boolean {
  return Boolean(observations && RECTIFICATION_OBS_RE.test(observations));
}

function normalizeParlamentoUrl(value: string | null | undefined): string | null {
  const trimmed = cleanText(value);
  if (!trimmed) return null;
  if (trimmed.startsWith('http://app.parlamento.pt/')) {
    return `https://${trimmed.slice('http://'.length)}`;
  }
  return trimmed;
}

function parseIsoDate(value: string | null | undefined): string | null {
  const trimmed = cleanText(value);
  if (!trimmed) return null;
  const datePart = trimmed.slice(0, 10);
  return ISO_DATE_RE.test(datePart) ? datePart : null;
}

function parseIntOrNull(value: string | number | null | undefined): number | null {
  const trimmed = cleanText(value);
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function isDrPublication(pub: ParliamentDiplomaPublication): boolean {
  if (pub.pubTp === 'M') return true;
  return Boolean(pub.pubTipo && /^DR\b/i.test(pub.pubTipo.trim()));
}

function isDarPublication(pub: ParliamentDiplomaPublication): boolean {
  if (pub.pubTp === 'A') return true;
  return Boolean(pub.pubTipo && /^DAR\b/i.test(pub.pubTipo.trim()));
}

function normalizePublications(raw: ParliamentDiploma): NormalizedPublication[] {
  const pubs = normalizeList(raw.Publicacao).map((p): NormalizedPublication => {
    const isDr = isDrPublication(p);
    const isDar = !isDr && isDarPublication(p);
    return {
      date: parseIsoDate(p.pubdt),
      number: cleanText(p.pubNr),
      type: cleanText(p.pubTipo),
      type_code: cleanText(p.pubTp),
      is_dr: isDr,
      is_dar: isDar,
      supplement: cleanText(p.supl),
      observations: cleanText(p.obs),
      url: normalizeParlamentoUrl(p.URLDiario),
    };
  });

  // Sort chronologically; when two entries share a date (e.g. initial law + same-day
  // rectification), keep the primary publication (no obs) first.
  return pubs.sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.date && !b.date) return -1;
    if (!a.date && b.date) return 1;
    if (!a.observations && b.observations) return -1;
    if (a.observations && !b.observations) return 1;
    return (a.number ?? '').localeCompare(b.number ?? '');
  });
}

function normalizeTitleForMatch(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function titleTokenJaccard(a: string, b: string): number {
  const tokensA = new Set(
    normalizeTitleForMatch(a)
      .split(' ')
      .filter((w) => w.length > 2)
  );
  const tokensB = new Set(
    normalizeTitleForMatch(b)
      .split(' ')
      .filter((w) => w.length > 2)
  );
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let overlap = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) overlap++;
  }
  return overlap / (tokensA.size + tokensB.size - overlap);
}

function isLawType(record: { type: string; type_code: string | null }): boolean {
  return (
    record.type_code === 'L' ||
    record.type_code === 'O' ||
    record.type === 'Lei' ||
    record.type === 'Lei Orgânica'
  );
}

function isDecreeType(record: { type: string; type_code: string | null }): boolean {
  return record.type_code === 'D' || record.type === 'Decreto da Assembleia da República';
}

function isRarType(record: { type: string; type_code: string | null }): boolean {
  return record.type_code === 'A' || record.type === 'Resolução da Assembleia da República';
}

function isResolutionDraftType(record: { type: string; type_code: string | null }): boolean {
  return record.type_code === 'R' || record.type === 'Resolução';
}

interface InternalMeta {
  record: DbDiplomaRecord;
  initiativeIds: Set<string>;
  activityIds: Set<string>;
  ocgIds: Set<string>;
  normalizedTitle: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysApart(dateA: string | null, dateB: string | null): number | null {
  if (!dateA || !dateB) return null;
  const msA = Date.parse(dateA);
  const msB = Date.parse(dateB);
  if (!Number.isFinite(msA) || !Number.isFinite(msB)) return null;
  return Math.abs(Math.round((msA - msB) / DAY_MS));
}

/**
 * Transforms raw Parliament diploma JSON records into database-ready rows and
 * deduplicated initiative links, pairing parliamentary-stage records with their
 * resulting Diário da República acts so canonical counts never double-count.
 */
export function normalizeDiplomaRecords(rawRecords: ParliamentDiploma[]): {
  diplomas: DbDiplomaRecord[];
  initiativeLinks: DbDiplomaInitiativeInput[];
} {
  const metas: InternalMeta[] = [];
  const seenDiplomaIds = new Set<string>();
  const initiativeLinks: DbDiplomaInitiativeInput[] = [];

  for (const raw of rawRecords) {
    const externalId = cleanText(raw.Id);
    if (!externalId || seenDiplomaIds.has(externalId)) continue;
    seenDiplomaIds.add(externalId);

    const title = cleanText(raw.Titulo) ?? 'Sem título';
    const type = cleanText(raw.Tipo) ?? 'Outro';
    const typeCode = cleanText(raw.Tp);
    const isRect = isRectificationTitle(title);

    const publications = normalizePublications(raw);
    const firstDr = publications.find((p) => p.is_dr) ?? null;
    // Skip rectification entries when selecting the primary DAR publication of a non-rectification act.
    const firstDar =
      publications.find((p) => p.is_dar && (isRect || !isRectificationObs(p.observations))) ?? null;

    const explicitYear = parseIntOrNull(raw.AnoCivil);
    const fallbackDate = firstDr?.date ?? firstDar?.date ?? null;
    const civilYear =
      explicitYear ?? (fallbackDate ? Number.parseInt(fallbackDate.slice(0, 4), 10) : null);

    const record: DbDiplomaRecord = {
      external_id: externalId,
      type,
      type_code: typeCode,
      number: formatOfficialNumber(raw.Numero, raw.Numero2),
      civil_year: civilYear,
      session: parseIntOrNull(raw.Sessao),
      legislature: parseLegislature(raw.Legislatura ?? ''),
      title,
      text_url: normalizeParlamentoUrl(raw.LinkTexto),
      observations: cleanText(raw.Observacoes),
      is_published_dr: firstDr !== null,
      published_at: firstDr?.date ?? null,
      dr_number: firstDr?.number ?? null,
      dr_type: firstDr?.type ?? null,
      dr_url: firstDr?.url ?? null,
      dar_published_at: firstDar?.date ?? null,
      dar_number: firstDar?.number ?? null,
      dar_url: firstDar?.url ?? null,
      decree_external_id: null,
      decree_number: null,
      decree_year: null,
      activity_date: firstDr?.date ?? firstDar?.date ?? null,
      superseded_by_external_id: null,
      publications,
    };

    const iniIds = new Set<string>();
    for (const ini of normalizeList(raw.Iniciativas)) {
      const iniId = cleanText(ini.IniId);
      if (!iniId || iniIds.has(iniId)) continue;
      iniIds.add(iniId);
      initiativeLinks.push({
        diploma_external_id: externalId,
        initiative_external_id: iniId,
        initiative_number: cleanText(ini.IniNr),
        initiative_type: cleanText(ini.IniTipo),
        initiative_text_url: normalizeParlamentoUrl(ini.IniLinkTexto),
      });
    }

    const activityIds = new Set(
      normalizeList(raw.Actividades)
        .map((a) => cleanText(a))
        .filter((a): a is string => a !== null)
    );
    const ocgIds = new Set(
      normalizeList(raw.OrcamContasGerencia)
        .map((o) => cleanText(o.id))
        .filter((id): id is string => id !== null)
    );

    metas.push({
      record,
      initiativeIds: iniIds,
      activityIds,
      ocgIds,
      normalizedTitle: normalizeTitleForMatch(title),
    });
  }

  const byExternalId = new Map(metas.map((m) => [m.record.external_id, m]));
  const drLaws = metas.filter((m) => isLawType(m.record));
  const drRars = metas.filter((m) => isRarType(m.record));
  const decrees = metas.filter((m) => isDecreeType(m.record));
  const resDrafts = metas.filter((m) => isResolutionDraftType(m.record));

  // Track paired parliamentary records per DR act so we can attach the latest
  // non-rectification parliamentary (DAR) metadata onto the canonical DR record.
  const pairedDraftsByTarget = new Map<string, InternalMeta[]>();
  const addPair = (draft: InternalMeta, targetId: string) => {
    draft.record.superseded_by_external_id = targetId;
    const list = pairedDraftsByTarget.get(targetId) ?? [];
    list.push(draft);
    pairedDraftsByTarget.set(targetId, list);
  };

  // 1. Pair Decreto da Assembleia da República -> Lei / Lei Orgânica
  // Require both a shared originating initiative and title similarity >= 0.5
  // so distinct decrees split from the same initiative (e.g. penal code decree vs
  // nationality law) are not wrongly merged.
  for (const dec of decrees) {
    if (dec.initiativeIds.size === 0) continue;
    const matches = drLaws
      .filter((law) => [...law.initiativeIds].some((id) => dec.initiativeIds.has(id)))
      .map((law) => ({
        law,
        sim: titleTokenJaccard(dec.record.title, law.record.title),
      }))
      .filter((m) => m.sim >= 0.5)
      .sort((a, b) => b.sim - a.sim);

    const bestMatch = matches[0];
    if (bestMatch) {
      addPair(dec, bestMatch.law.record.external_id);
    }
  }

  // 2. Among remaining (unpromulgated) Decretos, supersede earlier versions when
  // the same act was re-approved after a veto or Constitutional Court review.
  const activeDecrees = decrees.filter((d) => !d.record.superseded_by_external_id);
  for (const dec of activeDecrees) {
    if (dec.initiativeIds.size === 0) continue;
    const newer = activeDecrees
      .filter(
        (other) =>
          other.record.external_id !== dec.record.external_id &&
          Number(other.record.external_id) > Number(dec.record.external_id) &&
          [...other.initiativeIds].some((id) => dec.initiativeIds.has(id)) &&
          titleTokenJaccard(dec.record.title, other.record.title) >= 0.8
      )
      .sort((a, b) => Number(a.record.external_id) - Number(b.record.external_id));

    const latest = newer[newer.length - 1];
    if (latest) {
      dec.record.superseded_by_external_id = latest.record.external_id;
    }
  }

  // 3. Pair Resolução (Tp=R, DAR stage) -> Resolução da Assembleia da República (Tp=A, DR stage)
  for (const draft of resDrafts) {
    let candidates = drRars.filter((rar) => {
      const sharedIni = [...rar.initiativeIds].some((id) => draft.initiativeIds.has(id));
      const sharedAct = [...rar.activityIds].some((id) => draft.activityIds.has(id));
      const sharedOcg = [...rar.ocgIds].some((id) => draft.ocgIds.has(id));
      return sharedIni || sharedAct || sharedOcg;
    });

    if (candidates.length === 0) {
      // Fallback for drafts whose origin reference was omitted in the XML/JSON:
      // require exact normalized title match and either same civil year or DAR/DR within 60 days.
      candidates = drRars.filter((rar) => {
        if (rar.normalizedTitle !== draft.normalizedTitle) return false;
        const gap = daysApart(draft.record.dar_published_at, rar.record.published_at);
        if (gap !== null) return gap <= 60;
        return (
          draft.record.civil_year !== null &&
          rar.record.civil_year !== null &&
          draft.record.civil_year === rar.record.civil_year
        );
      });
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        const simDiff =
          titleTokenJaccard(draft.record.title, b.record.title) -
          titleTokenJaccard(draft.record.title, a.record.title);
        if (Math.abs(simDiff) > 0.05) return simDiff;
        const gapA = daysApart(draft.record.dar_published_at, a.record.published_at);
        const gapB = daysApart(draft.record.dar_published_at, b.record.published_at);
        if (gapA !== null && gapB !== null && gapA !== gapB) return gapA - gapB;
        return Number(a.record.external_id) - Number(b.record.external_id);
      });
      const bestCandidate = candidates[0];
      if (bestCandidate) {
        addPair(draft, bestCandidate.record.external_id);
      }
    }
  }

  // 4. Propagate parliamentary DAR / Decreto metadata onto the canonical DR act,
  // skipping rectification drafts (e.g. RAR 140/2025 rectification published after DR).
  for (const [targetId, drafts] of pairedDraftsByTarget.entries()) {
    const target = byExternalId.get(targetId);
    if (!target) continue;

    const nonRectDrafts = drafts
      .filter((d) => !isRectificationTitle(d.record.title))
      .sort((a, b) => {
        const dateA = a.record.dar_published_at ?? '';
        const dateB = b.record.dar_published_at ?? '';
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        return Number(b.record.external_id) - Number(a.record.external_id);
      });

    const primaryDraft = nonRectDrafts[0];
    if (!primaryDraft) continue;

    target.record.decree_external_id = primaryDraft.record.external_id;
    target.record.decree_number = primaryDraft.record.number;
    target.record.decree_year = primaryDraft.record.civil_year;

    const withDar = nonRectDrafts.find((d) => d.record.dar_published_at !== null);
    if (!target.record.dar_published_at && withDar?.record.dar_published_at) {
      target.record.dar_published_at = withDar.record.dar_published_at;
      target.record.dar_number = withDar.record.dar_number;
      target.record.dar_url = withDar.record.dar_url;
    }
  }

  return {
    diplomas: metas.map((m) => m.record),
    initiativeLinks,
  };
}
