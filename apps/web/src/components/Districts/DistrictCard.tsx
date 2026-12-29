import { FileText, MapPin, Users } from 'lucide-react';
import { initiativesLabel } from '@/lib/deputyIndicators';
import type { DistrictStats } from '@/lib/supabase';

interface DistrictCardProps {
  district: DistrictStats;
  onClick?: () => void;
  isSelected?: boolean;
}

export function DistrictCard({ district, onClick, isSelected }: DistrictCardProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: role="button" and tabIndex are set whenever onClick is
    <div
      data-testid="district-card"
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`
        bg-neutral-1 rounded-xl p-4 border transition-all
        ${onClick ? 'cursor-pointer hover:border-accent-7 hover:shadow-md' : ''}
        ${isSelected ? 'border-accent-9 ring-2 ring-accent-5' : 'border-neutral-5'}
      `}
    >
      <div className="flex items-start gap-4">
        {/* District Icon */}
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-accent-3 flex items-center justify-center">
          <MapPin className="w-5 h-5 text-accent-11" />
        </div>

        {/* District Info */}
        <div className="flex-1 min-w-0">
          <div className="mb-1">
            <span className="font-bold text-lg text-neutral-12">{district.name}</span>
          </div>

          {/* Stats Row */}
          <div className="flex flex-wrap gap-3 text-xs text-neutral-10">
            <span className="flex items-center gap-1" data-testid="deputy-count">
              <Users className="w-3 h-3" />
              {district.active_deputies}{' '}
              {district.active_deputies === 1 ? 'deputado ativo' : 'deputados ativos'}
            </span>
            {district.seat_count && (
              <span className="text-neutral-9">
                ({district.seat_count} {district.seat_count === 1 ? 'lugar' : 'lugares'})
              </span>
            )}
            <span className="flex items-center gap-1" data-testid="total-initiatives">
              <FileText className="w-3 h-3" />
              {district.total_proposals} {initiativesLabel(district.total_proposals)}
            </span>
            {typeof district.avg_attendance_rate === 'number' && (
              <span data-testid="avg-attendance">
                Presenças (média): {district.avg_attendance_rate.toFixed(0)} %
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
