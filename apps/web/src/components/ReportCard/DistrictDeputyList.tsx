import type { DeputyListItem } from '../../lib/deputyIndicators';
import type { District } from '../../lib/supabase';
import { DeputyRoll } from './DeputyRoll';

interface DistrictDeputyListProps {
  district: District;
  deputies: DeputyListItem[];
  isLoading: boolean;
}

export function DistrictDeputyList({ district, deputies, isLoading }: DistrictDeputyListProps) {
  return (
    <DeputyRoll
      title={`Eleitos por ${district.name}`}
      emptyMessage="Não foram encontrados deputados ativos para este distrito."
      deputies={deputies}
      isLoading={isLoading}
    />
  );
}
