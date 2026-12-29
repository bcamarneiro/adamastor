import { useGlobalLoading } from '../../hooks/useGlobalLoading';
import DebaixoDolhoLogo from '../ui/Icons/DebaixoDolhoLogo';

/**
 * Says that data is on its way, in a corner, without covering what is already
 * on the page. useGlobalLoading waits 200ms, so fast requests never show it.
 */
const LoadingScreen = () => {
  const { isLoading } = useGlobalLoading();

  if (!isLoading) return null;

  return (
    <div
      className="fixed right-4 bottom-4 z-50 flex items-center gap-2.5 bg-ink px-4 py-2.5 font-semibold text-sm text-yellow"
      role="status"
      aria-live="polite"
      aria-label="A carregar conteúdo"
    >
      <DebaixoDolhoLogo size="sm" decorative className="animate-pulse bg-yellow p-0.5 text-ink" />A
      carregar...
    </div>
  );
};

export default LoadingScreen;
