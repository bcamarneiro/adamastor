import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Type definitions for our database
export interface Party {
  id: string;
  acronym: string;
  name: string;
  color: string | null;
}

export interface District {
  id: string;
  name: string;
  slug: string;
  postal_prefixes: string[];
  deputy_count: number | null;
}

export interface Deputy {
  id: string;
  external_id: string;
  name: string;
  short_name: string;
  photo_url: string | null;
  party_id: string | null;
  district_id: string | null;
  is_active: boolean;
  mandate_start: string | null;
  mandate_end: string | null;
  legislature: number;
}

export interface DeputyStats {
  id: string;
  deputy_id: string;
  proposal_count: number;
  intervention_count: number;
  question_count: number;
  party_votes_favor: number;
  party_votes_against: number;
  party_votes_abstain: number;
  party_total_votes: number;
  work_score: number;
  grade: string;
  national_rank: number;
  district_rank: number;
  calculated_at: string;
}

// View types for combined data
export interface DeputyDetail {
  id: string;
  external_id: string;
  name: string;
  short_name: string;
  photo_url: string | null;
  is_active: boolean;
  mandate_start: string | null;
  mandate_end: string | null;
  legislature: number;
  party_id: string | null;
  party_acronym: string | null;
  party_name: string | null;
  party_color: string | null;
  district_id: string | null;
  district_name: string | null;
  district_slug: string | null;
  proposal_count: number;
  party_votes_favor: number;
  party_votes_against: number;
  party_votes_abstain: number;
  party_total_votes: number;
  // Attendance
  attendance_rate: number | null;
  meetings_attended: number | null;
  meetings_total: number | null;
  // Biography
  birth_date: string | null;
  profession: string | null;
  education: string | null;
  bio_narrative: string | null;
  biography_id?: number | null;
  biography_source_url: string | null;
  biography_scraped_at: string | null;
  // Source tracking
  last_synced_at: string | null;
  deputy_source_url: string | null;
  deputy_source_type: 'api' | 'scraper' | null;
  deputy_source_name: string | null;
}

// Extended deputy information types
export interface DeputyRole {
  id: string;
  deputy_id: string;
  role_name: string;
  role_id: number | null;
  start_date: string;
  end_date: string | null;
}

export interface DeputyPartyHistory {
  id: string;
  deputy_id: string;
  party_id: string | null;
  party_acronym: string;
  start_date: string;
  end_date: string | null;
}

export interface DeputyStatusHistory {
  id: string;
  deputy_id: string;
  status: string;
  start_date: string;
  end_date: string | null;
}

// Declared interests, positions, and parliamentary organs (RegistoBiografico open data)
export type ParliamentaryOrganType = 'commission' | 'working_group' | 'subcommission';

export interface DeputyDeclaredProfile {
  id: string;
  deputy_id: string;
  cadastro_id: number;
  legislature: number;
  profession: string | null;
  source_url: string;
  synced_at: string;
}

export interface DeputyDeclaredPosition {
  id: string;
  deputy_id: string;
  legislature: number;
  external_id: number;
  description: string;
  is_former: boolean;
  sort_order: number;
  synced_at: string;
}

export interface DeputyParliamentaryOrgan {
  id: string;
  deputy_id: string;
  legislature: number;
  organ_type: ParliamentaryOrganType;
  organ_external_id: number;
  organ_acronym: string | null;
  organ_name: string;
  membership_type: string | null;
  roles: string[];
  synced_at: string;
}

export interface DeputyInterestsData {
  profile: DeputyDeclaredProfile | null;
  positions: DeputyDeclaredPosition[];
  organs: DeputyParliamentaryOrgan[];
  profileError: boolean;
  positionsError: boolean;
  organsError: boolean;
  /** True only when at least one profile row exists for the legislature (file has been synced). */
  hasAnyProfiles: boolean;
  /** From the deputy's profile row synced_at (never sync_state). */
  profileSyncedAt: string | null;
  /** From sync_state for registo_biografico; used only when a deputy is absent from the file. */
  fileSyncedAt: string | null;
}

// Data source types for traceability
export interface DataSource {
  id: string;
  code: string;
  name: string;
  source_type: 'api' | 'scraper';
  base_url: string | null;
  description: string | null;
  is_active: boolean;
}

// Party statistics from party_stats view
export interface PartyStats {
  id: string;
  acronym: string;
  name: string;
  color: string | null;
  deputy_count: number;
  avg_attendance_rate: number | null;
  total_proposals: number | null;
  total_interventions: number | null;
}

// District statistics: the district_stats view plus the initiatives of its deputies
export interface DistrictStats {
  id: string;
  name: string;
  seat_count: number | null;
  active_deputies: number;
  avg_attendance_rate: number | null;
  /** Sum of `proposal_count` over the district's active deputies; not a column of the view. */
  total_proposals: number;
}
