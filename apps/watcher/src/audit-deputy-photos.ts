/**
 * Deputy Photo Audit & Fix Script
 *
 * Audits deputy photo URLs in Supabase and optionally repairs missing or wrong
 * `parlamento.pt` fallback URLs using `biography_id` (never `external_id`),
 * while preserving stored Supabase Storage photo URLs.
 *
 * Usage:
 *   bun run src/audit-deputy-photos.ts [--dry-run] [--fix] [--verbose]
 */

import { POLITENESS_UA } from './config.js';
import { supabase } from './supabase.js';
import { getPhotoUrl, isStoredPhotoUrl } from './transform/deputies/helpers.js';
import {
  DEFAULT_PHOTO_DELAY_MS,
  formatRefusalStopLine,
  formatRefusalWarning,
  isPlaceholderRedirect,
  isRefusalStatus,
  MAX_CONSECUTIVE_REFUSALS,
} from './transform/photos-helpers.js';

interface AuditOptions {
  dryRun: boolean;
  fix: boolean;
  verbose: boolean;
}

interface DeputyRecord {
  id: string;
  name: string;
  short_name: string;
  external_id: string;
  biography_id: number | null;
  photo_url: string | null;
  legislature: number;
  is_active: boolean;
}

interface AuditResult {
  deputyId: string;
  name: string;
  externalId: string;
  biographyId: number | null;
  issue: 'stored' | 'missing' | 'incorrect' | 'valid' | 'unavailable' | 'refused';
  currentUrl: string | null;
  expectedUrl: string | null;
  httpStatus?: number;
  fixed: boolean;
  error?: string;
}

function parseArgs(): AuditOptions {
  const args = process.argv.slice(2);
  const options: AuditOptions = {
    dryRun: true,
    fix: false,
    verbose: false,
  };

  for (const arg of args) {
    if (arg === '--dry-run') {
      options.dryRun = true;
      options.fix = false;
    } else if (arg === '--fix') {
      options.fix = true;
      options.dryRun = false;
    } else if (arg === '--verbose') {
      options.verbose = true;
    }
  }

  return options;
}

async function fetchAllDeputies(): Promise<DeputyRecord[]> {
  console.log('📥 Fetching all deputies from Supabase...');

  const { data, error } = await supabase
    .from('deputies')
    .select('id, name, short_name, external_id, biography_id, photo_url, legislature, is_active')
    .order('name');

  if (error) {
    throw new Error(`Failed to fetch deputies: ${error.message}`);
  }

  console.log(`✅ Fetched ${data?.length || 0} deputies\n`);
  return (data || []) as DeputyRecord[];
}

async function checkRemotePhotoUrl(
  url: string
): Promise<{ status: 'ok' | 'no_photo' | 'refused' | 'error'; httpStatus?: number }> {
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': POLITENESS_UA },
    });

    if (isRefusalStatus(response.status)) {
      return { status: 'refused', httpStatus: response.status };
    }

    const location = response.headers.get('location');
    if (isPlaceholderRedirect(response.status, location) || response.status === 404) {
      return { status: 'no_photo', httpStatus: response.status };
    }

    if (response.status === 200) {
      return { status: 'ok', httpStatus: 200 };
    }

    return { status: 'error', httpStatus: response.status };
  } catch {
    return { status: 'error' };
  }
}

async function auditDeputy(deputy: DeputyRecord, options: AuditOptions): Promise<AuditResult> {
  const currentUrl = deputy.photo_url;
  const expectedUrl = getPhotoUrl(deputy.biography_id);

  // Stored Supabase Storage URLs are always preserved and never replaced by parlamento.pt.
  if (isStoredPhotoUrl(currentUrl)) {
    return {
      deputyId: deputy.id,
      name: deputy.name,
      externalId: deputy.external_id,
      biographyId: deputy.biography_id,
      issue: 'stored',
      currentUrl,
      expectedUrl,
      fixed: false,
    };
  }

  if (!expectedUrl) {
    return {
      deputyId: deputy.id,
      name: deputy.name,
      externalId: deputy.external_id,
      biographyId: deputy.biography_id,
      issue: 'unavailable',
      currentUrl,
      expectedUrl: null,
      fixed: false,
    };
  }

  if (!currentUrl || currentUrl.trim() === '') {
    if (options.verbose) {
      console.log(`❌ [MISSING] ${deputy.name} (BID: ${deputy.biography_id})`);
    }
    return {
      deputyId: deputy.id,
      name: deputy.name,
      externalId: deputy.external_id,
      biographyId: deputy.biography_id,
      issue: 'missing',
      currentUrl,
      expectedUrl,
      fixed: false,
    };
  }

  if (currentUrl !== expectedUrl) {
    if (options.verbose) {
      console.log(`⚠️  [INCORRECT] ${deputy.name} (BID: ${deputy.biography_id})`);
      console.log(`   Current: ${currentUrl}`);
      console.log(`   Expected: ${expectedUrl}`);
    }
    return {
      deputyId: deputy.id,
      name: deputy.name,
      externalId: deputy.external_id,
      biographyId: deputy.biography_id,
      issue: 'incorrect',
      currentUrl,
      expectedUrl,
      fixed: false,
    };
  }

  const check = await checkRemotePhotoUrl(expectedUrl);
  if (check.status === 'refused') {
    return {
      deputyId: deputy.id,
      name: deputy.name,
      externalId: deputy.external_id,
      biographyId: deputy.biography_id,
      issue: 'refused',
      currentUrl,
      expectedUrl,
      httpStatus: check.httpStatus,
      fixed: false,
    };
  }

  if (check.status !== 'ok') {
    return {
      deputyId: deputy.id,
      name: deputy.name,
      externalId: deputy.external_id,
      biographyId: deputy.biography_id,
      issue: 'unavailable',
      currentUrl,
      expectedUrl,
      httpStatus: check.httpStatus,
      fixed: false,
    };
  }

  return {
    deputyId: deputy.id,
    name: deputy.name,
    externalId: deputy.external_id,
    biographyId: deputy.biography_id,
    issue: 'valid',
    currentUrl,
    expectedUrl,
    httpStatus: 200,
    fixed: false,
  };
}

