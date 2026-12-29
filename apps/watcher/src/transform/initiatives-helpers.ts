/**
 * Pure helpers for the initiatives transform.
 *
 * Extracted from `initiatives.ts` so the HTML vote-detail parser, the
 * status-event picker, and the DB row mapper can be unit-tested without importing supabase.
 */

import { CURRENT_LEGISLATURE } from 'shared';

export interface ParliamentEvento {
  EvtId: string;
  OevId: string;
  Fase: string;
  CodigoFase: string;
  DataFase: string;
  Votacao: unknown[] | null;
}

export interface ParliamentIniciativaLite {
  IniEventos?: ParliamentEvento[];
}

export interface ParliamentIniciativaRow extends ParliamentIniciativaLite {
  IniId: number | string;
  IniDescTipo: string;
  IniNr?: string;
  IniTitulo?: string;
  IniLeg?: string;
}

export interface DbInitiativeRow {
  external_id: string;
  type: string;
  number: string | undefined;
  title: string;
  status: string | undefined;
  submitted_at: string | undefined;
  legislature: number;
}

const ROMAN_TO_NUMBER: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
  XIII: 13,
  XIV: 14,
  XV: 15,
  XVI: 16,
  XVII: 17,
  XVIII: 18,
  XIX: 19,
  XX: 20,
};

/**
 * Parse an initiative's `IniLeg` value (e.g. "XVII" or "17") into a legislature number,
 * falling back to the pipeline's detected legislature (or `CURRENT_LEGISLATURE`).
 */
export function parseInitiativeLegislature(
  iniLeg: string | undefined,
  fallback: number = CURRENT_LEGISLATURE
): number {
  const trimmed = iniLeg?.trim().toUpperCase();
  if (!trimmed) return fallback;

  const mapped = ROMAN_TO_NUMBER[trimmed];
  if (mapped !== undefined) {
    return mapped;
  }

  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    if (parsed > 0) return parsed;
  }

  return fallback;
}

/**
 * Map a raw Parliament initiative into the database upsert payload.
 * Always writes `legislature` explicitly so `ON CONFLICT (external_id) DO UPDATE`
 * corrects rows that were previously inserted with an outdated column default.
 */
export function toDbInitiative(
  ini: ParliamentIniciativaRow,
  defaultLegislature: number = CURRENT_LEGISLATURE
): DbInitiativeRow {
  return {
    external_id: String(ini.IniId),
    type: ini.IniDescTipo,
    number: ini.IniNr || undefined,
    title: (ini.IniTitulo || 'Sem título').substring(0, 500),
    status: getInitiativeStatus(ini),
    submitted_at: ini.IniEventos?.find((e) => e.CodigoFase === '10')?.DataFase || undefined,
    legislature: parseInitiativeLegislature(ini.IniLeg, defaultLegislature),
  };
}

/**
 * Parse a Parliament `detalhe` HTML string into per-stance party lists.
 *
 * Input format (real shape, with raw HTML and inconsistent spacing):
 *   "A Favor: <I>PSD</I>, <I> CDS-PP</I><BR>Contra:<I>CH</I>, <I> BE</I><BR>Abstenção:<I>PS</I>"
 */
export function parsePartyVoteDetail(detalhe: string): {
  favor: string[];
  against: string[];
  abstain: string[];
} {
  const result = { favor: [] as string[], against: [] as string[], abstain: [] as string[] };

  const clean = detalhe
    .replace(/<BR>/gi, '\n')
    .replace(/<\/?I>/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();

  const lines = clean.split('\n');

  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    let parties: string[] = [];

    const colonIndex = line.indexOf(':');
    if (colonIndex > -1) {
      const partyPart = line.substring(colonIndex + 1);
      parties = partyPart
        .split(',')
        .map((p) => p.trim())
        .filter((p) => p.length > 0 && p.length < 20); // Sanity check
    }

    if (lowerLine.startsWith('a favor')) {
      result.favor = parties;
    } else if (lowerLine.startsWith('contra')) {
      result.against = parties;
    } else if (lowerLine.startsWith('abstenção') || lowerLine.startsWith('abstencao')) {
      result.abstain = parties;
    }
  }

  return result;
}

/**
 * Pick the latest event's `Fase` (status label) for an initiative.
 *
 * Sorted lexicographically by `DataFase` (ISO dates compare correctly that way).
 */
export function getInitiativeStatus(ini: ParliamentIniciativaLite): string | undefined {
  if (!ini.IniEventos || ini.IniEventos.length === 0) return undefined;

  const sorted = [...ini.IniEventos].sort((a, b) =>
    (a.DataFase || '').localeCompare(b.DataFase || '')
  );
  return sorted[sorted.length - 1]?.Fase;
}

/**
 * The source marks a unanimous vote with the literal string "unanime" and
 * leaves the field null otherwise. Older exports used "Sim".
 */
export function isUnanimousVote(unanime: string | null | undefined): boolean {
  if (!unanime) return false;
  const value = unanime
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return value === 'unanime' || value === 'sim';
}
