import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { matchFeedRequest, ministrySlug } from '@/lib/feeds/routes';
import { THEME_TEXT } from '@/lib/share/previews';
import { FeedLinks } from './FeedLinks';

describe('FeedLinks', () => {
  it('links each feed and announces it in the document head', () => {
    render(
      <FeedLinks
        feeds={[
          { href: '/feeds/leis', label: 'Novas leis' },
          { href: '/feeds/vetos', label: 'Vetos' },
        ]}
      />
    );

    const link = screen.getByRole('link', { name: 'Novas leis' });
    expect(link).toHaveAttribute('href', '/feeds/leis');
    expect(link).toHaveAttribute('type', 'application/atom+xml');

    const announced = document.head.querySelectorAll(
      'link[rel="alternate"][type="application/atom+xml"]'
    );
    expect([...announced].map((el) => el.getAttribute('href'))).toEqual([
      '/feeds/leis',
      '/feeds/vetos',
    ]);
  });

  it('every address the pages link to is one the feed endpoint answers', () => {
    const addresses = [
      '/feeds/votacoes',
      '/feeds/leis',
      '/feeds/vetos',
      ...Object.keys(THEME_TEXT).map((id) => `/feeds/temas/${id}`),
      '/feeds/temas/outros',
      `/feeds/perguntas/prazo-ultrapassado/${ministrySlug('Ministra da Saúde')}`,
      '/feeds/deputado/3f2504e0-4f89-41d3-9a0c-0305e82c3301/iniciativas',
    ];
    for (const address of addresses) {
      const match = matchFeedRequest(new Request(`https://example.org${address}`));
      expect(match.ok, address).toBe(true);
    }
  });
});