async function fixDeputyPhoto(result: AuditResult): Promise<'fixed' | 'skipped' | 'refused'> {
  if ((result.issue !== 'missing' && result.issue !== 'incorrect') || !result.expectedUrl) {
    return 'skipped';
  }

  const check = await checkRemotePhotoUrl(result.expectedUrl);
  if (check.status === 'refused') {
    result.httpStatus = check.httpStatus;
    return 'refused';
  }
  if (check.status !== 'ok') {
    return 'skipped';
  }

  const { error } = await supabase
    .from('deputies')
    .update({ photo_url: result.expectedUrl })
    .eq('id', result.deputyId);

  if (error) {
    result.error = error.message;
    return 'skipped';
  }

  result.fixed = true;
  return 'fixed';
}

async function main() {
  const options = parseArgs();

  console.log('🔍 Deputy Photo URL Audit');
  console.log('='.repeat(80));
  console.log(`Mode: ${options.fix ? '🔧 FIX MODE' : '👁️  DRY-RUN MODE (no changes)'}`);
  console.log(`Verbose: ${options.verbose ? 'ON' : 'OFF'}`);
  console.log(`${'='.repeat(80)}\n`);

  const deputies = await fetchAllDeputies();
  const results: AuditResult[] = [];
  let consecutiveRefusals = 0;
  let stoppedAfterRefusals = false;
  let lastRefusalStatus: number | undefined;

  for (let i = 0; i < deputies.length; i++) {
    const deputy = deputies[i];
    if (!deputy) continue;
    const result = await auditDeputy(deputy, options);
    results.push(result);

    if (result.issue === 'refused') {
      consecutiveRefusals++;
      lastRefusalStatus = result.httpStatus;
      if (consecutiveRefusals >= MAX_CONSECUTIVE_REFUSALS) {
        stoppedAfterRefusals = true;
        console.log(formatRefusalStopLine(MAX_CONSECUTIVE_REFUSALS, lastRefusalStatus));
        break;
      }
    } else if (result.issue === 'valid' || result.issue === 'unavailable') {
      consecutiveRefusals = 0;
      await new Promise((resolve) => setTimeout(resolve, DEFAULT_PHOTO_DELAY_MS));
    }
  }

  if (options.fix && !stoppedAfterRefusals) {
    const toFix = results.filter((r) => r.issue === 'missing' || r.issue === 'incorrect');
    console.log(`\n🔧 Applying fixes for ${toFix.length} deputies...\n`);
    for (const result of toFix) {
      const outcome = await fixDeputyPhoto(result);
      if (outcome === 'refused') {
        result.issue = 'refused';
        consecutiveRefusals++;
        lastRefusalStatus = result.httpStatus;
        if (consecutiveRefusals >= MAX_CONSECUTIVE_REFUSALS) {
          stoppedAfterRefusals = true;
          console.log(formatRefusalStopLine(MAX_CONSECUTIVE_REFUSALS, lastRefusalStatus));
          break;
        }
      } else {
        consecutiveRefusals = 0;
      }
      await new Promise((resolve) => setTimeout(resolve, DEFAULT_PHOTO_DELAY_MS));
    }
  }

  const stored = results.filter((r) => r.issue === 'stored').length;
  const valid = results.filter((r) => r.issue === 'valid').length;
  const missing = results.filter((r) => r.issue === 'missing').length;
  const incorrect = results.filter((r) => r.issue === 'incorrect').length;
  const unavailable = results.filter((r) => r.issue === 'unavailable').length;
  const refused = results.filter((r) => r.issue === 'refused').length;
  const fixed = results.filter((r) => r.fixed).length;

  console.log('\nAUDIT SUMMARY');
  console.log(`Stored (Supabase): ${stored}`);
  console.log(`Valid fallback URLs: ${valid}`);
  console.log(`Missing URLs: ${missing}`);
  console.log(`Incorrect URLs: ${incorrect}`);
  console.log(`No photo at source: ${unavailable}`);
  console.log(`Refused: ${refused}`);
  if (options.fix) {
    console.log(`Fixed: ${fixed}`);
  }

  const warning = formatRefusalWarning({
    refused,
    stored: stored + fixed,
    noPhotoAtSource: unavailable,
    stoppedAfterRefusals,
  });
  if (warning) {
    console.log(warning);
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
