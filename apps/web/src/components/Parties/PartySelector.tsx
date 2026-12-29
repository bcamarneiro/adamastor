import { Picker } from '@/components/Comparison/Picker';
import { PartyMark } from '@/components/PartyMark';
import type { PartyStats } from '@/lib/supabase';
import { usePartyStats } from '@/services/parties';

interface PartySelectorProps {
  label: string;
  selected: PartyStats | null;
  onSelect: (party: PartyStats | null) => void;
  excludeId?: string;
}

export function PartySelector({ label, selected, onSelect, excludeId }: PartySelectorProps) {
  const { data: parties = [], isLoading } = usePartyStats();

  return (
    <Picker
      label={label}
      placeholder="Procurar partido..."
      emptyMessage="Nenhum partido encontrado"
      options={parties.map((party) => ({
        id: party.id,
        name: <PartyMark acronym={party.acronym} color={party.color} />,
        detail: `${party.deputy_count} deputados`,
        text: `${party.acronym} ${party.name}`,
        item: party,
      }))}
      isLoading={isLoading}
      onSelect={onSelect}
      excludeId={excludeId}
      selected={
        selected && (
          <>
            <PartyMark
              acronym={selected.acronym}
              color={selected.color}
              className="font-bold text-xl"
            />
            <p className="text-sm">{selected.name}</p>
            <p className="text-sm">
              <span>Deputados:</span> <span className="font-semibold">{selected.deputy_count}</span>
            </p>
          </>
        )
      }
    />
  );
}
