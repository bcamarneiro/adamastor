import * as Tooltip from '@radix-ui/react-tooltip';
import { HelpCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface HelpTooltipProps {
  content: ReactNode;
  children?: ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  className?: string;
  iconClassName?: string;
  delayDuration?: number;
}

export function HelpTooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  className,
  iconClassName,
  delayDuration = 200,
}: HelpTooltipProps) {
  return (
    <Tooltip.Provider delayDuration={delayDuration}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          {children || (
            <button
              type="button"
              className={cn(
                'inline-flex items-center justify-center p-0.5 rounded-full text-neutral-9 hover:text-neutral-11 hover:bg-neutral-3 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-9',
                iconClassName
              )}
              aria-label="Ajuda"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side={side}
            align={align}
            sideOffset={5}
            className={cn(
              'z-50 max-w-xs px-3 py-2 text-sm bg-neutral-12 text-neutral-1 rounded-lg shadow-lg',
              'animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
              'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
              className
            )}
          >
            {content}
            <Tooltip.Arrow className="fill-neutral-12" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

// Help texts for the indicators the site shows
export const HELP_TEXTS = {
  attendance:
    'Percentagem de reuniões plenárias em que o deputado esteve presente, segundo os registos oficiais. Não conta comissões nem outro trabalho parlamentar.',
  proposals:
    'Número de iniciativas legislativas (projetos de lei, de resolução, etc.) em que o deputado é autor ou coautor. Não mede a qualidade nem o resultado das iniciativas.',
  partyVotes:
    'Como votou o grupo parlamentar do deputado nas votações registadas: a favor, contra ou abstenção. Não é o voto individual do deputado.',
};
