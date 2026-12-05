import { Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface GradeCircleProps {
  grade: string;
  score: number;
  size?: 'sm' | 'md' | 'lg';
  showMethodologyLink?: boolean;
  /** False when there are no attendance records: shows «sem dados» instead of a grade. */
  hasData?: boolean;
}

const noDataColors = { bg: 'bg-neutral-3', text: 'text-neutral-10', border: 'border-neutral-6' };

/** A deputy with no attendance records gets «sem dados», never an F. */
export function hasAttendanceData(deputy: { meetings_total: number | null }): boolean {
  return (deputy.meetings_total ?? 0) > 0;
}

// Using design system tokens: success (green), warning (yellow/orange), danger (red)
const gradeColors: Record<string, { bg: string; text: string; border: string }> = {
  A: { bg: 'bg-success-3', text: 'text-success-11', border: 'border-success-8' },
  B: { bg: 'bg-success-2', text: 'text-success-10', border: 'border-success-7' },
  C: { bg: 'bg-warning-3', text: 'text-warning-11', border: 'border-warning-8' },
  D: { bg: 'bg-warning-4', text: 'text-warning-12', border: 'border-warning-9' },
  F: { bg: 'bg-danger-3', text: 'text-danger-11', border: 'border-danger-8' },
};

const sizes = {
  sm: { circle: 'w-12 h-12', grade: 'text-xl', score: 'text-xs' },
  md: { circle: 'w-20 h-20', grade: 'text-3xl', score: 'text-sm' },
  lg: { circle: 'w-32 h-32', grade: 'text-5xl', score: 'text-lg' },
};

export function GradeCircle({
  grade,
  score,
  size = 'md',
  showMethodologyLink = false,
  hasData = true,
}: GradeCircleProps) {
  const colors = hasData ? gradeColors[grade] || gradeColors.F : noDataColors;
  const sizeClasses = sizes[size];
  const navigate = useNavigate();

  const handleMethodologyClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigate('/metodologia');
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={`${sizeClasses.circle} ${colors.bg} ${colors.border} border-4 rounded-full flex items-center justify-center`}
      >
        <span className={`${sizeClasses.grade} ${colors.text} font-bold`}>
          {hasData ? grade : '—'}
        </span>
      </div>
      <div className="flex items-center gap-1 mt-1">
        <span className={`${sizeClasses.score} text-neutral-11`}>
          {hasData ? `${score.toFixed(0)} pts` : 'sem dados'}
        </span>
        {showMethodologyLink && (
          <button
            type="button"
            onClick={handleMethodologyClick}
            className="text-neutral-9 hover:text-neutral-11 transition-colors"
            aria-label="Como são calculados os pontos?"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
