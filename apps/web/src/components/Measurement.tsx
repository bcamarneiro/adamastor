import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { measure, measurePage, siteOf } from '@/lib/measure';

/** Counts the pages opened and the links that lead to other sites. See `lib/measure`. */
export function Measurement() {
  const { pathname } = useLocation();

  // A change of filter only touches the query, so it is not a new page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page changes
  useEffect(() => measurePage(), [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const site = siteOf(event.target);
      if (site) measure('saiu para', { site });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return null;
}
