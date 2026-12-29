/**
 * Pure transformation helpers for Parliament's Registo Biográfico open data
 * (RegistoBiograficoXVII_json.txt).
 *
 * Only public-role fields are read via an explicit allowlist:
 * - CadId
 * - CadProfissao (professional activity)
 * - CadCargosFuncoes (declared positions/functions with FunAntiga current/former marker)
 * - CadActividadeOrgaos (commissions, working groups, subcommissions for the legislature)
 *
 * Personal/private keys (CadDtNascimento, CadSexo, marital status, spouse/family,
 * home address, contact details) are stripped immediately after download before any
 * file is written to disk, validated, cached, or archived.
 *
 * Free-text fields are redacted to strip 9+ digit sequences (phone/tax numbers),
 * email addresses, and URLs before storage.
 */

import { readFile } from 'node:fs/promises';
import { BATCH_CONFIG, CURRENT_LEGISLATURE, CURRENT_LEGISLATURE_ROMAN } from '../config.js';

export type ParliamentaryOrganType = 'commission' | 'working_group' | 'subcommission';

export interface ParliamentCargoFuncao {
  FunId?: number | string | null;
  FunDes?: string | null;
  FunAntiga?: string | null;
  FunOrdem?: number | string | null;
}

export interface ParliamentOrgaoCargo {
  tiaDes?: string | null;
}

export interface ParliamentActividadeOrgao {
  orgId?: number | string | null;
  orgSigla?: string | null;
  orgDes?: string | null;
  legDes?: string | null;
  timDes?: string | null;
  cargoDes?: ParliamentOrgaoCargo | ParliamentOrgaoCargo[] | null;
}

export interface ParliamentActividadeOrgaos {
  actividadeCom?: ParliamentActividadeOrgao | ParliamentActividadeOrgao[] | null;
  actividadeGT?: ParliamentActividadeOrgao | ParliamentActividadeOrgao[] | null;
  actividadeSCom?: ParliamentActividadeOrgao | ParliamentActividadeOrgao[] | null;
}

export interface ParliamentRegistoBiograficoRecord {
  CadId?: number | string | null;
  CadProfissao?: string | null;
  CadCargosFuncoes?: ParliamentCargoFuncao | ParliamentCargoFuncao[] | null;
  CadActividadeOrgaos?: ParliamentActividadeOrgaos | null;
  [key: string]: unknown;
}

export interface SanitizedCargoFuncao {
  FunId: number;
  FunDes: string;
  FunAntiga: string | null;
  FunOrdem: number;
}

export interface SanitizedActividadeOrgao {
  orgId: number;
  orgSigla: string | null;
  orgDes: string;
  legDes: string | null;
  timDes: string | null;
  cargoDes: Array<{ tiaDes: string }> | null;
}

export interface SanitizedRegistoBiograficoRecord {
  CadId: number;
  CadProfissao: string | null;
  CadCargosFuncoes: SanitizedCargoFuncao[] | null;
  CadActividadeOrgaos: {
    actividadeCom: SanitizedActividadeOrgao[] | null;
    actividadeGT: SanitizedActividadeOrgao[] | null;
    actividadeSCom: SanitizedActividadeOrgao[] | null;
  } | null;
}

export interface DbDeclaredProfile {
  deputy_id: string;
  cadastro_id: number;
  legislature: number;
  profession: string | null;
  source_url: string;
  synced_at: string;
}

export interface DbDeclaredPosition {
  deputy_id: string;
  legislature: number;
  external_id: number;
  description: string;
  is_former: boolean;
  sort_order: number;
  synced_at: string;
}

export interface DbParliamentaryOrgan {
  deputy_id: string;
  legislature: number;
  organ_type: ParliamentaryOrganType;
  organ_external_id: number;
  organ_acronym: string | null;
  organ_name: string;
  membership_type: string | null;
  roles: string[];
  synced_at: string;
}

export interface TransformedInterests {
  profiles: DbDeclaredProfile[];
  positions: DbDeclaredPosition[];
  organs: DbParliamentaryOrgan[];
  matchedCount: number;
  unmatchedCount: number;
}

