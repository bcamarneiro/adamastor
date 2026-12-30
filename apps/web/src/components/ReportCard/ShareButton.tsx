import { toPng } from 'html-to-image';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { measure } from '@/lib/measure';
import { useFeatureFlags } from '@/store/useFeatureFlags';
import type { DeputyDetail } from '../../lib/supabase';
import { ShareableCard } from './ShareableCard';

interface ShareButtonProps {
  deputy: DeputyDetail;
}

/** The reader closed the system share sheet. Nothing failed, so nothing else opens. */
const isCancel = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

export function ShareButton({ deputy }: ShareButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { flags } = useFeatureFlags();

  const generateImage = async (): Promise<string | null> => {
    if (!cardRef.current) return null;

    try {
      setIsGenerating(true);
      const dataUrl = await toPng(cardRef.current, {
        quality: 1,
        pixelRatio: 1,
        cacheBust: true,
      });
      return dataUrl;
    } catch (error) {
      console.error('Error generating image:', error);
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = async () => {
    const text = `Vê o trabalho de ${deputy.short_name} no Parlamento, com dados oficiais:`;
    const url = window.location.href;

    // Try Web Share API first (for mobile)
    if (navigator.share) {
      try {
        const imageUrl = await generateImage();
        if (imageUrl) {
          // Convert data URL to blob
          const response = await fetch(imageUrl);
          const blob = await response.blob();
          const file = new File([blob], `${deputy.short_name}-debaixo-dolho.png`, {
            type: 'image/png',
          });

          await navigator.share({
            title: deputy.short_name,
            text,
            url,
            files: [file],
          });
          measure('partilhou', { via: 'sistema' });
          return;
        }
      } catch (err) {
        if (isCancel(err)) return;
        // If file sharing fails, try without file
        try {
          await navigator.share({ title: deputy.short_name, text, url });
          measure('partilhou', { via: 'sistema' });
          return;
        } catch (e) {
          if (isCancel(e)) return;
        }
      }
    }

    // Fallback: show modal with options
    dialogRef.current?.showModal();
  };

  const handleDownload = async () => {
    const imageUrl = await generateImage();
    if (imageUrl) {
      const link = document.createElement('a');
      link.download = `${deputy.short_name.replace(/\s+/g, '-')}-debaixo-dolho.png`;
      link.href = imageUrl;
      link.click();
      dialogRef.current?.close();
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    measure('partilhou', { via: 'copiar' });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleShare}
        disabled={isGenerating}
        className="link -my-2 inline-flex min-h-10 items-center gap-1.5 text-sm"
      >
        <Share2 className="size-4" aria-hidden="true" />
        {isGenerating ? 'A gerar...' : 'Partilhar'}
      </button>

      {/* Drawn off screen, only to be turned into an image. */}
      <div aria-hidden="true" inert className="fixed top-0 -left-[9999px] overflow-hidden">
        <ShareableCard ref={cardRef} deputy={deputy} />
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] border-2 border-neutral-12 bg-neutral-1 p-5 text-neutral-12 backdrop:bg-ink/60"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl">
            Partilhar esta página
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => dialogRef.current?.close()}
            className="-mr-2 inline-flex size-11 items-center justify-center hover:bg-neutral-3"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <button type="button" onClick={handleCopyLink} className="btn">
            {copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copied ? 'Link copiado' : 'Copiar link'}
          </button>
          {flags.downloadImage && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={isGenerating}
              className="btn-outline"
            >
              <Download className="size-4" aria-hidden="true" />
              Descarregar imagem
            </button>
          )}
          <span role="status" className="sr-only">
            {copied ? 'Link copiado' : ''}
          </span>
        </div>
      </dialog>
    </>
  );
}
