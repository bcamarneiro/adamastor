import { Component, type ReactNode } from 'react';
import { Sentry } from '@/lib/sentry';
import { cn } from '@/lib/utils';
import { useAppSettingsStore } from '@/store/useAppSettingsStore';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);

    // Report to Sentry
    Sentry.captureException(error, {
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
    });
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Plain markup on purpose: the navigation or the footer may be what broke.
      const { theme } = useAppSettingsStore.getState();

      return (
        <main className={cn('min-h-dvh bg-neutral-1 text-neutral-12', theme === 'dark' && 'dark')}>
          <div role="alert" className="bg-yellow pt-8 pb-7 text-ink md:pt-12 md:pb-9">
            <div className="page-width flex flex-col items-start gap-3">
              <h1 className="type-wide text-4xl md:text-6xl">Algo correu mal</h1>
              <p className="max-w-[62ch] text-lg leading-snug">
                Ocorreu um erro inesperado. Por favor, tenta recarregar a página.
              </p>
              <button type="button" onClick={() => window.location.reload()} className="btn">
                Recarregar página
              </button>
            </div>
          </div>
          {import.meta.env.DEV && this.state.error && (
            <details className="page-width py-6">
              <summary className="cursor-pointer">Detalhes do erro (dev)</summary>
              <pre className="mt-2 overflow-auto bg-neutral-3 p-4 text-danger-11 text-sm">
                {this.state.error.stack || this.state.error.message}
              </pre>
            </details>
          )}
        </main>
      );
    }

    return this.props.children;
  }
}
