import { FigureRow } from '@/components/data/FigureRow';
import { slugify } from '@/lib/slug';
import type { DistrictStats } from '@/lib/supabase';

/** A constituency in the list of constituencies. */
export function DistrictCard({ district }: { district: DistrictStats }) {
  return (
    <FigureRow
      to={`/distrito/${slugify(district.name)}`}
      testId="district-card"
      name={district.name}
      deputies={district.active_deputies}
      deputiesLabel={district.active_deputies === 1 ? 'deputado ativo' : 'deputados ativos'}
      signatures={district.total_proposals}
      attendance={district.avg_attendance_rate ?? null}
    />
  );
}
