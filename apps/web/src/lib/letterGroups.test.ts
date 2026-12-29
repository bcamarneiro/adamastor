import { describe, expect, it } from 'vitest';
import { groupByLetter } from './letterGroups';

describe('groupByLetter', () => {
  it('files accented names under the plain letter and keeps the order', () => {
    const names = ['Álvaro', 'Ana', 'Bruno', 'Érica', 'Eva'];

    expect(groupByLetter(names, (name) => name)).toEqual([
      { letter: 'A', items: ['Álvaro', 'Ana'] },
      { letter: 'B', items: ['Bruno'] },
      { letter: 'E', items: ['Érica', 'Eva'] },
    ]);
  });

  it('gives no groups for an empty list', () => {
    expect(groupByLetter([], String)).toEqual([]);
  });
});
