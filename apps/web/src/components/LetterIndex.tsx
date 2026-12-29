import { type ReactNode, useEffect, useState } from 'react';
import type { LetterGroup } from '@/lib/letterGroups';

interface LetterIndexProps<T> {
  groups: LetterGroup<T>[];
  nameOf: (item: T) => string;
  /** Names the columns of figures, repeated on every letter. */
  captions?: ReactNode;
  renderItem: (item: T) => ReactNode;
}

/** A guide word. On a phone only the first name fits. */
function GuideWord({ name }: { name: string }) {
  const [first, ...rest] = name.split(' ');

  return (
    <>
      {first}
      {rest.length > 0 && <span className="max-sm:hidden"> {rest.join(' ')}</span>}
    </>
  );
}

const anchor = (letter: string) => `letra-${letter}`;

/**
 * The body of the directory: one block for each letter, headed by its guide words, and the
 * thumb index at the edge of the page.
 */
export function LetterIndex<T>({ groups, nameOf, captions, renderItem }: LetterIndexProps<T>) {
  const [current, setCurrent] = useState<string | undefined>(groups[0]?.letter);

  useEffect(() => {
    const sections = groups.map((group) => ({
      letter: group.letter,
      element: document.getElementById(anchor(group.letter)),
    }));
    let frame = 0;
    const update = () => {
      frame = 0;
      let letter = sections[0]?.letter;
      for (const section of sections) {
        if (!section.element || section.element.getBoundingClientRect().top > 80) break;
        letter = section.letter;
      }
      setCurrent(letter);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [groups]);

  return (
    <div className="flex gap-3 md:gap-8">
      <div className="min-w-0 flex-1">
        {groups.map(({ letter, items }) => {
          const first = nameOf(items[0]);
          const last = nameOf(items[items.length - 1]);

          return (
            <section
              key={letter}
              id={anchor(letter)}
              aria-label={`Letra ${letter}`}
              className="mb-8 scroll-mt-[var(--header-height)]"
            >
              <div className="sticky top-[var(--header-height)] z-10 grid items-end gap-x-10 border-neutral-12 border-b-2 bg-neutral-1 pt-3 pb-1 lg:grid-cols-2">
                <div className="flex min-w-0 items-end justify-between gap-3">
                  <h2 className="flex min-w-0 items-baseline gap-3">
                    <span className="type-wide text-4xl leading-none">{letter}</span>
                    <span className="type-narrow truncate font-semibold text-sm">
                      <GuideWord name={first} />
                      {first !== last && (
                        <>
                          {' – '}
                          <GuideWord name={last} />
                        </>
                      )}
                    </span>
                  </h2>
                  {captions}
                </div>
                <div aria-hidden="true" className="hidden justify-end lg:flex">
                  {items.length > 1 && captions}
                </div>
              </div>
              <ul className="gap-x-10 pt-1 lg:columns-2">{items.map(renderItem)}</ul>
            </section>
          );
        })}
      </div>

      <nav
        aria-label="Índice por letra"
        className="sticky top-[var(--header-height)] -mr-4 max-h-[calc(100dvh-var(--header-height))] self-start overflow-y-auto bg-ink dark:bg-neutral-4 md:-mr-8 xl:mr-0"
      >
        <ul>
          {groups.map(({ letter }) => (
            <li key={letter}>
              <a
                href={`#${anchor(letter)}`}
                aria-current={current === letter ? 'true' : undefined}
                className={`grid h-[clamp(1.5rem,3.6dvh,2.125rem)] w-7 place-items-center font-bold text-sm -outline-offset-3 focus-visible:outline-yellow md:w-10 ${
                  current === letter
                    ? 'bg-yellow text-ink'
                    : 'text-yellow hover:bg-[#35332b] dark:hover:bg-neutral-6'
                }`}
              >
                {letter}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
