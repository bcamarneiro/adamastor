import { Picker } from '@/components/Comparison/Picker';
import type { DistrictStats } from '@/lib/supabase';
import { useDistrictStats } from '@/services/districts';

interface DistrictSelectorProps {
  label: string;
  selected: DistrictStats | null;
  onSelect: (district: DistrictStats | null) => void;
  excludeId?: string;
}

export function DistrictSelector({ label, selected, onSelect, excludeId }: DistrictSelectorProps) {
  const { data: districts = [], isLoading } = useDistrictStats();

  return (
    <Picker
      label={label}
      placeholder="Procurar distrito..."
      emptyMessage="Nenhum distrito encontrado"
      options={districts.map((district) => ({
        id: district.id,
        name: district.name,
        detail: `${district.active_deputies} deputados`,
        text: district.name,
        item: district,
      }))}
      isLoading={isLoading}
      onSelect={onSelect}
      excludeId={excludeId}
      selected={
        selected && (
          <>
            <p className="font-bold text-xl">{selected.name}</p>
            <p className="text-sm">{selected.active_deputies} deputados</p>
          </>
        )
      }
    />
  );
}
