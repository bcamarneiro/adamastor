import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface SectionProps {
  title: ReactNode;
  /** What the section covers, and what it leaves out. */
  note?: ReactNode;
  /** Sits on the title line, at the right. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}

/** A listing section: a heavy rule, a title, and what follows it. */
export function Section({ title, note, aside, children, className, id }: SectionProps) {
  return (
    <section id={id} className={cn('border-neutral-12 border-t-2 pt-3', className)}>
      <div className="mb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-xl md:text-2xl">{title}</h2>
          {aside}
        </div>
        {note && <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default Section;
