import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const TYPING_PAUSE_MS = 300;

/**
 * Filters kept in the address, so a filtered list can be shared, reloaded and gone back to.
 * They replace the history entry: the back button leaves the page, not the last filter.
 */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();

  const get = (key: string) => params.get(key) ?? '';

  /** Empty values leave the address. */
  const set = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (value?.trim()) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  return { get, set };
}

/** A text field whose value reaches the address once the reader stops typing. */
export function useUrlText(key: string) {
  const { get, set } = useUrlFilters();
  const value = get(key);
  const [input, setInput] = useState(value);
  const committed = useRef(value);

  // The address changed from somewhere else, such as a search result on this same page.
  useEffect(() => {
    if (value === committed.current) return;
    committed.current = value;
    setInput(value);
  }, [value]);

  useEffect(() => {
    if (input === committed.current) return;
    const timer = setTimeout(() => {
      committed.current = input.trim() ? input : '';
      set({ [key]: input });
    }, TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [input, key, set]);

  return { input, setInput, value: value.trim() };
}
