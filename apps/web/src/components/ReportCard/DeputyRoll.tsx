import { OfficialSource } from '@/components/DataSource';
import { LoadingState } from '@/components/data';
import { Section } from '@/components/layout/Section';
import type { DeputyListItem } from '../../lib/deputyIndicators';
import { DeputyCard } from './DeputyCard';

interface DeputyRollProps {
  title: string;
  emptyMessage: string;
  deputies: DeputyListItem[];
  isLoading: boolean;
}

/** The deputies of one constituency or one party, in alphabetical order. */
export function DeputyRoll({ title, emptyMessage, deputies, isLoading }: DeputyRollProps) {
  const plural = deputies.length !== 1 ? 's' : '';
  const count = `${deputies.length} deputado${plural} ativo${plural}, por ordem alfabética.`;

  return (
    <Section
      title={title}
      note={
        !isLoading && deputies.length > 0 ? (
          <>
            {count} <OfficialSource />
          </>
        ) : undefined
      }
    >
      {isLoading && <LoadingState count={8} />}
      {!isLoading && deputies.length === 0 && <p>{emptyMessage}</p>}
      {!isLoading && deputies.length > 0 && (
        <div className="gap-x-10 md:columns-2">
          {deputies.map((deputy) => (
            <DeputyCard key={deputy.id} deputy={deputy} />
          ))}
        </div>
      )}
    </Section>
  );
}
