import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { PageHeader } from './PageHeader';

const renderPageHeader = (props: React.ComponentProps<typeof PageHeader>) => {
  return render(
    <MemoryRouter>
      <PageHeader {...props} />
    </MemoryRouter>
  );
};

describe('PageHeader', () => {
  it('should render title', () => {
    renderPageHeader({ title: 'Test Title' });
    expect(screen.getByText('Test Title')).toBeInTheDocument();
  });

  it('should render description when provided', () => {
    renderPageHeader({ title: 'Title', description: 'Test description' });
    expect(screen.getByText('Test description')).toBeInTheDocument();
  });

  it('should render breadcrumbs when provided', () => {
    renderPageHeader({
      title: 'Title',
      breadcrumbs: [{ label: 'Home', href: '/' }, { label: 'Current' }],
    });
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Current')).toBeInTheDocument();
  });

  it('nomeia a navegação das migalhas em português', () => {
    renderPageHeader({
      title: 'Title',
      breadcrumbs: [{ label: 'Início', href: '/' }, { label: 'Distritos' }],
    });
    expect(screen.getByRole('navigation', { name: 'Navegação estrutural' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('should render actions when provided', () => {
    renderPageHeader({
      title: 'Title',
      actions: <button type="button">Action</button>,
    });
    expect(screen.getByRole('button', { name: 'Action' })).toBeInTheDocument();
  });

  it('é a capa amarela, com texto a tinta', () => {
    const { container } = renderPageHeader({ title: 'Title' });
    const header = container.querySelector('header');
    expect(header?.className).toContain('bg-yellow');
    expect(header?.className).toContain('text-ink');
  });
});
