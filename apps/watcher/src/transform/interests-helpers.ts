/**
 * Pure transformation helpers for Parliament's Registo Biográfico open data
 * (RegistoBiograficoXVII_json.txt).
 *
 * Only public-role fields are extracted via an explicit allowlist:
 * - CadProfissao (professional activity)
 * - CadCargosFuncoes (declared positions/functions with FunAntiga current/former marker)
 * - CadActividadeOrgaos (commissions, working groups, subcommissions for the legislature)
 *
 * Personal/private fields (e.g. CadDtNascimento, CadSexo, marital status, spouse/family,
 * home address, contact details) are intentionally ignored and never included in outputs.
 */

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
  // Allow arbitrary extra properties on raw Parliament payloads so callers can pass
  // unmodified JSON; everything outside the allowlist above is dropped.
  [key: string]: unknown;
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
  return [];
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

function cleanText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildOfficialBiographyUrl(cadastroId: number): string {
  return `https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=${cadastroId}`;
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
 * Pure transform from raw RegistoBiografico records into normalized database rows,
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

    // Profile (explicit allowlist: cadastro_id + profession only; no birth date / PII)
    profilesByDeputy.set(deputyId, {
      deputy_id: deputyId,
      cadastro_id: cadastroId,
      legislature,
      profession: cleanText(record.CadProfissao),
      source_url: buildOfficialBiographyUrl(cadastroId),
      synced_at: syncedAt,
    });

    // Declared positions / functions (CadCargosFuncoes)
    for (const cargo of normalizeToArray(record.CadCargosFuncoes)) {
      if (!cargo || typeof cargo !== 'object') continue;
      const funId = parseIntId(cargo.FunId);
      const description = cleanText(cargo.FunDes);
      if (funId === null || !description) continue;

      const sortOrder = parseIntId(cargo.FunOrdem) ?? 0;
      const isFormer = cleanText(cargo.FunAntiga)?.toUpperCase() === 'S';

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

    // Parliamentary organs / committees (CadActividadeOrgaos) for the current legislature
    const actividade = record.CadActividadeOrgaos;
    if (actividade && typeof actividade === 'object') {
      for (const { key, type } of ORGAN_SOURCES) {
        for (const item of normalizeToArray(actividade[key])) {
          if (!item || typeof item !== 'object') continue;
          const legDes = cleanText(item.legDes)?.toUpperCase();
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
    upsert(
      rows: Record<string, unknown>[],
      options: { onConflict: string }
    ): PromiseLike<{ error: { message: string } | null }>;
    delete(): {
      eq(
        column: string,
        value: unknown
      ): {
        in(
          column: string,
          values: unknown[]
        ): {
          lt(column: string, value: unknown): PromiseLike<{ error: { message: string } | null }>;
        };
      };
    };
  };
}

export interface TransformInterestsResult {
  matchedDeputies: number;
  unmatchedDeputies: number;
  profilesUpserted: number;
  positionsUpserted: number;
  organsUpserted: number;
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
 * Kept in helpers so unit tests can verify idempotency without importing live Supabase env vars.
 */
export async function syncDeputyInterestsWithDb(
  db: InterestsDbClient,
  records: ParliamentRegistoBiograficoRecord[],
  cadastroIdToDeputyId: Map<number, string>,
  options: TransformInterestsOptions = {}
): Promise<TransformInterestsResult> {
  const legislature = options.legislature ?? CURRENT_LEGISLATURE;
  const batchSize = BATCH_CONFIG.dbBatchSize;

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
      failed: 0,
    };
  }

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

  const syncedAt = transformed.profiles[0]?.synced_at;
  if (syncedAt) {
    const matchedDeputyIds = transformed.profiles.map((p) => p.deputy_id);

    if (positionResult.failed === 0) {
      for (let i = 0; i < matchedDeputyIds.length; i += batchSize) {
        const idBatch = matchedDeputyIds.slice(i, i + batchSize);
        const { error } = await db
          .from('deputy_declared_positions')
          .delete()
          .eq('legislature', legislature)
          .in('deputy_id', idBatch)
          .lt('synced_at', syncedAt);
        if (error) {
          console.warn('  ⚠️ Failed to prune stale deputy_declared_positions:', error.message);
        }
      }
    }

    if (organResult.failed === 0) {
      for (let i = 0; i < matchedDeputyIds.length; i += batchSize) {
        const idBatch = matchedDeputyIds.slice(i, i + batchSize);
        const { error } = await db
          .from('deputy_parliamentary_organs')
          .delete()
          .eq('legislature', legislature)
          .in('deputy_id', idBatch)
          .lt('synced_at', syncedAt);
        if (error) {
          console.warn('  ⚠️ Failed to prune stale deputy_parliamentary_organs:', error.message);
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
    failed: profileResult.failed + positionResult.failed + organResult.failed,
  };
}
