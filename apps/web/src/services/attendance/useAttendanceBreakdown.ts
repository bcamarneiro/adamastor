import { useQuery } from '@tanstack/react-query';
import { CURRENT_LEGISLATURE } from 'shared';
import { supabase } from '../../lib/supabase';
import { type AttendanceBucket, buildAttendanceBreakdown } from './breakdown';

async function fetchAttendanceBreakdown(deputyId: string): Promise<AttendanceBucket[]> {
  const rows: { status_raw: string | null }[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('plenary_attendance')
      .select('status_raw, plenary_meetings!inner(legislature)')
      .eq('deputy_id', deputyId)
      // The same meetings deputy_attendance_summary counts, so the parts add up to the total.
      .eq('plenary_meetings.legislature', CURRENT_LEGISLATURE)
      .range(from, from + pageSize - 1);
    if (error) throw new Error('Erro ao carregar presenças');
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return buildAttendanceBreakdown(rows);
}

export function useAttendanceBreakdown(deputyId: string | null) {
  return useQuery({
    queryKey: ['attendance-breakdown', deputyId],
    queryFn: () => fetchAttendanceBreakdown(deputyId as string),
    enabled: !!deputyId,
    staleTime: 1000 * 60 * 60,
  });
}
