import { FigureRow } from '@/components/data/FigureRow';
import { slugify } from '@/lib/slug';
import type { DistrictStats } from '@/lib/supabase';

/** A constituency in the list of constituencies. */
export function DistrictCard({ district }: { district: DistrictStats }) {
  const seats = district.seat_count;

  return (
    <FigureRow
      to={`/distrito/${slugify(district.name)}`}
      testId="district-card"
      name={district.name}
      detail={seats ? `${seats} ${seats === 1 ? 'lugar' : 'lugares'}` : undefined}
      deputies={district.active_deputies}
      deputiesLabel={district.active_deputies === 1 ? 'deputado ativo' : 'deputados ativos'}
      initiatives={district.total_proposals}
      attendance={district.avg_attendance_rate ?? null}
    />
  );
}
