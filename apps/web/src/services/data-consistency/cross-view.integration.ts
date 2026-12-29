import { beforeAll, describe, expect, it } from 'bun:test';
/**
 * Cross-View Data Consistency Tests
 *
 * These tests verify that different views and queries that should return
 * consistent data actually do. They run against a real Supabase instance
 * (local or staging) to catch data inconsistencies.
 *
 * Test Categories:
 * 1. List vs Detail - the same deputy shows the same indicators
 * 2. Filter Consistency - filtered results are subsets of the full list
 * 3. Party and District Totals - counts and averages are within bounds
 * 4. Attendance - a rate only exists where there are attendance records
 *
 * Note: Tests will skip gracefully if no data is available in the database.
 * Run against a seeded database for full coverage.
 */
import { createClient } from '@supabase/supabase-js';
import {
  DEPUTY_LIST_COLUMNS,
  type DeputyListItem,
  hasAttendanceData,
} from '../../lib/deputyIndicators';

// Create a test client - uses local Supabase by default
const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const supabaseKey =
  process.env.VITE_SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient(supabaseUrl, supabaseKey);

describe('Cross-View Data Consistency', () => {
  // Cached data to avoid repeated fetches
  let allActiveDeputies: DeputyListItem[] = [];

  beforeAll(async () => {
    // The same query the list page runs: every active deputy, once.
    const { data } = await supabase
      .from('deputy_details')
      .select(DEPUTY_LIST_COLUMNS)
      .eq('is_active', true)
      .order('short_name');

    allActiveDeputies = (data as DeputyListItem[] | null) || [];

    if (allActiveDeputies.length === 0) {
      console.warn('⚠️ No deputy data found in database. Tests will be skipped.');
      console.warn('   Run against a seeded database for full coverage.');
    }
  });

  describe('List vs Detail Page Consistency', () => {
    it('should show the same indicators in the list and on the deputy page', async () => {
      for (const deputy of allActiveDeputies.slice(0, 10)) {
        const { data: detail } = await supabase
          .from('deputy_details')
          .select('*')
          .eq('id', deputy.id)
          .single();

        expect(detail).toBeTruthy();
        expect(detail?.short_name).toBe(deputy.short_name);
        expect(detail?.proposal_count).toBe(deputy.proposal_count);
        expect(detail?.attendance_rate).toBe(deputy.attendance_rate);
        expect(detail?.meetings_total).toBe(deputy.meetings_total);
        expect(detail?.party_id).toBe(deputy.party_id);
        expect(detail?.district_id).toBe(deputy.district_id);
      }
    });

    it('list rows should include all required fields', () => {
      for (const deputy of allActiveDeputies.slice(0, 10)) {
        expect(deputy.id).toBeTruthy();
        expect(deputy.short_name).toBeTruthy();
        expect(typeof deputy.proposal_count).toBe('number');
        expect(deputy.proposal_count).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('Filter Consistency', () => {
    it('filtering by party should return subset of the full list', async () => {
      const samplePartyId = allActiveDeputies.find((d) => d.party_id)?.party_id;
      if (!samplePartyId) {
        console.warn('No party found, skipping filter test');
        return;
      }

      // Same query as useDeputiesByParty
      const { data: partyDeputies } = await supabase
        .from('deputy_details')
        .select(DEPUTY_LIST_COLUMNS)
        .eq('is_active', true)
        .eq('party_id', samplePartyId)
        .order('short_name');

      expect(partyDeputies).toBeTruthy();
      if (!partyDeputies) return;

      const inFullList = allActiveDeputies.filter((d) => d.party_id === samplePartyId);
      expect(partyDeputies.length).toBe(inFullList.length);

      for (const deputy of partyDeputies as DeputyListItem[]) {
        expect(allActiveDeputies.some((d) => d.id === deputy.id)).toBe(true);
        expect(deputy.party_id).toBe(samplePartyId);
      }
    });

    it('filtering by district should return subset of the full list', async () => {
      const sampleDistrictId = allActiveDeputies.find((d) => d.district_id)?.district_id;
      if (!sampleDistrictId) {
        console.warn('No district found, skipping filter test');
        return;
      }

      // Same query as useDeputiesByDistrict
      const { data: districtDeputies } = await supabase
        .from('deputy_details')
        .select(DEPUTY_LIST_COLUMNS)
        .eq('is_active', true)
        .eq('district_id', sampleDistrictId)
        .order('short_name');

      expect(districtDeputies).toBeTruthy();
      if (!districtDeputies) return;

      const inFullList = allActiveDeputies.filter((d) => d.district_id === sampleDistrictId);
      expect(districtDeputies.length).toBe(inFullList.length);

      for (const deputy of districtDeputies as DeputyListItem[]) {
        expect(allActiveDeputies.some((d) => d.id === deputy.id)).toBe(true);
        expect(deputy.district_id).toBe(sampleDistrictId);
      }
    });

    it('combined party+district filter should be subset of either individual filter', async () => {
      const sampleDeputy = allActiveDeputies.find((d) => d.party_id && d.district_id);
      if (!sampleDeputy || !sampleDeputy.party_id || !sampleDeputy.district_id) {
        console.warn('No deputy with both party and district found');
        return;
      }

      const { data: partyOnly } = await supabase
        .from('deputy_details')
        .select('id')
        .eq('is_active', true)
        .eq('party_id', sampleDeputy.party_id);

      const { data: combined } = await supabase
        .from('deputy_details')
        .select('id')
        .eq('is_active', true)
        .eq('party_id', sampleDeputy.party_id)
        .eq('district_id', sampleDeputy.district_id);

      if (!partyOnly || !combined) return;

      expect(combined.length).toBeLessThanOrEqual(partyOnly.length);

      for (const dep of combined) {
        expect(partyOnly.some((d) => d.id === dep.id)).toBe(true);
      }
    });
  });

  describe('Party and District Totals', () => {
    // party_stats counts deputies of the current legislature straight from the
    // tables, so only what the view itself guarantees is asserted here.
    it('every listed party should have deputies and non-negative totals', async () => {
      if (allActiveDeputies.length === 0) return; // Skip if no data

      const { data: parties } = await supabase
        .from('party_stats')
        .select('id, acronym, deputy_count, total_proposals, avg_attendance_rate');

      expect(parties).toBeTruthy();
      if (!parties) return;

      for (const party of parties) {
        expect(party.deputy_count).toBeGreaterThan(0);
        expect(party.total_proposals || 0).toBeGreaterThanOrEqual(0);
        if (party.avg_attendance_rate !== null) {
          expect(party.avg_attendance_rate).toBeGreaterThanOrEqual(0);
          expect(party.avg_attendance_rate).toBeLessThanOrEqual(100);
        }
      }
    });

    it('every district should have a non-negative count and a valid average', async () => {
      if (allActiveDeputies.length === 0) return; // Skip if no data

      const { data: districts } = await supabase
        .from('district_stats')
        .select('id, name, active_deputies, avg_attendance_rate');

      expect(districts).toBeTruthy();
      if (!districts) return;

      for (const district of districts) {
        expect(district.active_deputies).toBeGreaterThanOrEqual(0);
        if (district.avg_attendance_rate !== null) {
          expect(district.avg_attendance_rate).toBeGreaterThanOrEqual(0);
          expect(district.avg_attendance_rate).toBeLessThanOrEqual(100);
        }
      }
    });
  });

  describe('Attendance', () => {
    it('attendance rate should be between 0 and 100 where there are records', () => {
      for (const deputy of allActiveDeputies.filter(hasAttendanceData)) {
        expect(typeof deputy.attendance_rate).toBe('number');
        expect(deputy.attendance_rate).toBeGreaterThanOrEqual(0);
        expect(deputy.attendance_rate).toBeLessThanOrEqual(100);
      }
    });

    it('deputies without attendance records should not carry a positive rate', () => {
      for (const deputy of allActiveDeputies.filter((d) => !hasAttendanceData(d))) {
        expect(deputy.attendance_rate || 0).toBe(0);
      }
    });
  });
});