export interface TransformInterestsOptions {
  legislature?: number;
  legislatureRoman?: string;
  syncedAt?: string;
}

const REDACTED = '[removido]';

// Match http(s)://... or www.... without consuming surrounding brackets or quotes.
const URL_REGEX = /\b(?:https?:\/\/|www\.)[^\s<>()[\]{}"'`]+/gi;
const TRAILING_PUNCT_REGEX = /[.,;:!?]+$/;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// Sequences of 9 or more digits allowing spaces, dots, or dashes between digits
// (and an optional leading + for country codes). Years (4 digits) and date ranges
// like "2015-2019" (8 digits) are not matched and survive intact.
const LONG_DIGITS_REGEX = /(?:\+\s*)?(?<!\d)\d(?:[ .-]+\d|\d){8,}(?!\d)/g;

/**
 * Redact URLs, email addresses, and 9+ digit sequences (phone/tax numbers)
 * from free-text fields before storage.
 */
export function redactSensitiveText(text: string): string {
  const withoutUrls = text.replace(URL_REGEX, (match) => {
    const trailing = match.match(TRAILING_PUNCT_REGEX)?.[0] ?? '';
    return `${REDACTED}${trailing}`;
  });
  const withoutEmails = withoutUrls.replace(EMAIL_REGEX, REDACTED);
  return withoutEmails.replace(LONG_DIGITS_REGEX, REDACTED);
}

/** Remove UTF-8 BOM if present. */
export function stripBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

/** Normalize Parliament fields that may be null, a single object, or an array. */
export function normalizeToArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** Parse raw RegistoBiografico JSON text (handling UTF-8 BOM and single-object payloads). */
export function parseRegistoBiografico(rawText: string): ParliamentRegistoBiograficoRecord[] {
  const parsed: unknown = JSON.parse(stripBom(rawText));
  if (Array.isArray(parsed)) {
    return parsed as ParliamentRegistoBiograficoRecord[];
  }
  if (parsed && typeof parsed === 'object') {
    return [parsed as ParliamentRegistoBiograficoRecord];
  }
  throw new Error('Unexpected registo_biografico payload shape');
}

function parseIntId(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.trunc(value) : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number.parseInt(value.trim(), 10);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** Trim and redact any free-text field we store. */
export function cleanText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return redactSensitiveText(trimmed);
}

function cleanCode(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildOfficialBiographyUrl(cadastroId: number): string {
  return `https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=${cadastroId}`;
}

function sanitizeOrganList(
  value: ParliamentActividadeOrgao | ParliamentActividadeOrgao[] | null | undefined
): SanitizedActividadeOrgao[] | null {
  const items: SanitizedActividadeOrgao[] = [];
  for (const item of normalizeToArray(value)) {
    if (!item || typeof item !== 'object') continue;
    const orgId = parseIntId(item.orgId);
    const orgDes = cleanText(item.orgDes);
    if (orgId === null || !orgDes) continue;

    const roles: Array<{ tiaDes: string }> = [];
    const seenRoles = new Set<string>();
    for (const cargo of normalizeToArray(item.cargoDes)) {
      const label = cleanText(cargo?.tiaDes);
      if (label && !seenRoles.has(label)) {
        seenRoles.add(label);
        roles.push({ tiaDes: label });
      }
    }

    items.push({
      orgId,
      orgSigla: cleanText(item.orgSigla),
      orgDes,
      legDes: cleanCode(item.legDes),
      timDes: cleanText(item.timDes),
      cargoDes: roles.length > 0 ? roles : null,
    });
  }

  return items.length > 0 ? items : null;
}

/**
 * Strip a raw Parliament RegistoBiografico download down to ONLY allowlisted
 * public-role keys and redact sensitive free-text patterns.
 *
 * Called immediately after HTTP download so private fields (birth date, sex,
 * family, address, contacts) never touch disk, cache, validation, or archive.
 */
export function sanitizeRegistoBiograficoSnapshot(
  rawText: string
): SanitizedRegistoBiograficoRecord[] {
  const rawRecords = parseRegistoBiografico(rawText);
  const sanitized: SanitizedRegistoBiograficoRecord[] = [];

  for (const record of rawRecords) {
    if (!record || typeof record !== 'object') continue;
    const cadId = parseIntId(record.CadId);
    if (cadId === null) continue;

    const cargos: SanitizedCargoFuncao[] = [];
    for (const cargo of normalizeToArray(record.CadCargosFuncoes)) {
      if (!cargo || typeof cargo !== 'object') continue;
      const funId = parseIntId(cargo.FunId);
      const funDes = cleanText(cargo.FunDes);
      if (funId === null || !funDes) continue;

      cargos.push({
        FunId: funId,
        FunDes: funDes,
        FunAntiga: cleanCode(cargo.FunAntiga),
        FunOrdem: parseIntId(cargo.FunOrdem) ?? 0,
      });
    }

    const rawOrgaos = record.CadActividadeOrgaos;
    const orgaos =
      rawOrgaos && typeof rawOrgaos === 'object'
        ? {
            actividadeCom: sanitizeOrganList(rawOrgaos.actividadeCom),
            actividadeGT: sanitizeOrganList(rawOrgaos.actividadeGT),
            actividadeSCom: sanitizeOrganList(rawOrgaos.actividadeSCom),
          }
        : null;

    sanitized.push({
      CadId: cadId,
      CadProfissao: cleanText(record.CadProfissao),
      CadCargosFuncoes: cargos.length > 0 ? cargos : null,
      CadActividadeOrgaos: orgaos,
    });
  }

  return sanitized;
}

/**
 * Safely load and parse an optional registo_biografico snapshot file.
 * Returns null and logs a warning if the file is missing or malformed,
 * so the rest of the transform pipeline continues without aborting.
 */
export async function loadOptionalRegistoBiografico(
  filePath: string
): Promise<ParliamentRegistoBiograficoRecord[] | null> {
  try {
    const raw = await readFile(filePath, 'utf8');
    return parseRegistoBiografico(raw);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      console.log('  ⊘ registo_biografico.json not present in snapshot');
      return null;
    }
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`  ⚠️ Failed to load/parse registo_biografico.json: ${message}`);
    return null;
  }
}

