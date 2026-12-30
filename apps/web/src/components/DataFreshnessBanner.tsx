import { formatPortugueseDate } from '@/services/freshness/freshness';
import { useDataFreshness } from '@/services/freshness/useDataFreshness';

/**
 * Says so on every page when the data has not been updated for a while.
 * A transparency site that silently shows old numbers is worse than no site.
 */
export function DataFreshnessBanner() {
  const { freshness } = useDataFreshness();

  if (!freshness?.isStale) return null;

  return (
    <div
      data-under-menu
      role="status"
      className="border-ink border-y-2 bg-yellow px-4 py-2 text-center text-ink text-sm"
    >
      <strong>Dados desatualizados.</strong> A última atualização a partir do Parlamento foi a{' '}
      {formatPortugueseDate(freshness.lastSyncedAt)} ({freshness.ageDays}{' '}
      {freshness.ageDays === 1 ? 'dia' : 'dias'}). Os números podem não refletir a atividade
      recente.
    </div>
  );
}
