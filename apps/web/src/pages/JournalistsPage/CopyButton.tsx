import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { measure } from '@/lib/measure';

interface CopyButtonProps {
  /** What is being copied. It is all the statistics learn. */
  kind: 'citação' | 'feed';
  /** Text copied to the clipboard when activated. Never sent to analytics. */
  text: string;
  /** Visible label on the button. */
  label?: string;
  /** Context read by screen readers to distinguish multiple copy buttons on the page. */
  subject: string;
  disabled?: boolean;
  testId?: string;
}

/** Accessible copy button with polite live-region confirmation and keyboard support. */
export function CopyButton({
  kind,
  text,
  label = 'Copiar',
  subject,
  disabled = false,
  testId,
}: CopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [announcement, setAnnouncement] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    []
  );

  const announce = (nextStatus: 'copied' | 'error', message: string) => {
    clearTimeout(timer.current);
    setStatus(nextStatus);
    setAnnouncement(message);
    timer.current = setTimeout(() => {
      setStatus('idle');
      setAnnouncement('');
    }, 3000);
  };

  const handleCopy = async () => {
    if (disabled || !text) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      measure('copiou', { kind });
      announce('copied', `Copiado: ${subject}.`);
    } catch {
      announce('error', `Não foi possível copiar ${subject}.`);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleCopy}
        disabled={disabled}
        data-testid={testId}
        className="btn-outline disabled:border-neutral-6 disabled:bg-neutral-3 disabled:text-neutral-10"
      >
        {status === 'copied' ? (
          <Check className="size-4 shrink-0" aria-hidden="true" />
        ) : (
          <Copy className="size-4 shrink-0" aria-hidden="true" />
        )}
        <span>{status === 'copied' ? 'Copiado' : label}</span>
        <span className="sr-only"> — {subject}</span>
      </button>
      <span
        role="status"
        aria-live="polite"
        className={
          status === 'error'
            ? 'font-semibold text-danger-9 text-sm'
            : announcement
              ? 'font-semibold text-sm'
              : 'sr-only'
        }
      >
        {announcement}
      </span>
    </div>
  );
}
