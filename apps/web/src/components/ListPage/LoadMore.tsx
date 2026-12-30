import { type RefObject, useEffect, useRef } from 'react';

/**
 * «Ver mais» takes the reader to the first of the new rows: the button moves down the page,
 * or disappears, and would take the focus with it. Returns what the button calls before it
 * asks for more.
 */
export function useFocusFirstNew(
  list: RefObject<HTMLElement | null>,
  loaded: number,
  /** The title of each row, in the order of the list. */
  selector = 'article h2, article h3'
) {
  const firstNew = useRef<number | null>(null);
  useEffect(() => {
    if (firstNew.current === null || loaded <= firstNew.current) return;
    list.current?.querySelectorAll<HTMLElement>(selector)[firstNew.current]?.focus();
    firstNew.current = null;
  }, [list, loaded, selector]);

  return () => {
    firstNew.current = loaded;
  };
}

interface LoadMoreProps {
  /** For example «Ver mais votações». */
  label: string;
  loading: boolean;
  onClick: () => void;
}

/** The button under a list that brings the next 30 rows. */
export function LoadMore({ label, loading, onClick }: LoadMoreProps) {
  return (
    <button
      type="button"
      onClick={() => {
        if (!loading) onClick();
      }}
      aria-disabled={loading}
      className="btn-outline mt-4 w-full"
    >
      {loading ? 'A carregar…' : label}
    </button>
  );
}
