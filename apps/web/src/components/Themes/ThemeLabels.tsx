import { Link } from 'react-router-dom';
import {
  findThemeInfo,
  THEMES_METHODOLOGY_PATH,
  themePath,
  useInitiativeThemes,
} from '@/services/themes';

/**
 * The themes of an initiative (and of the votes held on it), each linking to its theme page.
 * Renders nothing until the item has been classified: no label is better than a wrong one.
 */
export function ThemeLabels({ initiativeExternalId }: { initiativeExternalId?: string | null }) {
  const { data: themes } = useInitiativeThemes(initiativeExternalId);
  if (!themes || themes.length === 0) return null;

  return (
    <div data-testid="theme-labels">
      <ul aria-label="Temas" className="flex flex-wrap gap-2">
        {themes.map(({ theme }) => (
          <li key={theme}>
            <Link
              to={themePath(theme)}
              className="type-narrow inline-flex min-h-11 items-center border-2 border-neutral-12 px-3 font-semibold hover:bg-yellow hover:text-ink"
            >
              {findThemeInfo(theme)?.name}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 max-w-[65ch] text-neutral-10 text-sm">
        O tema vem da comissão que aprecia a iniciativa e das palavras do título.{' '}
        <Link to={THEMES_METHODOLOGY_PATH} className="link">
          Como classificamos
        </Link>
        .
      </p>
    </div>
  );
}

export default ThemeLabels;