function extractOrganRoles(
  cargoDes: ParliamentOrgaoCargo | ParliamentOrgaoCargo[] | null | undefined
): string[] {
  const seen = new Set<string>();
  const roles: string[] = [];
  for (const item of normalizeToArray(cargoDes)) {
    const label = cleanText(item?.tiaDes);
    if (label && !seen.has(label)) {
      seen.add(label);
      roles.push(label);
    }
  }
  return roles;
}

const ORGAN_SOURCES: ReadonlyArray<{
  key: keyof ParliamentActividadeOrgaos;
  type: ParliamentaryOrganType;
}> = [
  { key: 'actividadeCom', type: 'commission' },
  { key: 'actividadeGT', type: 'working_group' },
  { key: 'actividadeSCom', type: 'subcommission' },
];

/**
 * Pure transform from RegistoBiografico records into normalized database rows,
 * keyed by deputy UUID (matched via CadId -> DepCadId map).
 */
export function transformRegistoBiograficoRecords(
  records: ParliamentRegistoBiograficoRecord[],
  cadastroIdToDeputyId: Map<number, string>,
  options: TransformInterestsOptions = {}
): TransformedInterests {
  const legislature = options.legislature ?? CURRENT_LEGISLATURE;
  const legislatureRoman = (options.legislatureRoman ?? CURRENT_LEGISLATURE_ROMAN).toUpperCase();
  const syncedAt = options.syncedAt ?? new Date().toISOString();

  const profilesByDeputy = new Map<string, DbDeclaredProfile>();
  const positionsByKey = new Map<string, DbDeclaredPosition>();
  const organsByKey = new Map<string, DbParliamentaryOrgan>();

  let matchedCount = 0;
  let unmatchedCount = 0;

  for (const record of records) {
    if (!record || typeof record !== 'object') continue;

    const cadastroId = parseIntId(record.CadId);
    if (cadastroId === null) {
      unmatchedCount++;
      continue;
    }

    const deputyId = cadastroIdToDeputyId.get(cadastroId);
    if (!deputyId) {
      unmatchedCount++;
      continue;
    }

    matchedCount++;

    profilesByDeputy.set(deputyId, {
      deputy_id: deputyId,
      cadastro_id: cadastroId,
      legislature,
      profession: cleanText(record.CadProfissao),
      source_url: buildOfficialBiographyUrl(cadastroId),
      synced_at: syncedAt,
    });

    for (const cargo of normalizeToArray(record.CadCargosFuncoes)) {
      if (!cargo || typeof cargo !== 'object') continue;
      const funId = parseIntId(cargo.FunId);
      const description = cleanText(cargo.FunDes);
      if (funId === null || !description) continue;

      const sortOrder = parseIntId(cargo.FunOrdem) ?? 0;
      const isFormer = cleanCode(cargo.FunAntiga)?.toUpperCase() === 'S';

      positionsByKey.set(`${deputyId}:${legislature}:${funId}`, {
        deputy_id: deputyId,
        legislature,
        external_id: funId,
        description,
        is_former: isFormer,
        sort_order: sortOrder,
        synced_at: syncedAt,
      });
    }

    const actividade = record.CadActividadeOrgaos;
    if (actividade && typeof actividade === 'object') {
      for (const { key, type } of ORGAN_SOURCES) {
        for (const item of normalizeToArray(actividade[key])) {
          if (!item || typeof item !== 'object') continue;
          const legDes = cleanCode(item.legDes)?.toUpperCase();
          if (legDes !== legislatureRoman) continue;

          const organExternalId = parseIntId(item.orgId);
          const organName = cleanText(item.orgDes);
          if (organExternalId === null || !organName) continue;

          organsByKey.set(`${deputyId}:${legislature}:${type}:${organExternalId}`, {
            deputy_id: deputyId,
            legislature,
            organ_type: type,
            organ_external_id: organExternalId,
            organ_acronym: cleanText(item.orgSigla),
            organ_name: organName,
            membership_type: cleanText(item.timDes),
            roles: extractOrganRoles(item.cargoDes),
            synced_at: syncedAt,
          });
        }
      }
    }
  }

  return {
    profiles: Array.from(profilesByDeputy.values()),
    positions: Array.from(positionsByKey.values()),
    organs: Array.from(organsByKey.values()),
    matchedCount,
    unmatchedCount,
  };
}

