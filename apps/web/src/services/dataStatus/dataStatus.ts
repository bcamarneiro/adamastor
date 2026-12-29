import { CURRENT_LEGISLATURE_ROMAN } from 'shared';
import { formatMoment } from '@/lib/formatMoment';

/** Datasets unchecked for more than 48 hours are flagged plainly on /dados. */
export const DATASET_STALE_AFTER_HOURS = 48;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const PARLIAMENT_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
export const PARLIAMENT_ATTENDANCE_URL =
  'https://www.parlamento.pt/DeputadoGP/Paginas/reunioesplenarias.aspx';
export const PARLIAMENT_BIOGRAPHY_URL =
  'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx';

export interface SyncStateRow {
  dataset: string;
  hash: string;
  file_size: number | null;
  last_synced_at: string | null;
  last_changed_at: string | null;
}

export interface DataStatusSummary {
  active_deputies_total: number;
  deputies_total: number;
  parties_total: number;
  districts_total: number;
  initiatives_total: number;
  party_votes_total: number;
  plenary_meetings_total: number;
  plenary_attendance_total: number;
  deputy_biographies_total: number;
  deputy_roles_total: number;
  deputy_party_history_total: number;
  deputy_status_history_total: number;
  latest_attendance_at: string | null;
  latest_biography_at: string | null;
  deputies_without_photo: number;
  deputies_without_biography: number;
  deputies_without_attendance: number;
  initiatives_without_votes: number;
  votes_without_party_detail: number;
}

export interface DatasetStatusItem {
  id: string;
  officialName: string;
  sourceLabel: string;
  sourceUrl: string;
  kind: 'open-data' | 'scraped';
  scope: string;
  lastCheckedAt: string | null;
  lastChangedAt: string | null;
  fileSizeBytes: number | null;
  isStale: boolean;
  recordsHeld: string;
  note?: string;
}

export interface DataGapItem {
  id:
    | 'deputies_without_photo'
    | 'deputies_without_biography'
    | 'deputies_without_attendance'
    | 'initiatives_without_votes'
    | 'votes_without_party_detail';
  label: string;
  scope: string;
  missingCount: number | null;
  totalCount: number | null;
  explanation: string;
  sourceLabel: string;
  sourceUrl: string;
}

const numberFormat = new Intl.NumberFormat('pt-PT');

export function formatCount(value: number): string {
  return numberFormat.format(value);
}

/** True when `isoDate` is a valid timestamp older than 48 hours relative to `now`. */
export function isDatasetStale(
  isoDate: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!isoDate) return false;
  const time = new Date(isoDate).getTime();
  if (!Number.isFinite(time)) return false;
  return now.getTime() - time > DATASET_STALE_AFTER_HOURS * HOUR_MS;
}

/**
 * Relative day count in European Portuguese ("há 0 dias", "há 1 dia", "há 5 dias").
 * Returns null if `isoDate` is absent or invalid.
 */
export function formatRelativeDays(
  isoDate: string | null | undefined,
  now: Date = new Date()
): string | null {
  if (!isoDate) return null;
  const time = new Date(isoDate).getTime();
  if (!Number.isFinite(time)) return null;
  const days = Math.max(0, Math.floor((now.getTime() - time) / DAY_MS));
  return days === 1 ? 'há 1 dia' : `há ${days} dias`;
}

/** Absolute date in Lisbon time plus relative days, or "sem dados". */
export function formatDateWithAge(
  isoDate: string | null | undefined,
  now: Date = new Date()
): string {
  if (!isoDate) return 'sem dados';
  const time = new Date(isoDate).getTime();
  if (!Number.isFinite(time)) return 'sem dados';
  const relative = formatRelativeDays(isoDate, now);
  return `${formatMoment(isoDate)} (${relative})`;
}

