import { formatAttendanceRate, initiativesLabel } from '../../lib/deputyIndicators';

interface DeputyIndicatorsProps {
  deputy: {
    attendance_rate: number | null;
    meetings_total: number | null;
    proposal_count: number;
  };
  className?: string;
}

/**
 * The two figures shown for a deputy wherever they appear in a list: presences in
 * plenary and initiatives. Two separate facts, never added up and never coloured.
 */
export function DeputyIndicators({ deputy, className = '' }: DeputyIndicatorsProps) {
  const attendance = formatAttendanceRate(deputy);

  return (
    <div
      data-testid="deputy-indicators"
      className={`flex flex-col items-end text-right text-xs text-neutral-11 whitespace-nowrap ${className}`}
    >
      <span data-testid="indicator-attendance">
        {attendance ? (
          <>
            <span className="text-sm font-semibold text-neutral-12">{attendance}</span> presenças
          </>
        ) : (
          'presenças: sem dados'
        )}
      </span>
      <span data-testid="indicator-initiatives">
        <span className="text-sm font-semibold text-neutral-12">{deputy.proposal_count}</span>{' '}
        {initiativesLabel(deputy.proposal_count)}
      </span>
    </div>
  );
}
