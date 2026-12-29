import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DebaixoDolhoLogo from '@/components/ui/Icons/DebaixoDolhoLogo';
import { useOnboardingDismissed } from '@/hooks/useFirstVisit';

const ONBOARDING_STEPS: { title: string; description: string; link?: string; cta?: string }[] = [
  {
    title: "Bem-vindo ao Debaixo d'olho!",
    description:
      'Transparência parlamentar: acompanha o trabalho dos teus deputados, com dados oficiais do Parlamento.',
  },
  {
    title: 'Descobre o Teu Deputado',
    description: 'Insere o teu código postal e vê quem te representa na Assembleia da República.',
    link: '/report-card',
    cta: 'Ver Agora',
  },
  {
    title: 'Explora Mais',
    description: 'A lista de todos os deputados, os partidos e os distritos, lado a lado.',
  },
];

export function OnboardingModal() {
  const { isDismissed, isLoading, dismiss } = useOnboardingDismissed();
  const [currentStep, setCurrentStep] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isOpen = !isLoading && !isDismissed;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && dialog && !dialog.open) dialog.showModal();
  }, [isOpen]);

  // Don't render while loading or if dismissed
  if (!isOpen) {
    return null;
  }

  const step = ONBOARDING_STEPS[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      dismiss();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstStep) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  return (
    // Escape closes a native dialog by itself, so closing counts as dismissing.
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={dismiss}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] border-2 border-neutral-12 bg-neutral-1 p-5 text-neutral-12 backdrop:bg-ink/60"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 font-bold">
          <DebaixoDolhoLogo size="sm" decorative className="bg-yellow p-0.5 text-ink" />
          Debaixo d'olho
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fechar"
          className="-mr-2 inline-flex size-11 items-center justify-center hover:bg-neutral-3"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div aria-live="polite" className="mt-3 min-h-48 border-neutral-12 border-t-2 pt-4">
        <p className="type-narrow text-neutral-10 text-sm">
          Passo {currentStep + 1} de {ONBOARDING_STEPS.length}
        </p>
        <h2 id={titleId} className="mt-1 text-2xl">
          {step.title}
        </h2>
        <p className="mt-2">{step.description}</p>
        {step.link && (
          <Link to={step.link} onClick={dismiss} className="link mt-2 inline-block py-2 font-bold">
            {step.cta}
          </Link>
        )}
      </div>

      <div className="mt-4 flex justify-between gap-3">
        {/* aria-disabled, not disabled: the focus stays on it when the first step is reached. */}
        <button
          type="button"
          onClick={handlePrev}
          aria-disabled={isFirstStep}
          className="btn-outline aria-disabled:cursor-default aria-disabled:border-neutral-5 aria-disabled:text-neutral-10 aria-disabled:hover:bg-transparent"
        >
          Anterior
        </button>
        <button type="button" onClick={handleNext} className="btn">
          {isLastStep ? 'Começar' : 'Próximo'}
        </button>
      </div>

      <button type="button" onClick={dismiss} className="link mt-3 min-h-11 w-full text-sm">
        Não mostrar novamente
      </button>
    </dialog>
  );
}
