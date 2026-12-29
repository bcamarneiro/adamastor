import type { DeputyListItem } from '../../lib/deputyIndicators';
import { DeputyRoll } from './DeputyRoll';

interface PartyDeputyListProps {
  partyAcronym: string;
  deputies: DeputyListItem[];
  isLoading: boolean;
}

export function PartyDeputyList({ partyAcronym, deputies, isLoading }: PartyDeputyListProps) {
  return (
    <DeputyRoll
      title={`Deputados do ${partyAcronym}`}
      emptyMessage="Não foram encontrados deputados ativos para este partido."
      deputies={deputies}
      isLoading={isLoading}
    />
  );
}
