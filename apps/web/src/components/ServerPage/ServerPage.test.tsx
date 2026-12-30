import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_HOLD_MS, prepareServerPage, ServerPage, takeServerPage } from './ServerPage';

function serverRoot(html: string) {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

let answer: (value: string) => void;

function App() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ['list'],
    queryFn: () =>
      new Promise<string>((resolve) => {
        answer = resolve;
      }),
  });
  return (
    <button type="button" onClick={() => navigate('/outra')}>
      {data ?? 'A carregar'}
    </button>
  );
}

function renderAt(html: string, path = '/votacoes') {
  const snapshot = takeServerPage(serverRoot(html), path);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <ServerPage snapshot={snapshot} fallback={null}>
          <App />
        </ServerPage>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('ServerPage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('takes nothing from an empty root or from the home page', () => {
    expect(takeServerPage(serverRoot(''), '/votacoes')).toBeNull();
    expect(takeServerPage(serverRoot('<main>Início</main>'), '/')).toBeNull();
  });

  it('keeps the page of the server until the data is there, and then shows only the app', async () => {
    renderAt('<main>Do servidor</main>');
    await wait(500);
    expect(screen.getByText('Do servidor')).toBeVisible();
    expect(screen.getByText('A carregar')).not.toBeVisible();

    answer('Lista');
    await wait(200);
    expect(screen.queryByText('Do servidor')).not.toBeInTheDocument();
    expect(screen.getByText('Lista')).toBeVisible();
  });

  it('does not wait for ever', async () => {
    renderAt('<main>Do servidor</main>');
    await wait(MAX_HOLD_MS + 10);
    expect(screen.queryByText('Do servidor')).not.toBeInTheDocument();
    expect(screen.getByText('A carregar')).toBeVisible();
  });

  it('gives way at once when the reader goes to another page', async () => {
    renderAt('<main>Do servidor</main>');
    await act(async () => screen.getByText('A carregar').click());
    expect(screen.queryByText('Do servidor')).not.toBeInTheDocument();
    expect(screen.getByText('A carregar')).toBeVisible();
  });

  it('keeps the focus of a reader who was already using the keyboard', async () => {
    const root = serverRoot('<a href="/temas">Temas</a><main id="conteudo" tabindex="-1"></main>');
    document.body.append(root);
    root.querySelector('a')?.focus();
    const snapshot = takeServerPage(root, '/votacoes');
    root.remove();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/votacoes']}>
          <ServerPage snapshot={snapshot} fallback={null}>
            <a href="/temas" data-testid="of-the-app">
              Temas
            </a>
            <main id="conteudo" tabIndex={-1} data-testid="main-of-the-app" />
          </ServerPage>
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(document.activeElement).toBe(snapshot?.focused);
    await wait(200);
    expect(screen.getByTestId('of-the-app')).toHaveFocus();
  });

  it('gives the focus to the content when the app has no such link', async () => {
    const snapshot = takeServerPage(
      serverRoot('<main id="conteudo" tabindex="-1">Do servidor</main>'),
      '/votacoes'
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/votacoes']}>
          <ServerPage snapshot={snapshot} fallback={null}>
            <main id="conteudo" tabIndex={-1} data-testid="main-of-the-app" />
          </ServerPage>
        </MemoryRouter>
      </QueryClientProvider>
    );
    screen.getByText('Do servidor').focus();
    await wait(200);
    expect(screen.getByTestId('main-of-the-app')).toHaveFocus();
  });

  it('shows the app directly when the server wrote nothing', () => {
    renderAt('');
    expect(screen.queryByTestId('server-page')).not.toBeInTheDocument();
    expect(screen.getByText('A carregar')).toBeVisible();
  });

  describe('prepareServerPage (in-place mount)', () => {
    it('returns the root directly with no snapshot when the root is empty', () => {
      const root = serverRoot('');
      expect(prepareServerPage(root, '/')).toEqual({ mount: root, snapshot: null });
    });

    it('keeps the server nodes untouched in place and swaps once settled', async () => {
      const root = serverRoot('<main id="conteudo" tabindex="-1">Capa do servidor</main>');
      document.body.append(root);
      const serverMain = root.firstChild as HTMLElement;
      const { mount, snapshot } = prepareServerPage(root, '/lista');

      expect(snapshot).not.toBeNull();
      expect(mount).not.toBe(root);
      expect(mount.hidden).toBe(true);
      expect(serverMain.parentNode).toBe(root);

      const { unmount } = render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={['/lista']}>
            <ServerPage snapshot={snapshot} fallback={null}>
              <App />
            </ServerPage>
          </MemoryRouter>
        </QueryClientProvider>,
        { container: mount }
      );

      await wait(500);
      expect(serverMain.isConnected).toBe(true);
      expect(serverMain.parentNode).toBe(root);
      expect(mount.hidden).toBe(true);

      answer('Lista');
      await wait(200);
      expect(serverMain.isConnected).toBe(false);
      expect(mount.hidden).toBe(false);
      expect(screen.getByText('Lista')).toBeVisible();

      unmount();
      root.remove();
    });

    it('does not make the home page wait for data', async () => {
      const root = serverRoot('<main id="conteudo" tabindex="-1">Capa do servidor</main>');
      document.body.append(root);
      const { mount, snapshot } = prepareServerPage(root, '/');
      const { unmount } = render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={['/']}>
            <ServerPage snapshot={snapshot} fallback={null}>
              <App />
            </ServerPage>
          </MemoryRouter>
        </QueryClientProvider>,
        { container: mount }
      );

      await wait(200);
      expect(screen.queryByText('Capa do servidor')).not.toBeInTheDocument();
      expect(mount.hidden).toBe(false);

      unmount();
      root.remove();
    });

    it('preserves keyboard focus from the live server DOM across the swap', async () => {
      const root = serverRoot(
        '<a href="/temas">Temas</a><main id="conteudo" tabindex="-1"></main>'
      );
      document.body.append(root);
      const serverLink = root.querySelector('a') as HTMLAnchorElement;
      serverLink.focus();

      const { mount, snapshot } = prepareServerPage(root, '/votacoes');
      // Focus stays on the untouched server link while the app mounts hidden.
      expect(document.activeElement).toBe(serverLink);

      const { unmount } = render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={['/votacoes']}>
            <ServerPage snapshot={snapshot} fallback={null}>
              <a href="/temas" data-testid="of-the-app">
                Temas
              </a>
              <main id="conteudo" tabIndex={-1} data-testid="main-of-the-app" />
            </ServerPage>
          </MemoryRouter>
        </QueryClientProvider>,
        { container: mount }
      );

      expect(document.activeElement).toBe(serverLink);
      await wait(200);
      expect(mount.hidden).toBe(false);
      expect(serverLink.isConnected).toBe(false);
      expect(screen.getByTestId('of-the-app')).toHaveFocus();

      unmount();
      root.remove();
    });
  });
});