/** Human-readable file size in Portuguese, or "sem dados". */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return 'sem dados';
  }
  if (bytes < 1024) return `${formatCount(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024)
    return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 }).format(kb)} KB`;
  const mb = kb / 1024;
  return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 }).format(mb)} MB`;
}

/**
 * Combine `sync_state` rows and the SQL `data_status_summary` into the dataset cards shown on /dados.
 * Missing summary values always render as "sem dados", never as zero.
 */
export function buildDatasetStatuses(
  syncRows: readonly SyncStateRow[],
  summary: DataStatusSummary | null,
  now: Date = new Date()
): DatasetStatusItem[] {
  const byDataset = new Map(syncRows.map((row) => [row.dataset, row]));
  const leg = `${CURRENT_LEGISLATURE_ROMAN} Legislatura`;

  const infoBase = byDataset.get('informacao_base');
  const iniciativas = byDataset.get('iniciativas');
  const atividades = byDataset.get('atividades');
  const agenda = byDataset.get('agenda');

  return [
    {
      id: 'informacao_base',
      officialName: `Informação Base (${leg})`,
      sourceLabel: 'Dados Abertos — Informação Base (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
      kind: 'open-data',
      scope: `${leg}: deputados, grupos parlamentares e círculos eleitorais`,
      lastCheckedAt: infoBase?.last_synced_at ?? null,
      lastChangedAt: infoBase?.last_changed_at ?? null,
      fileSizeBytes: infoBase?.file_size ?? null,
      isStale: isDatasetStale(infoBase?.last_synced_at, now),
      recordsHeld: summary
        ? `${formatCount(summary.active_deputies_total)} deputados em funções (${formatCount(summary.deputies_total)} no registo da ${leg}), ${formatCount(summary.parties_total)} partidos, ${formatCount(summary.districts_total)} círculos eleitorais`
        : 'sem dados',
    },
    {
      id: 'iniciativas',
      officialName: `Iniciativas (${leg})`,
      sourceLabel: 'Dados Abertos — Iniciativas (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
      kind: 'open-data',
      scope: `${leg}: iniciativas legislativas e votações por grupo parlamentar`,
      lastCheckedAt: iniciativas?.last_synced_at ?? null,
      lastChangedAt: iniciativas?.last_changed_at ?? null,
      fileSizeBytes: iniciativas?.file_size ?? null,
      isStale: isDatasetStale(iniciativas?.last_synced_at, now),
      recordsHeld: summary
        ? `${formatCount(summary.initiatives_total)} iniciativas e ${formatCount(summary.party_votes_total)} votações por grupo parlamentar`
        : 'sem dados',
    },
    {
      id: 'atividades',
      officialName: `Atividades Parlamentares (${leg})`,
      sourceLabel: 'Dados Abertos — Atividades (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
      kind: 'open-data',
      scope: `${leg}: debates e intervenções agregadas por partido`,
      lastCheckedAt: atividades?.last_synced_at ?? null,
      lastChangedAt: atividades?.last_changed_at ?? null,
      fileSizeBytes: atividades?.file_size ?? null,
      isStale: isDatasetStale(atividades?.last_synced_at, now),
      recordsHeld:
        atividades?.file_size != null
          ? `Ficheiro validado (${formatFileSize(atividades.file_size)}); totais de intervenções agregados por partido`
          : 'sem dados',
      note: 'O Parlamento publica intervenções em debates por partido, não por deputado. O site mostra apenas os totais de partido.',
    },
    {
      id: 'agenda',
      officialName: 'Agenda Parlamentar',
      sourceLabel: 'Dados Abertos — Agenda Parlamentar (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
      kind: 'open-data',
      scope: 'Calendário de sessões e eventos parlamentares publicados nos Dados Abertos',
      lastCheckedAt: agenda?.last_synced_at ?? null,
      lastChangedAt: agenda?.last_changed_at ?? null,
      fileSizeBytes: agenda?.file_size ?? null,
      isStale: isDatasetStale(agenda?.last_synced_at, now),
      recordsHeld:
        agenda?.file_size != null
          ? `Ficheiro verificado (${formatFileSize(agenda.file_size)}); sem tabela própria na base de dados`
          : 'sem dados',
    },
    {
      id: 'presencas_plenarias',
      officialName: `Presenças em Reuniões Plenárias (${leg})`,
      sourceLabel: 'Reuniões Plenárias (parlamento.pt)',
      sourceUrl: PARLIAMENT_ATTENDANCE_URL,
      kind: 'scraped',
      scope: `${leg}: apenas reuniões plenárias (não inclui comissões)`,
      lastCheckedAt: summary?.latest_attendance_at ?? null,
      lastChangedAt: summary?.latest_attendance_at ?? null,
      fileSizeBytes: null,
      isStale: false,
      recordsHeld: summary
        ? `${formatCount(summary.plenary_meetings_total)} reuniões plenárias e ${formatCount(summary.plenary_attendance_total)} registos de presença`
        : 'sem dados',
      note: 'Recolhido das páginas públicas de presenças em parlamento.pt. A data indica o último registo guardado na base de dados.',
    },
    {
      id: 'biografias',
      officialName: `Biografias dos Deputados (${leg})`,
      sourceLabel: 'Biografias de Deputados (parlamento.pt)',
      sourceUrl: PARLIAMENT_BIOGRAPHY_URL,
      kind: 'scraped',
      scope: `${leg}: profissão, habilitações e dados biográficos dos deputados em funções`,
      lastCheckedAt: summary?.latest_biography_at ?? null,
      lastChangedAt: summary?.latest_biography_at ?? null,
      fileSizeBytes: null,
      isStale: false,
      recordsHeld: summary
        ? `${formatCount(summary.deputy_biographies_total)} biografias de ${formatCount(summary.active_deputies_total)} deputados em funções`
        : 'sem dados',
      note: 'Recolhido das páginas biográficas em parlamento.pt com renovação periódica. A data indica a última biografia recolhida.',
    },
  ];
}

/**
 * Pure TypeScript mirror of the SQL gaps in `data_status_summary`.
 * Every gap carries its exact scope and neutral wording.
 */
export function buildDataGaps(summary: DataStatusSummary | null): DataGapItem[] {
  const leg = `${CURRENT_LEGISLATURE_ROMAN} Legislatura`;

  return [
    {
      id: 'deputies_without_photo',
      label: 'Deputados em funções sem fotografia guardada',
      scope: `Deputados em funções na ${leg}`,
      missingCount: summary ? summary.deputies_without_photo : null,
      totalCount: summary ? summary.active_deputies_total : null,
      explanation:
        'Acontece quando o retrato oficial ainda não está disponível ou não foi associado ao registo do deputado.',
      sourceLabel: 'Dados Abertos — Informação Base (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
    },
    {
      id: 'deputies_without_biography',
      label: 'Deputados em funções sem biografia recolhida',
      scope: `Deputados em funções na ${leg}`,
      missingCount: summary ? summary.deputies_without_biography : null,
      totalCount: summary ? summary.active_deputies_total : null,
      explanation:
        'A biografia é recolhida a partir do identificador biográfico (BID) em parlamento.pt; deputados recentes ou sem página associada podem ainda não ter registo.',
      sourceLabel: 'Biografias de Deputados (parlamento.pt)',
      sourceUrl: PARLIAMENT_BIOGRAPHY_URL,
    },
    {
      id: 'deputies_without_attendance',
      label: 'Deputados em funções sem registos de presença em plenário',
      scope: `Apenas reuniões plenárias da ${leg}`,
      missingCount: summary ? summary.deputies_without_attendance : null,
      totalCount: summary ? summary.active_deputies_total : null,
      explanation:
        'Pode ocorrer quando um deputado tomou posse recentemente ou quando o nome na lista de presenças de parlamento.pt ainda não foi associado ao seu registo. Nestes casos mostramos «sem dados», nunca 0 %.',
      sourceLabel: 'Reuniões Plenárias (parlamento.pt)',
      sourceUrl: PARLIAMENT_ATTENDANCE_URL,
    },
    {
      id: 'initiatives_without_votes',
      label: 'Iniciativas sem qualquer votação registada',
      scope: 'Iniciativas guardadas na base de dados',
      missingCount: summary ? summary.initiatives_without_votes : null,
      totalCount: summary ? summary.initiatives_total : null,
      explanation:
        'Muitas iniciativas encontram-se em apreciação em comissão, aguardam agendamento ou foram retiradas antes de irem a votação.',
      sourceLabel: 'Dados Abertos — Iniciativas (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
    },
    {
      id: 'votes_without_party_detail',
      label: 'Votações sem detalhe por grupo parlamentar',
      scope: 'Votações registadas na base de dados',
      missingCount: summary ? summary.votes_without_party_detail : null,
      totalCount: summary ? summary.party_votes_total : null,
      explanation:
        'O Parlamento publica algumas votações apenas com o resultado final (por exemplo, aprovado ou unânime), sem discriminar o sentido de voto por grupo parlamentar.',
      sourceLabel: 'Dados Abertos — Iniciativas (parlamento.pt)',
      sourceUrl: PARLIAMENT_OPEN_DATA_URL,
    },
  ];
}
