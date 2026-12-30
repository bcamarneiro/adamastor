import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { INITIATIVES_OPEN_DATA_URL } from '@/services/decrees/decrees';
import { formatPortugueseDate } from '@/services/freshness/freshness';

/** Source, scope and data date of the steps, the same wherever they are shown. */
export function DecreeStepsSource({ lastSyncedAt }: { lastSyncedAt: string | null | undefined }) {
  return (
    <>
      Âmbito: decretos da Assembleia da República da {CURRENT_LEGISLATURE_LABEL}. Dados atualizados
      a {lastSyncedAt ? formatPortugueseDate(new Date(lastSyncedAt)) : 'sem dados'}. Fonte:{' '}
      <a
        href={INITIATIVES_OPEN_DATA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="link"
      >
        Iniciativas no parlamento.pt
      </a>
      .
    </>
  );
}
