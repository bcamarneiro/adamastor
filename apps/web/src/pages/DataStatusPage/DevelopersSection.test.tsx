import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '@/mcp/catalog';
import { expectNoGradeLetter } from '@/test/scoreLanguage';
import { DevelopersSection } from './DevelopersSection';

describe('DevelopersSection', () => {
  it('gives the endpoint, the summary for language models and every tool', () => {
    const { container } = render(<DevelopersSection />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Para programadores e assistentes de IA' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('mcp-endpoint')).toHaveTextContent(
      'https://debaixo-dolho.vercel.app/api/mcp'
    );
    expect(screen.getByRole('link', { name: '/llms.txt' })).toHaveAttribute('href', '/llms.txt');
    expect(screen.getByRole('link', { name: '/feeds/index.json' })).toHaveAttribute(
      'href',
      '/feeds/index.json'
    );

    const tools = within(screen.getByTestId('mcp-tools')).getAllByRole('listitem');
    expect(tools).toHaveLength(TOOLS.length);
    for (const tool of TOOLS) expect(screen.getByText(tool.name)).toBeInTheDocument();
    // The rules are said once, below the list, not at the end of every tool.
    expect(tools[0].textContent).not.toContain('Regras:');

    expectNoGradeLetter(container);
  });

  it('states the rules the endpoint follows', () => {
    render(<DevelopersSection />);

    expect(screen.getByRole('heading', { level: 3, name: 'Regras' })).toBeInTheDocument();
    expect(screen.getByText(/Nunca são atribuídas a um deputado/)).toBeInTheDocument();
    expect(screen.getByText(/vem como «sem dados», nunca como zero/)).toBeInTheDocument();
    expect(screen.getByText(/Sem data de nascimento, contactos ou família/)).toBeInTheDocument();
    expect(screen.getByText('Cada pedido devolve no máximo 30 resultados.')).toBeInTheDocument();
    expect(screen.getByText(/não regista o texto do que é perguntado/)).toBeInTheDocument();
  });
});
