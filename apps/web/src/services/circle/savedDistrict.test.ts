import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';
import {
  clearSavedDistrict,
  getCircleChoice,
  getSavedDistrict,
  SAVED_DISTRICT_KEY,
  saveDistrict,
  skipCircleChoice,
} from './savedDistrict';

describe('savedDistrict', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('devolve null quando nada foi guardado', () => {
    expect(getSavedDistrict()).toBeNull();
  });

  it('guarda e lê o distrito', () => {
    saveDistrict({ slug: 'porto', name: 'Porto' });
    expect(getSavedDistrict()).toEqual({ slug: 'porto', name: 'Porto' });
    expect(localStorage.getItem(SAVED_DISTRICT_KEY)).toBe('{"slug":"porto","name":"Porto"}');
  });

  it('ignora JSON inválido ou com forma errada', () => {
    localStorage.setItem(SAVED_DISTRICT_KEY, '{nope');
    expect(getSavedDistrict()).toBeNull();
    localStorage.setItem(SAVED_DISTRICT_KEY, '{"slug":1,"name":"x"}');
    expect(getSavedDistrict()).toBeNull();
    localStorage.setItem(SAVED_DISTRICT_KEY, '{"slug":"","name":"x"}');
    expect(getSavedDistrict()).toBeNull();
  });

  it('limpa o distrito guardado', () => {
    saveDistrict({ slug: 'porto', name: 'Porto' });
    clearSavedDistrict();
    expect(getSavedDistrict()).toBeNull();
  });
});

describe('circle choice', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('starts unset', () => {
    expect(getCircleChoice()).toEqual({ kind: 'unset' });
  });

  it('remembers that the reader would rather not choose, without a circle', () => {
    expect(skipCircleChoice()).toBe(true);
    expect(getCircleChoice()).toEqual({ kind: 'none' });
    expect(getSavedDistrict()).toBeNull();
  });

  it('a circle replaces "no choice", and forgetting removes everything', () => {
    skipCircleChoice();
    saveDistrict({ slug: 'europa', name: 'Europa' });
    expect(getCircleChoice()).toEqual({ kind: 'district', slug: 'europa', name: 'Europa' });
    clearSavedDistrict();
    expect(getCircleChoice()).toEqual({ kind: 'unset' });
    expect(localStorage.getItem(SAVED_DISTRICT_KEY)).toBeNull();
  });

  it('stores nothing but the slug and the name', () => {
    saveDistrict({ slug: 'porto', name: 'Porto', id: 'x', postal: '4000' } as never);
    expect(localStorage.getItem(SAVED_DISTRICT_KEY)).toBe('{"slug":"porto","name":"Porto"}');
  });

  describe('when the browser refuses storage', () => {
    const blocked = () => {
      throw new DOMException('denied', 'SecurityError');
    };

    beforeEach(() => {
      vi.stubGlobal('localStorage', {
        getItem: blocked,
        setItem: blocked,
        removeItem: blocked,
      });
    });

    it('keeps the choice while the page is open, and says it was not stored', () => {
      expect(saveDistrict({ slug: 'porto', name: 'Porto' })).toBe(false);
      expect(getCircleChoice()).toEqual({ kind: 'district', slug: 'porto', name: 'Porto' });
      expect(skipCircleChoice()).toBe(false);
      expect(getCircleChoice()).toEqual({ kind: 'none' });
    });

    it('forgets it too', () => {
      saveDistrict({ slug: 'porto', name: 'Porto' });
      clearSavedDistrict();
      expect(getCircleChoice()).toEqual({ kind: 'unset' });
    });

    it('does not leak into a browser that stores', () => {
      saveDistrict({ slug: 'porto', name: 'Porto' });
      vi.stubGlobal('localStorage', memoryStorage());
      saveDistrict({ slug: 'braga', name: 'Braga' });
      clearSavedDistrict();
      expect(getCircleChoice()).toEqual({ kind: 'unset' });
    });

    it('a browser that reads but cannot write (quota) still holds the choice', () => {
      vi.stubGlobal('localStorage', { getItem: () => null, setItem: blocked, removeItem: blocked });
      expect(saveDistrict({ slug: 'faro', name: 'Faro' })).toBe(false);
      expect(getCircleChoice()).toEqual({ kind: 'district', slug: 'faro', name: 'Faro' });
    });
  });
});
