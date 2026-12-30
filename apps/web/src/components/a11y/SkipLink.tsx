import { MAIN_ID } from './RouteFocus';

/** The first thing Tab reaches: past the navigation, straight to the page. */
export function SkipLink() {
  return (
    <a
      data-under-menu
      href={`#${MAIN_ID}`}
      onClick={(event) => {
        // Moving the focus by hand keeps the address clean, so it can still be shared.
        event.preventDefault();
        const main = document.getElementById(MAIN_ID);
        main?.focus({ preventScroll: true });
        main?.scrollIntoView({ block: 'start' });
      }}
      className="btn sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60"
    >
      Saltar para o conteúdo
    </a>
  );
}
