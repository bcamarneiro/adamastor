import { useIsFetching } from '@tanstack/react-query';
import {
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';

import { focusMain } from '@/components/a11y/RouteFocus';

/** The page as the server wrote it, taken out of the root before React clears it. */
export interface ServerPageSnapshot {
  pathname: string;
  nodes: ChildNode[];
  /** What the reader had already reached with the keyboard. Moving the nodes drops it. */
  focused: HTMLElement | null;
}

/** Null when the root is empty, as in development or when the server had no page to write. */
export function takeServerPage(root: HTMLElement, pathname: string): ServerPageSnapshot | null {
  const nodes = [...root.childNodes];
  const active = document.activeElement;
  const focused = active instanceof HTMLElement && root.contains(active) ? active : null;
  // The home page is not split into its own file: it is ready at once and needs no stand-in.
  return nodes.length > 0 && pathname !== '/' ? { pathname, nodes, focused } : null;
}

/** Gives the focus to the same link in the app, or to the content when there is none. */
function carryFocus(from: Element, app: HTMLElement) {
  const href = from.getAttribute('href');
  const twin =
    href &&
    [...app.querySelectorAll<HTMLElement>('a[href]')].find(
      (link) => link.getAttribute('href') === href && link.textContent === from.textContent
    );
  if (twin) twin.focus({ preventScroll: true });
  if (!twin || document.activeElement !== twin) focusMain();
}

/** A page whose data is this late is shown with its own loading rows. */
export const MAX_HOLD_MS = 3000;
/** One request often leads to another, so the page is only ready after a short silence. */
const SETTLE_MS = 60;

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

/** Whether the server's page is still the one to show. */
function useHold(pathname: string, codeReady: boolean): boolean {
  const { pathname: current } = useLocation();
  const fetching = useIsFetching();
  const [released, setReleased] = useState(false);
  const holding = !released && pathname === current;

  useEffect(() => {
    if (!holding) {
      setReleased(true);
      return;
    }
    const limit = setTimeout(() => setReleased(true), MAX_HOLD_MS);
    return () => clearTimeout(limit);
  }, [holding]);

  useEffect(() => {
    if (!holding || !codeReady || fetching > 0) return;
    const settled = setTimeout(() => setReleased(true), SETTLE_MS);
    return () => clearTimeout(settled);
  }, [holding, codeReady, fetching]);

  return holding;
}

function HeldPage({
  snapshot,
  fallback,
  children,
}: {
  snapshot: ServerPageSnapshot;
  fallback: ReactNode;
  children: ReactNode;
}) {
  const [codeReady, setCodeReady] = useState(false);
  const holding = useHold(snapshot.pathname, codeReady);
  const app = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) {
        // React lets go of the ref just before it removes the element, focus still in place.
        const active = document.activeElement;
        const inside = active instanceof HTMLElement && page.current?.contains(active);
        lastFocused.current = inside ? active : null;
        return;
      }
      page.current = element;
      element.replaceChildren(...snapshot.nodes);
      (lastFocused.current ?? snapshot.focused)?.focus({ preventScroll: true });
    },
    [snapshot]
  );
  const onReady = useCallback(() => setCodeReady(true), []);

  useLayoutEffect(() => {
    if (holding || !lastFocused.current || !app.current) return;
    carryFocus(lastFocused.current, app.current);
    lastFocused.current = null;
  }, [holding]);

  return (
    <>
      {holding && <div ref={attach} data-testid="server-page" />}
      <div ref={app} hidden={holding}>
        <Suspense fallback={fallback}>
          {children}
          <Ready onReady={onReady} />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Keeps the server's page on screen while the first route's code and data arrive, and then
 * changes to the app once. Without this the reader sees the list, then loading rows, then
 * the same list again. The app waits hidden, so it is out of the tab order and unread by
 * assistive technology until it takes over.
 */
export function ServerPage({
  snapshot,
  fallback,
  children,
}: {
  snapshot: ServerPageSnapshot | null;
  fallback: ReactNode;
  children: ReactNode;
}) {
  if (!snapshot) return <Suspense fallback={fallback}>{children}</Suspense>;
  return (
    <HeldPage snapshot={snapshot} fallback={fallback}>
      {children}
    </HeldPage>
  );
}
