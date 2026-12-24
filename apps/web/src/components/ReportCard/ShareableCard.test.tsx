import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryStorage } from '@/test/memoryStorage';
import { createMockDeputyDetail } from '@/test/mocks/deputies';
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

  it('mostra as contagens de propostas e intervenções', () => {
    renderCard();

    expect(screen.getByText('Propostas')).toBeTruthy();
    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.getByText('Intervenções')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('não leva a nota nem a pontuação para a imagem partilhada', () => {
    renderCard(createMockDeputyDetail({ grade: 'B', work_score: 78.5 }));

    expect(screen.queryByText('B')).toBeNull();
    expect(screen.queryByText(/78[.,]5/)).toBeNull();
    expect(screen.queryByText(/Nota/i)).toBeNull();
  });

  it('diz para onde levar o QR code da ficha', () => {
    renderCard();

    expect(screen.getByText('Escaneia para ver mais')).toBeTruthy();
  });
});