export interface InterestsDbClient {
  from(table: string): {
    select(
      columns: string,
      options?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean }
    ): {
      eq(
        column: string,
        value: unknown
      ): PromiseLike<{ count: number | null; error: { message: string } | null }>;
    };
    upsert(
      rows: Record<string, unknown>[],
      options: { onConflict: string }
    ): PromiseLike<{ error: { message: string } | null }>;
    delete(): {
      eq(
        column: string,
        value: unknown
      ): {
        lt(column: string, value: unknown): PromiseLike<{ error: { message: string } | null }>;
      };
    };
  };
}

export const MIN_PRUNE_RATIO = 0.8;

/**
 * Only allow pruning stale rows when the incoming file covers at least 80% of
 * the profiles currently stored for the legislature, guarding against truncated files.
 */
export function shouldPruneStaleProfiles(incomingCount: number, existingCount: number): boolean {
  if (incomingCount <= 0) return false;
  if (existingCount <= 0) return true;
  return incomingCount >= existingCount * MIN_PRUNE_RATIO;
}

export interface TransformInterestsResult {
  matchedDeputies: number;
  unmatchedDeputies: number;
  profilesUpserted: number;
  positionsUpserted: number;
  organsUpserted: number;
  pruned: boolean;
  failed: number;
}

async function upsertInBatches<T extends Record<string, unknown>>(
  db: InterestsDbClient,
  table: string,
  rows: T[],
  onConflict: string,
  batchSize: number
): Promise<{ upserted: number; failed: number }> {
  let upserted = 0;
  let failed = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await db.from(table).upsert(batch, { onConflict });

    if (error) {
      console.error(`  ❌ Error upserting ${table} batch ${i}:`, error.message);
      failed += batch.length;
      continue;
    }

    upserted += batch.length;
  }

  return { upserted, failed };
}

