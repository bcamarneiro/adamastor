import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';
import {
  clearSavedDistrict,
  getSavedDistrict,
  SAVED_DISTRICT_KEY,
  saveDistrict,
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
