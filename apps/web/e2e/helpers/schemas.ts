/**
 * E2E Schema Validators
 *
 * These validators ensure that API responses match expected data structures.
 * They're used in data contract tests to validate that the rendered UI
 * receives correctly shaped data from the API/database.
 *
 * See apps/web/e2e/data-contracts/README.md for usage examples.
 */

import { expect } from '@playwright/test';

/**
 * Helper to safely access properties of unknown objects for type checking
 */
function getProp(obj: unknown, prop: string): unknown {
  return (obj as Record<string, unknown>)[prop];
}

/**
 * Deputy Schema Validator
 *
 * Validates deputy data from Supabase deputies table.
 * Fields based on: supabase/migrations/20241224000001_initial_schema.sql
 */
export const DeputySchema = {
  /**
   * Validates a deputy object has required fields and correct types
   */
  validate(deputy: unknown) {
    // Required fields
    expect(deputy, 'Deputy object should exist').toBeTruthy();
    expect(deputy).toHaveProperty('id');
    expect(deputy).toHaveProperty('name');

    // Type checks
    expect(typeof getProp(deputy, 'id')).toBe('string');
    expect(typeof getProp(deputy, 'name')).toBe('string');

    // Optional fields that may be present depending on endpoint/projection
    if (getProp(deputy, 'external_id') !== undefined) {
      expect(typeof getProp(deputy, 'external_id')).toBe('string');
    }
    if (getProp(deputy, 'is_active') !== undefined) {
      expect(typeof getProp(deputy, 'is_active')).toBe('boolean');
    }
    if (getProp(deputy, 'party_id')) {
      expect(typeof getProp(deputy, 'party_id')).toBe('string');
    }
    if (getProp(deputy, 'district_id')) {
      expect(typeof getProp(deputy, 'district_id')).toBe('string');
    }
    if (getProp(deputy, 'short_name')) {
      expect(typeof getProp(deputy, 'short_name')).toBe('string');
    }
  },

  /**
   * Validates a deputy object with stats from deputy_stats join
   */
  validateWithStats(deputy: unknown) {
    this.validate(deputy);

    // The indicators the site shows (from deputy_stats)
    if (getProp(deputy, 'proposal_count') !== undefined) {
      expect(typeof getProp(deputy, 'proposal_count')).toBe('number');
    }
    const attendanceRate = getProp(deputy, 'attendance_rate');
    if (attendanceRate !== undefined && attendanceRate !== null) {
      expect(typeof attendanceRate).toBe('number');
      expect(attendanceRate as number).toBeGreaterThanOrEqual(0);
      expect(attendanceRate as number).toBeLessThanOrEqual(100);
    }
  },
};

/**
 * Party Schema Validator
 *
 * Validates party data from Supabase parties table.
 * Fields based on: supabase/migrations/20241224000001_initial_schema.sql
 */
export const PartySchema = {
  /**
   * Validates a party object has required fields and correct types
   */
  validate(party: unknown) {
    // Required fields
    expect(party, 'Party object should exist').toBeTruthy();
    expect(party).toHaveProperty('id');
    expect(party).toHaveProperty('acronym');
    expect(party).toHaveProperty('name');
    expect(party).toHaveProperty('external_id');

    // Type checks
    expect(typeof getProp(party, 'id')).toBe('string');
    expect(typeof getProp(party, 'acronym')).toBe('string');
    expect(typeof getProp(party, 'name')).toBe('string');
    expect(typeof getProp(party, 'external_id')).toBe('string');

    // Optional fields
    const color = getProp(party, 'color');
    if (color) {
      expect(typeof color).toBe('string');
      // Optionally validate hex color format
      if (typeof color === 'string' && color.startsWith('#')) {
        expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  },
};

/**
 * District Schema Validator
 *
 * Validates district data from Supabase districts table.
 * Fields based on: supabase/migrations/20241224000001_initial_schema.sql
 */
export const DistrictSchema = {
  /**
   * Validates a district object has required fields and correct types
   */
  validate(district: unknown) {
    // Required fields
    expect(district, 'District object should exist').toBeTruthy();
    expect(district).toHaveProperty('id');
    expect(district).toHaveProperty('name');
    expect(district).toHaveProperty('postal_prefixes');

    // Type checks
    expect(typeof getProp(district, 'id')).toBe('string');
    expect(typeof getProp(district, 'name')).toBe('string');
    expect(Array.isArray(getProp(district, 'postal_prefixes'))).toBe(true);

    // Optional fields
    if (getProp(district, 'deputy_count') !== undefined) {
      expect(typeof getProp(district, 'deputy_count')).toBe('number');
    }
  },
};

/**
 * Initiative Schema Validator
 *
 * Validates initiative data from Supabase `initiatives` table.
 * Fields based on: supabase/migrations/20241224000001_initial_schema.sql
 */
export const InitiativeSchema = {
  /**
   * Validates an initiative object has required fields and correct types
   */
  validate(initiative: unknown) {
    // Required fields
    expect(initiative, 'Initiative object should exist').toBeTruthy();
    expect(initiative).toHaveProperty('id');
    expect(initiative).toHaveProperty('external_id');
    expect(initiative).toHaveProperty('title');

    // Type checks
    expect(typeof getProp(initiative, 'id')).toBe('string');
    expect(typeof getProp(initiative, 'external_id')).toBe('string');
    expect(typeof getProp(initiative, 'title')).toBe('string');

    // Optional fields that may be present
    for (const field of ['number', 'type', 'type_desc', 'status', 'submitted_at']) {
      const value = getProp(initiative, field);
      if (value !== undefined && value !== null) {
        expect(typeof value).toBe('string');
      }
    }
    const legislature = getProp(initiative, 'legislature');
    if (legislature !== undefined && legislature !== null) {
      expect(typeof legislature).toBe('number');
    }
  },
};

/**
 * Deputy Stats Schema Validator
 *
 * Validates stats data from deputy_stats table.
 * Fields based on: supabase/migrations/20241224000001_initial_schema.sql
 */
export const DeputyStatsSchema = {
  /**
   * Validates a deputy_stats object has required fields and correct types
   */
  validate(stats: unknown) {
    // Required fields
    expect(stats, 'Stats object should exist').toBeTruthy();
    expect(stats).toHaveProperty('id');
    expect(stats).toHaveProperty('deputy_id');

    // Type checks
    expect(typeof getProp(stats, 'id')).toBe('string');
    expect(typeof getProp(stats, 'deputy_id')).toBe('string');

    // Numeric fields
    const numericFields = [
      'total_sessions',
      'sessions_attended',
      'total_votes',
      'votes_cast',
      'proposal_count',
    ];

    for (const field of numericFields) {
      if (getProp(stats, field) !== undefined) {
        expect(typeof getProp(stats, field)).toBe('number');
      }
    }

    // Decimal fields
    if (getProp(stats, 'attendance_rate') !== undefined) {
      expect(typeof getProp(stats, 'attendance_rate')).toBe('number');
    }
  },
};

/**
 * Helper function to validate arrays of items
 */
export function validateArray(
  items: unknown[],
  validator: { validate: (item: unknown) => void },
  minItems = 1
) {
  expect(Array.isArray(items), 'Should be an array').toBe(true);
  expect(items.length, `Should have at least ${minItems} items`).toBeGreaterThanOrEqual(minItems);

  // Validate first few items (sample-based validation)
  const sampleSize = Math.min(3, items.length);
  for (let i = 0; i < sampleSize; i++) {
    try {
      validator.validate(items[i]);
    } catch (error) {
      throw new Error(`Validation failed for item at index ${i}: ${(error as Error).message}`);
    }
  }
}
