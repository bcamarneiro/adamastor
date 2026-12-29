import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

export const MAIN_ID = 'conteudo';

const ANNOUNCE_DELAY_MS = 300;

/** The first page is the browser's to announce. From then on, it is ours. */
let hasNavigated = false;

export function focusMain() {
  document.getElementById(MAIN_ID)?.focus({ preventScroll: true });
}

/**
 * A page change in a single-page app is silent and leaves the focus on nothing. This moves
 * it to the content and says the title of the new page. The title often arrives late, with
 * the data, so it is read from the document and not from the route.
 */
export function RouteFocus() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    hasNavigated = true;
    focusMain();
  }, [pathname]);

  useEffect(() => {
    let last = document.title;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.title === last) return;
        last = document.title;
        if (hasNavigated) setAnnouncement(document.title);
      }, ANNOUNCE_DELAY_MS);
    });
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="route-announcer">
      {announcement}
    </div>
  );
}

/** Pages remount as their data arrives. When that drops the focus, it goes back to the content. */
export function useKeepMainFocused() {
  useEffect(() => {
    if (hasNavigated && document.activeElement === document.body) focusMain();
  }, []);
}
