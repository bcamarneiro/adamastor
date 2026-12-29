import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryStorage } from '@/test/memoryStorage';
import { createDeputyWithZeroMeetings, createMockDeputyDetail } from '@/test/mocks/deputies';
import { expectNoGradeLetter, expectNoScoreLanguage } from '@/test/scoreLanguage';
import { ShareableCard } from './ShareableCard';

function renderCard(deputy = createMockDeputyDetail()) {
  return render(
    <MemoryRouter>
      <ShareableCard deputy={deputy} />
    </MemoryRouter>
  );
}

describe('ShareableCard', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', { value: memoryStorage(), writable: true });
  });

  it('mostra o nome, o partido e o círculo do deputado', () => {
    renderCard();

    expect(screen.getByText('João Silva')).toBeTruthy();
    expect(screen.getByText('PS | Lisboa')).toBeTruthy();
  });

  it('mostra as presenças e as iniciativas em blocos separados, com a fonte', () => {
    renderCard();

    expect(screen.getByTestId('share-attendance').textContent).toContain('Presenças em plenário');
    expect(screen.getByTestId('share-attendance').textContent).toContain('93 %');
    expect(screen.getByTestId('share-initiatives').textContent).toContain('15');
    expect(screen.getByText('Fonte: parlamento.pt')).toBeTruthy();
  });

  it('diz «sem dados» quando não há registos de presenças, nunca 0 %', () => {
    renderCard(createDeputyWithZeroMeetings());

    expect(screen.getByTestId('share-attendance').textContent).toContain('sem dados');
    expect(screen.getByTestId('share-attendance').textContent).not.toContain('0 %');
  });

  it('não leva nota, pontos, posição, intervenções nem perguntas para a imagem partilhada', () => {
    const { container } = renderCard();

    expectNoScoreLanguage(container.textContent);
    expectNoGradeLetter(container);
    expect(container.textContent).not.toMatch(/Intervenções|Perguntas/i);
  });

  it('diz para onde levar o QR code da ficha', () => {
    renderCard();

    expect(screen.getByText('Lê o código para ver mais')).toBeTruthy();
  });
});
