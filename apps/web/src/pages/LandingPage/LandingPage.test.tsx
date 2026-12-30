import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OTHER_THEME, OTHER_THEME_NAME, THEMES } from 'shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';

vi.mock('../../components/MainNav', () => ({
  default: () => <nav data-testid="main-nav-component">MainNav</nav>,
}));

vi.mock('../../components/Footer', () => ({
  default: () => <footer data-testid="footer-component">Footer</footer>,
}));

vi.mock('../../components/SEO', () => ({
  SEO: () => null,
  SEO_CONFIGS: { landing: {} },
  getOrganizationSchema: () => ({}),
}));

vi.mock('@/services/districts', () => ({
  useDistrictStats: () => ({
    data: [
      { id: '1', name: 'Bragança', active_deputies: 3 },
      { id: '2', name: 'Porto', active_deputies: 40 },
    ],
    isLoading: false,
    error: null,
  }),
}));

import { COMO_VOTAVAS_PATH, SECTIONS, tabsOf } from '@/components/layout/siteMap';
import LandingPage from './LandingPage';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

const renderLandingPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('LandingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('localStorage', memoryStorage());
  });

  describe('Circle finder', () => {
    it('shows postal code lookup and districts link when nothing is saved', () => {
      renderLandingPage();
      expect(screen.getByText('Quem te representa no Parlamento?')).toBeInTheDocument();
      expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'escolhe-o no mapa' })).toHaveAttribute(
        'href',
        '/distritos'
      );
    });

    it('shows the saved circle with link and allows changing it', () => {
      localStorage.setItem('dolho:distrito', JSON.stringify({ slug: 'porto', name: 'Porto' }));
      renderLandingPage();
      expect(screen.getByText('Porto', { selector: 'strong' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Ver os deputados eleitos/ })).toHaveAttribute(
        'href',
        '/distrito/porto'
      );
      expect(screen.getAllByRole('link', { name: 'A tua semana' })[0]).toHaveAttribute(
        'href',
        '/semana'
      );
      fireEvent.click(screen.getByRole('button', { name: 'Mudar de círculo' }));
      expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
      expect(localStorage.getItem('dolho:distrito')).toBeNull();
    });
  });

  it('has one heading that says what the site is, inside one main', () => {
    renderLandingPage();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      "O Parlamento debaixo d'olho"
    );
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByTestId('main-nav-component')).toBeInTheDocument();
    expect(screen.getByTestId('footer-component')).toBeInTheDocument();
  });

  it('lists every circle with how many deputies sit for it', () => {
    renderLandingPage();
    expect(screen.getByRole('link', { name: /^Bragança\s*3 deputados$/ })).toHaveAttribute(
      'href',
      '/distrito/braganca'
    );
    expect(screen.getByRole('link', { name: /^Porto\s*40 deputados$/ })).toHaveAttribute(
      'href',
      '/distrito/porto'
    );
  });

  it('leads to the list, and to no ranking', () => {
    const { container } = renderLandingPage();
    const list = container.querySelector('a[href="/lista"]');
    expect(list?.textContent).toContain('por ordem alfabética');
    expect(container.querySelector('a[href^="/ranking"]')).toBeNull();
  });

  it.each([
    ['Votações', '/votacoes'],
    ['E tu, como votavas\\?', '/como-votavas'],
    ['Partidos', '/partidos'],
    ['Iniciativas', '/initiatives'],
    ['Metodologia', '/metodologia'],
    ['Contribuir', '/contribuir'],
  ])('leads to %s', (name, href) => {
    renderLandingPage();
    expect(screen.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute(
      'href',
      href
    );
  });

  it('offers each theme as a way in, in the order of the themes page', () => {
    renderLandingPage();
    const list = screen.getByTestId('landing-themes');
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')])
    ).toEqual([
      ...THEMES.map((theme) => [theme.name, `/temas/${theme.id}`]),
      [OTHER_THEME_NAME, `/temas/${OTHER_THEME}`],
    ]);
    expect(screen.getByText(/Por ordem alfabética, com «/)).toBeInTheDocument();
  });

  it('has one directory with every section and each of its tabs, under the names of the menu', () => {
    renderLandingPage();
    const directory = screen.getByTestId('landing-directory');
    const linked = within(directory)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    for (const section of SECTIONS) {
      expect(
        within(directory).getByRole('link', { name: new RegExp(`^${section.label}`) })
      ).toHaveAttribute('href', section.path);
      for (const page of tabsOf(section)) expect(linked).toContain(page.path);
    }
    expect(linked).toContain(COMO_VOTAVAS_PATH);
    expect(screen.getAllByRole('heading', { name: 'O que podes consultar' })).toHaveLength(1);
  });

  it('links to the source code', () => {
    renderLandingPage();
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute(
      'href',
      expect.stringContaining('github.com')
    );
  });
});
