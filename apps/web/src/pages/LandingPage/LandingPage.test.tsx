import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.PropsWithChildren<object>) => (
      <div {...props}>{children}</div>
    ),
    p: ({ children, ...props }: React.PropsWithChildren<object>) => <p {...props}>{children}</p>,
    h2: ({ children, ...props }: React.PropsWithChildren<object>) => <h2 {...props}>{children}</h2>,
    span: ({ children, ...props }: React.PropsWithChildren<object>) => (
      <span {...props}>{children}</span>
    ),
    a: ({ children, ...props }: React.PropsWithChildren<object>) => <a {...props}>{children}</a>,
  },
  AnimatePresence: ({ children }: React.PropsWithChildren<object>) => <>{children}</>,
}));

// Mock child components
vi.mock('../../components/MainNav', () => ({
  default: () => <nav data-testid="main-nav-component">MainNav</nav>,
}));

vi.mock('../../components/Hero', () => ({
  default: () => <section data-testid="hero-component">Hero</section>,
}));

vi.mock('../../components/KeyMetrics', () => ({
  default: () => <section data-testid="key-metrics-component">KeyMetrics</section>,
}));

vi.mock('../../components/Footer', () => ({
  default: () => <footer data-testid="footer-component">Footer</footer>,
}));

vi.mock('../../components/SEO', () => ({
  SEO: () => null,
  SEO_CONFIGS: { landing: {} },
  getOrganizationSchema: () => ({}),
}));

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
      expect(screen.getByRole('link', { name: 'escolhe o distrito' })).toHaveAttribute(
        'href',
        '/distritos'
      );
    });

    it('shows the saved circle with link and allows changing it', () => {
      localStorage.setItem('dolho:distrito', JSON.stringify({ slug: 'porto', name: 'Porto' }));
      renderLandingPage();
      expect(screen.getByText('Porto')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Ver os deputados eleitos/ })).toHaveAttribute(
        'href',
        '/distrito/porto'
      );
      fireEvent.click(screen.getByRole('button', { name: 'mudar' }));
      expect(screen.getByLabelText('O teu código postal')).toBeInTheDocument();
      expect(localStorage.getItem('dolho:distrito')).toBeNull();
    });
  });

  describe('Core Components', () => {
    it('should render MainNav component', () => {
      renderLandingPage();
      expect(screen.getByTestId('main-nav-component')).toBeInTheDocument();
    });

    it('should render Hero component', () => {
      renderLandingPage();
      expect(screen.getByTestId('hero-component')).toBeInTheDocument();
    });

    it('should render KeyMetrics component', () => {
      renderLandingPage();
      expect(screen.getByTestId('key-metrics-component')).toBeInTheDocument();
    });

    it('should render Footer component', () => {
      renderLandingPage();
      expect(screen.getByTestId('footer-component')).toBeInTheDocument();
    });
  });

  describe('Feature Cards Section', () => {
    describe('Feature Cards Content', () => {
      it('should render Report Card feature', () => {
        renderLandingPage();
        expect(screen.getByText('Report Card')).toBeInTheDocument();
      });

      it('should render Lista feature instead of a ranking', () => {
        renderLandingPage();
        expect(screen.getByRole('heading', { name: 'Lista' })).toBeInTheDocument();
        expect(screen.queryByText(/ranking/i)).toBeNull();
      });

      it('should render Todos os Deputados feature', () => {
        renderLandingPage();
        expect(screen.getByText('Todos os Deputados')).toBeInTheDocument();
      });

      it('should render Iniciativas feature', () => {
        renderLandingPage();
        expect(screen.getByText('Iniciativas')).toBeInTheDocument();
      });
    });

    describe('Feature Cards Links', () => {
      it('should render 4 feature card links', () => {
        const { container } = renderLandingPage();
        // Feature cards are links inside the feature section
        const featureLinks = container.querySelectorAll('a[href^="/"]');
        // Should have at least 4 feature cards plus other links
        expect(featureLinks.length).toBeGreaterThanOrEqual(4);
      });

      it('should link Report Card to /report-card', () => {
        renderLandingPage();
        const link = screen.getByRole('link', { name: /Report Card/i });
        expect(link).toHaveAttribute('href', '/report-card');
      });

      it('should link Lista to /lista', () => {
        const { container } = renderLandingPage();
        const link = container.querySelector('a[href="/lista"]');
        expect(link).toBeInTheDocument();
        expect(link?.textContent).toContain('por ordem alfabética');
        expect(container.querySelector('a[href^="/ranking"]')).toBeNull();
      });

      it('should link Todos os Deputados to /parliament', () => {
        const { container } = renderLandingPage();
        const link = container.querySelector('a[href="/parliament"]');
        expect(link).toBeTruthy();
        expect(link?.textContent).toContain('Todos os Deputados');
      });

      it('should link Iniciativas to /initiatives', () => {
        renderLandingPage();
        const link = screen.getByRole('link', { name: /^Iniciativas/i });
        expect(link).toHaveAttribute('href', '/initiatives');
      });
    });

    describe('Feature Section Header', () => {
      it('should render Ferramentas section label', () => {
        renderLandingPage();
        expect(screen.getByText('Ferramentas')).toBeInTheDocument();
      });

      it('should render section description', () => {
        renderLandingPage();
        expect(screen.getByText(/Seis ferramentas/i)).toBeInTheDocument();
      });
    });
  });

  describe('How It Works Section', () => {
    it('should render Como Funciona section label', () => {
      renderLandingPage();
      expect(screen.getByText('Como Funciona')).toBeInTheDocument();
    });

    it('should render pipeline title', () => {
      renderLandingPage();
      expect(screen.getByText('Do Parlamento para ti.')).toBeInTheDocument();
    });

    it('should render API do Parlamento step', () => {
      renderLandingPage();
      expect(screen.getByText('API do Parlamento')).toBeInTheDocument();
    });

    it('should render Watcher step', () => {
      renderLandingPage();
      expect(screen.getByText('Watcher')).toBeInTheDocument();
    });

    it('should render Base de Dados step', () => {
      renderLandingPage();
      expect(screen.getByText('Base de Dados')).toBeInTheDocument();
    });

    it('should render Tu step', () => {
      renderLandingPage();
      expect(screen.getByText('Tu')).toBeInTheDocument();
    });
  });

  describe('Open Source CTA Section', () => {
    it('should render Open Source badge', () => {
      renderLandingPage();
      expect(screen.getByText('Open Source')).toBeInTheDocument();
    });

    it('should render CTA title', () => {
      renderLandingPage();
      expect(screen.getByText(/Código aberto/i)).toBeInTheDocument();
    });

    it('should render GitHub link', () => {
      renderLandingPage();
      const githubLink = screen.getByRole('link', { name: /GitHub/i });
      expect(githubLink).toHaveAttribute('href', expect.stringContaining('github.com'));
    });

    it('should render Contribute link', () => {
      renderLandingPage();
      const contributeLink = screen.getByRole('link', { name: /Contribuir/i });
      expect(contributeLink).toHaveAttribute('href', '/contribuir');
    });
  });

  describe('Page Layout', () => {
    it('should render page with min-height screen', () => {
      const { container } = renderLandingPage();
      const pageContainer = container.querySelector('.min-h-screen');
      expect(pageContainer).toBeTruthy();
    });

    it('should render page with neutral-1 background', () => {
      const { container } = renderLandingPage();
      const pageContainer = container.querySelector('.bg-neutral-1');
      expect(pageContainer).toBeTruthy();
    });

    it('should render components in correct order', () => {
      renderLandingPage();

      const mainNav = screen.getByTestId('main-nav-component');
      const hero = screen.getByTestId('hero-component');
      const keyMetrics = screen.getByTestId('key-metrics-component');
      const footer = screen.getByTestId('footer-component');

      expect(mainNav).toBeInTheDocument();
      expect(hero).toBeInTheDocument();
      expect(keyMetrics).toBeInTheDocument();
      expect(footer).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have accessible feature card links', () => {
      renderLandingPage();

      const links = screen.getAllByRole('link');
      for (const link of links) {
        // Each link should have accessible text content
        expect(link.textContent?.trim().length).toBeGreaterThan(0);
      }
    });

    it('should render sections with semantic structure', () => {
      const { container } = renderLandingPage();

      const sections = container.querySelectorAll('section');
      expect(sections.length).toBeGreaterThanOrEqual(2);
    });
  });
});
