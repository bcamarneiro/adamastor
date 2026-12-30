import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';
import { arrive, leave, VISIT_KEY } from './visit';

const at = (time: string) => new Date(`2026-12-${time}:00.000Z`);

describe('visit', () => {
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));

  it('has no previous visit the first time', () => {
    expect(arrive(at('20T10:00'))).toBeNull();
  });

  it('a reload is still the same visit', () => {
    arrive(at('20T10:00'));
    expect(arrive(at('20T10:20'))).toBeNull();
  });

  it('coming back another day gives the start of the previous visit, so nothing that arrived during it is skipped', () => {
    arrive(at('20T10:00'));
    leave(at('20T12:00'));
    expect(arrive(at('22T09:00'))).toBe('2026-12-20T10:00:00.000Z');
  });

  it('a reload keeps both the date shown and the start of the visit', () => {
    arrive(at('20T10:00'));
    arrive(at('22T09:00'));
    expect(arrive(at('22T09:20'))).toBe('2026-12-20T10:00:00.000Z');
    expect(arrive(at('23T09:00'))).toBe('2026-12-22T09:00:00.000Z');
  });

  it('putting the tab away after a long read does not start a new visit', () => {
    arrive(at('20T10:00'));
    leave(at('20T13:00'));
    expect(arrive(at('20T13:10'))).toBeNull();
  });

  it('keeps the date to the minute, so it does not single out a browser', () => {
    arrive(new Date('2026-12-20T10:00:41.123Z'));
    expect(arrive(at('22T09:00'))).toBe('2026-12-20T10:00:00.000Z');
  });

  it('starts again when what is saved makes no sense', () => {
    for (const saved of ['{', '[]', '{"seenAt":"ontem"}', '{"since":5}']) {
      localStorage.setItem(VISIT_KEY, saved);
      expect(arrive(at('20T10:00'))).toBeNull();
    }
  });

  it('works without storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(arrive(at('20T10:00'))).toBeNull();
    expect(() => leave(at('20T10:00'))).not.toThrow();
  });
});
