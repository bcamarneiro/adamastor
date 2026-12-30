import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Footer from './Footer';
import { PROJECT_PAGES, SECTIONS } from './layout/siteMap';

vi.stubGlobal('__APP_VERSION__', '0.0.0');

describe('Footer', () => {
  it('links every page of the site map under its own name, and each section by its name', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    const footer = screen.getByRole('contentinfo');
    const linked = within(footer)
      .getAllByRole('link')
      .map((link) => `${link.textContent} → ${link.getAttribute('href')}`);
    const pages = [...SECTIONS.flatMap((section) => section.pages), ...PROJECT_PAGES];
    for (const page of pages) {
      expect(linked.filter((link) => link === `${page.label} → ${page.path}`)).toHaveLength(1);
    }
    for (const section of SECTIONS) {
      expect(linked).toContain(`${section.label} → ${section.path}`);
    }
    expect(within(footer).getByRole('link', { name: 'Sobre' })).toHaveAttribute('href', '/about');
  });
});
