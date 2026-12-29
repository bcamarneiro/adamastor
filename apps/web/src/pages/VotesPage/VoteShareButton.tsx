import { Check, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface VoteShareButtonProps {
  title: string;
  path: string;
}

/** The reader closed the system share sheet. Nothing failed, so nothing else happens. */
function isCancel(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') return true;
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

function resolveShareUrl(path: string): string {
  if (window.location.origin && window.location.origin !== 'null') {
    return `${window.location.origin}${path}`;
  }
  return window.location.href;
}

export function VoteShareButton({ title, path }: VoteShareButtonProps) {
  const [status, setStatus] = useState<'idle' | 'shared' | 'copied' | 'error'>('idle');
  const [announcement, setAnnouncement] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    []
  );

  const announce = (nextStatus: 'shared' | 'copied' | 'error', message: string) => {
    clearTimeout(timer.current);
    setStatus(nextStatus);
    setAnnouncement(message);
    timer.current = setTimeout(() => {
      setStatus('idle');
      setAnnouncement('');
    }, 3000);
  };

  const handleShare = async () => {
    const url = resolveShareUrl(path);

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        announce('shared', 'Ligação partilhada.');
        return;
      } catch (error) {
        if (isCancel(error)) return;
      }
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(url);
      announce('copied', 'Ligação copiada.');
    } catch {
      announce('error', 'Não foi possível copiar a ligação.');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={handleShare} className="btn-outline">
        {status === 'copied' ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Share2 className="size-4" aria-hidden="true" />
        )}
        Partilhar
      </button>
      <span
        role="status"
        aria-live="polite"
        className={announcement ? 'font-semibold text-sm' : 'sr-only'}
      >
        {announcement}
      </span>
    </div>
  );
}
