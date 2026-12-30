import { OTHER_THEME, THEMES, themeName } from 'shared';
import { describe, expect, it } from 'vitest';
import { THEME_TEXT, themePreview } from './previews';
import { matchShareRoute } from './routes';

describe('theme previews', () => {
  it('says exactly what the published theme table says', () => {
    expect(THEME_TEXT).toEqual(
      Object.fromEntries(THEMES.map(({ id, name, description }) => [id, { name, description }]))
    );
  });

  it('gives each theme its own preview and leaves unknown themes with the generic one', () => {
    expect(matchShareRoute('/temas')).toEqual({ kind: 'static', path: '/temas' });
    expect(matchShareRoute('/temas/habitacao')).toEqual({ kind: 'theme', id: 'habitacao' });
    expect(matchShareRoute('/temas/outros')).toEqual({ kind: 'theme', id: 'outros' });
    expect(themePreview('outros').title).toBe(`${themeName(OTHER_THEME)} — Temas`);
    expect(matchShareRoute('/temas/constructor')).toBeNull();
    expect(themePreview('habitacao').title).toBe('Habitação — Temas');
  });
});
