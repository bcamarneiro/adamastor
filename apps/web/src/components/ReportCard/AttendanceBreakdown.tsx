import { useAttendanceBreakdown } from '../../services/attendance/useAttendanceBreakdown';

export function AttendanceBreakdown({ deputyId }: { deputyId: string }) {
  const { data } = useAttendanceBreakdown(deputyId);
  const buckets = (data ?? []).filter((b) => b.count > 0);
  if (buckets.length === 0) return null;

  return (
    <div className="mt-3 text-sm text-neutral-11" data-testid="attendance-breakdown">
      <ul className="space-y-1">
        {buckets.map((b) => (
          <li key={b.key} className="flex justify-between gap-2">
            <span>
              {b.label}
              {b.note && <span className="text-xs text-neutral-9"> ({b.note})</span>}
            </span>
            <span className="font-medium text-neutral-12">{b.count}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-neutral-9">
        Missão parlamentar e faltas justificadas são ausências autorizadas.
      </p>
    </div>
  );
}
