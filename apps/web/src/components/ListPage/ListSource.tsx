import type { ReactNode } from 'react';
import { Section } from '@/components/layout';

export const LIST_SOURCE_TITLE = 'Como contamos';

/**
 * The last block of a list page: what the list and its numbers count, for which legislature,
 * and where the official record is.
 */
export function ListSource({
  children,
  id,
  className = 'mt-12',
}: {
  children: ReactNode;
  id?: string;
  /** Spacing above. Pass an empty string when the parent already spaces its blocks. */
  className?: string;
}) {
  return (
    <Section id={id} title={LIST_SOURCE_TITLE} className={className}>
      <div
        data-testid="list-source"
        className="max-w-[75ch] space-y-3 text-neutral-11 text-sm leading-relaxed"
      >
        {children}
      </div>
    </Section>
  );
}
