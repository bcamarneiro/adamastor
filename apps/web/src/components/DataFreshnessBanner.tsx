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
      role="status"
      className="fixed bottom-0 left-0 right-0 z-50 bg-warning-3 text-warning-12 border-t border-warning-6 px-4 py-2 text-sm text-center font-sans"
    >
      <strong>Dados desactualizados.</strong> A última actualização a partir do Parlamento foi a{' '}
      {formatPortugueseDate(freshness.lastSyncedAt)} ({freshness.ageDays}{' '}
      {freshness.ageDays === 1 ? 'dia' : 'dias'}). Os números podem não reflectir a actividade
      recente.
    </div>
  );
}
