import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VerifyNumber } from './VerifyNumber';

describe('VerifyNumber', () => {
  it('reveals official source link, scope, and formatted date when opened', () => {
    render(
      <VerifyNumber
        sourceLabel="Dados Abertos — Iniciativas (parlamento.pt)"
        sourceUrl="https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx"
        scope="XVII Legislatura: iniciativas legislativas"
        dataDate="2026-12-29T07:00:00Z"
      />
    );

    const summary = screen.getByText('Como verificar este número');
    const details = summary.closest('details');
    expect(details?.open).toBe(false);

    fireEvent.click(summary);

    const link = screen.getByRole('link', { name: /Dados Abertos — Iniciativas/i });
    expect(link).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx'
    );
    expect(screen.getByText('XVII Legislatura: iniciativas legislativas')).toBeInTheDocument();
    expect(screen.getByText(/29 de dezembro de 2026/)).toBeInTheDocument();
  });

  it('shows "sem dados" when no timestamp is available', () => {
    render(
      <VerifyNumber
        sourceLabel="Reuniões Plenárias (parlamento.pt)"
        sourceUrl="https://www.parlamento.pt/DeputadoGP/Paginas/reunioesplenarias.aspx"
        scope="Apenas reuniões plenárias da XVII Legislatura"
        dataDate={null}
      />
    );

    expect(screen.getByText('sem dados')).toBeInTheDocument();
  });
});
