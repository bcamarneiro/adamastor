import { Search } from 'lucide-react';
import { type KeyboardEvent, useDeferredValue, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { focusMain } from '@/components/a11y/RouteFocus';
import { cn } from '@/lib/utils';
import { useActiveDeputies } from '@/services/deputyList';
import { MIN_SEARCH_LENGTH, searchSite } from '@/services/search/siteSearch';

interface GlobalSearchProps {
  /** Something was chosen and the page is about to change. */
  onNavigate: () => void;
}

/** One field for deputies, parties and constituencies. It follows the ARIA combobox pattern. */
export function GlobalSearch({ onNavigate }: GlobalSearchProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data: deputies = [], isLoading, isError, refetch } = useActiveDeputies();
  const [term, setTerm] = useState('');
  const [active, setActive] = useState(0);
  const query = useDeferredValue(term);

  const { groups } = searchSite(deputies, query);
  const hits = groups.flatMap((group) => group.hits);
  const names = hits.length - 2;
  const isOpen = query.trim().length >= MIN_SEARCH_LENGTH;
  const current = Math.min(active, hits.length - 1);
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => input.current?.focus(), []);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const go = (to: string) => {
    navigate(to);
    onNavigate();
    focusMain();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && term) {
      // The first Esc clears the field; the next one reaches the header and closes the search.
      event.stopPropagation();
      setTerm('');
    }
    if (!isOpen || hits.length === 0) return;
    if (event.key === 'ArrowDown') setActive((current + 1) % hits.length);
    else if (event.key === 'ArrowUp') setActive((current - 1 + hits.length) % hits.length);
    else if (event.key === 'Enter') go(hits[current].to);
    else return;
    event.preventDefault();
  };

  const status = () => {
    if (!isOpen) return '';
    if (isLoading) return 'A carregar os deputados…';
    if (isError) return 'Não foi possível carregar os deputados.';
    if (names <= 0) return 'Nenhum deputado, partido ou círculo com esse nome.';
    return names === 1 ? '1 resultado' : `${names} resultados`;
  };

  let index = -1;

  return (
    <div className="max-w-2xl">
      <label htmlFor={`${id}-input`} className="mb-1 block font-semibold text-sm">
        Procurar deputado, partido ou círculo
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          ref={input}
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${id}-list` : undefined}
          aria-activedescendant={isOpen && hits.length > 0 ? optionId(current) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Um nome, uma sigla, um distrito"
          className="field pl-10"
          data-testid="global-search-input"
        />
      </div>

      {isOpen && (
        <div className="mt-2 max-h-[min(28rem,60dvh)] overflow-y-auto border-2 border-ink bg-neutral-1 text-neutral-12">
          {(isLoading || isError || names <= 0) && (
            <div className="flex flex-wrap items-center gap-3 p-3">
              <p>{status()}</p>
              {isError && (
                <button type="button" onClick={() => refetch()} className="btn-outline">
                  Tentar novamente
                </button>
              )}
            </div>
          )}
          <div ref={list} id={`${id}-list`} role="listbox" aria-label="Resultados da pesquisa">
            {groups.map((group, g) => (
              // biome-ignore lint/a11y/useSemanticElements: a listbox only takes ARIA groups
              <div key={group.title} role="group" aria-labelledby={`${id}-group-${g}`}>
                <div
                  id={`${id}-group-${g}`}
                  role="presentation"
                  className="px-3 pt-3 pb-1 font-semibold text-neutral-10 text-sm"
                >
                  {group.title}
                </div>
                {group.hits.map((hit) => {
                  index += 1;
                  const position = index;
                  return (
                    // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are handled by the input, which keeps the focus
                    <div
                      key={hit.to}
                      id={optionId(position)}
                      data-index={position}
                      data-testid="search-option"
                      role="option"
                      tabIndex={-1}
                      aria-selected={position === current}
                      onPointerMove={() => setActive(position)}
                      onClick={() => go(hit.to)}
                      className={cn(
                        'type-narrow flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-4 px-3 py-2',
                        position === current && 'bg-yellow text-ink'
                      )}
                    >
                      <span className="font-semibold">{hit.label}</span>
                      {hit.detail && <span className="text-sm">{hit.detail}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      <p role="status" className="sr-only">
        {status()}
      </p>
    </div>
  );
}
