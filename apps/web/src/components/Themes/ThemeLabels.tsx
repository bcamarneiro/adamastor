import { Link } from 'react-router-dom';
import {
  findThemeInfo,
  THEMES_METHODOLOGY_PATH,
  type ThemedItemType,
  themePath,
  useItemThemes,
} from '@/services/themes';

const NOTE: Record<ThemedItemType, string> = {
  initiative: 'O tema vem da comissão que aprecia a iniciativa e das palavras do título.',
  diploma: 'O tema vem das iniciativas que deram origem ao diploma e das palavras do título.',
  petition: 'O tema vem das comissões a que a petição foi enviada e das palavras do assunto.',
};

interface ThemeLabelsProps {
  /** An initiative, or the initiative a vote was held on. */
  initiativeExternalId?: string | null;
  /** A diploma or a petition, which have themes of their own. */
  item?: { type: ThemedItemType; externalId: string };
}

/**
 * The themes of a record, each linking to its theme page.
 * Renders nothing until the item has been classified: no label is better than a wrong one.
 */
export function ThemeLabels({ initiativeExternalId, item }: ThemeLabelsProps) {
  const type = item?.type ?? 'initiative';
  const { data: themes } = useItemThemes(type, item?.externalId ?? initiativeExternalId);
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
        {NOTE[type]}{' '}
        <Link to={THEMES_METHODOLOGY_PATH} className="link">
          Como classificamos
        </Link>
        .
      </p>
    </div>
  );
}

export default ThemeLabels;
