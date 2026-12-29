import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** A new page opens at the top. Going back keeps the browser's own position. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page changes
  useEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}
