import { useAttendanceBreakdown } from '../../services/attendance/useAttendanceBreakdown';

export function AttendanceBreakdown({ deputyId }: { deputyId: string }) {
  const { data } = useAttendanceBreakdown(deputyId);
  const buckets = (data ?? []).filter((b) => b.count > 0);
  if (buckets.length === 0) return null;

  return (
    <div className="max-w-md text-sm" data-testid="attendance-breakdown">
      <ul>
        {buckets.map((b) => (
          <li key={b.key} className="type-narrow flex items-baseline gap-2 py-0.5 text-base">
            <span>
              <span>{b.label}</span>
              {b.note && <span className="text-neutral-10 text-sm"> ({b.note})</span>}
            </span>
            <span className="leader" aria-hidden="true" />
            <span className="font-semibold">{b.count}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-neutral-10">
        Missão parlamentar e faltas justificadas são ausências autorizadas.
      </p>
    </div>
  );
}
