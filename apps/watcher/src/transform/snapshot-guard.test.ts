import { describe, expect, test } from 'bun:test';
import { assertInitiativesNotTruncated } from './snapshot-guard';

describe('assertInitiativesNotTruncated', () => {
  test('rejects the truncated list seen on 2026-12-26', () => {
    expect(() => assertInitiativesNotTruncated(344, 2508)).toThrow('truncated');
  });
  test('rejects an empty list when initiatives are stored', () => {
    expect(() => assertInitiativesNotTruncated(0, 2508)).toThrow('truncated');
  });
  test('accepts growth, small drops and a first sync', () => {
    expect(() => assertInitiativesNotTruncated(2525, 2510)).not.toThrow();
    expect(() => assertInitiativesNotTruncated(2500, 2510)).not.toThrow();
    expect(() => assertInitiativesNotTruncated(2525, 0)).not.toThrow();
  });
});