/**
 * Idempotently syncs transformed Registo Biográfico records using the provided DB client.
 *
 * When the input file is valid and non-empty (at least one matched deputy) and all
 * upserts succeed, deletes rows older than this run's synced_at across all three tables
 * for the legislature—removing both items dropped from a deputy's record and deputies
 * who left the published file. Never deletes on an empty or failed file/run.
 */
export async function syncDeputyInterestsWithDb(
  db: InterestsDbClient,
  records: ParliamentRegistoBiograficoRecord[],
  cadastroIdToDeputyId: Map<number, string>,
  options: TransformInterestsOptions = {}
): Promise<TransformInterestsResult> {
  const legislature = options.legislature ?? CURRENT_LEGISLATURE;
  const batchSize = BATCH_CONFIG.dbBatchSize;

  if (!Array.isArray(records) || records.length === 0) {
    return {
      matchedDeputies: 0,
      unmatchedDeputies: 0,
      profilesUpserted: 0,
      positionsUpserted: 0,
      organsUpserted: 0,
      pruned: false,
      failed: 0,
    };
  }

  const transformed = transformRegistoBiograficoRecords(records, cadastroIdToDeputyId, {
    ...options,
    legislature,
  });

  if (transformed.profiles.length === 0) {
    return {
      matchedDeputies: 0,
      unmatchedDeputies: transformed.unmatchedCount,
      profilesUpserted: 0,
      positionsUpserted: 0,
      organsUpserted: 0,
      pruned: false,
      failed: 0,
    };
  }

  // Count currently stored profiles BEFORE upserting so we can guard pruning against truncated files.
  const { count: existingProfileCount, error: countError } = await db
    .from('deputy_declared_profiles')
    .select('id', { count: 'exact', head: true })
    .eq('legislature', legislature);

  const profileResult = await upsertInBatches(
    db,
    'deputy_declared_profiles',
    transformed.profiles as unknown as Record<string, unknown>[],
    'deputy_id,legislature',
    batchSize
  );

  const positionResult = await upsertInBatches(
    db,
    'deputy_declared_positions',
    transformed.positions as unknown as Record<string, unknown>[],
    'deputy_id,legislature,external_id',
    batchSize
  );

  const organResult = await upsertInBatches(
    db,
    'deputy_parliamentary_organs',
    transformed.organs as unknown as Record<string, unknown>[],
    'deputy_id,legislature,organ_type,organ_external_id',
    batchSize
  );

  const totalFailed = profileResult.failed + positionResult.failed + organResult.failed;

  // Prune stale items AND deputies who left the source file, strictly when all upserts succeeded
  // AND the incoming file has at least 80% of the profiles currently stored for the legislature.
  const syncedAt = transformed.profiles[0]?.synced_at;
  let pruned = false;

  if (syncedAt && totalFailed === 0) {
    if (countError || existingProfileCount === null) {
      console.warn(
        `  ⚠️ Skipping stale pruning for registo_biografico: could not count stored profiles (${countError?.message ?? 'no count'})`
      );
    } else if (!shouldPruneStaleProfiles(transformed.profiles.length, existingProfileCount)) {
      console.warn(
        `  ⚠️ Skipping stale pruning for registo_biografico: incoming file has ${transformed.profiles.length} profiles (< 80% of ${existingProfileCount} stored for legislature ${legislature})`
      );
    } else {
      pruned = true;
      for (const table of [
        'deputy_declared_positions',
        'deputy_parliamentary_organs',
        'deputy_declared_profiles',
      ] as const) {
        const { error } = await db
          .from(table)
          .delete()
          .eq('legislature', legislature)
          .lt('synced_at', syncedAt);
        if (error) {
          console.warn(`  ⚠️ Failed to prune stale ${table}:`, error.message);
        }
      }
    }
  }

  return {
    matchedDeputies: transformed.matchedCount,
    unmatchedDeputies: transformed.unmatchedCount,
    profilesUpserted: profileResult.upserted,
    positionsUpserted: positionResult.upserted,
    organsUpserted: organResult.upserted,
    pruned,
    failed: totalFailed,
  };
}
