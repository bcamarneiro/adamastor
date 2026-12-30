import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL, OTHER_THEME, THEMES } from 'shared';
import { ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section, SeeAlso } from '@/components/layout';
import { SEO } from '@/components/SEO';
import {
  countsOf,
  findThemeInfo,
  THEMES_METHODOLOGY_PATH,
  type ThemeInfo,
  themePath,
  useThemeCounts,
} from '@/services/themes';
import { ThemeFigures, ThemeScopeNote } from './ThemeFigures';

const DESCRIPTION =
  'O que a Assembleia da República tem feito sobre habitação, impostos, saúde, educação, trabalho e outros assuntos: iniciativas, votações, diplomas, petições e perguntas ao Governo.';

export function ThemesPage() {
  const { data: summary, isLoading, error, refetch } = useThemeCounts();
  const other = findThemeInfo(OTHER_THEME) as ThemeInfo;
  const themes: ThemeInfo[] = [...THEMES, other];

  return (
    <>
      <SEO title="Temas" description={DESCRIPTION} url="/temas" />
      <Page
        cover={
          <PageHeader
            title="Temas"
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description={DESCRIPTION}
          />
        }
      >
        <Section
          title="Todos os temas"
          note={
            <>
              Por ordem alfabética, com «{other.name}» no fim.{' '}
              <ThemeScopeNote classifiedAt={summary?.classifiedAt} /> Um registo pode ter mais de um
              tema e conta em cada um, por isso a soma dos temas é maior do que o total.
            </>
          }
        >
          {isLoading && <LoadingState count={10} />}
          {error && (
            <ErrorState title="Não foi possível carregar os temas." onRetry={() => refetch()} />
          )}
          {!isLoading && !error && (
            <>
              {!summary && (
                <p role="status" data-testid="themes-no-data" className="mb-4 max-w-[65ch]">
                  <strong>Sem dados de temas de momento.</strong> Os temas da{' '}
                  {CURRENT_LEGISLATURE_LABEL} ainda não foram calculados. A lista de temas e a regra
                  de cada um já podem ser consultadas.
                </p>
              )}
              <ul>
                {themes.map((theme) => (
                  <li
                    key={theme.id}
                    data-testid="theme-row"
                    className="grid gap-x-10 gap-y-3 border-neutral-5 border-t py-5 first:border-t-0 first:pt-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
                  >
                    <div className="min-w-0">
                      <h3 className="text-xl leading-snug">
                        <Link
                          to={themePath(theme.id)}
                          className="link inline-block max-w-full py-1 [overflow-wrap:anywhere]"
                        >
                          {theme.name}
                        </Link>
                      </h3>
                      <p className="mt-1 max-w-[60ch] text-neutral-10 text-sm">
                        {theme.description}
                      </p>
                    </div>
                    <ThemeFigures counts={countsOf(summary, theme.id)} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>

        <Section title="Como classificamos" className="mt-12">
          <div className="max-w-[70ch] space-y-3">
            <p>
              O tema de cada registo vem de uma regra fixa e igual para todos. Primeiro conta o
              sinal oficial: a comissão parlamentar que aprecia a iniciativa ou a petição, ou o
              membro do Governo a quem a pergunta foi dirigida. Depois, uma lista curta de palavras
              procuradas no título.
            </p>
            <p>
              Ninguém escolhe os temas à mão e não é usado nenhum modelo de inteligência artificial.
              As páginas de temas não comparam partidos nem ordenam nada por atividade.
            </p>
            <p>
              <Link to={THEMES_METHODOLOGY_PATH} className="link font-semibold">
                Ver a tabela completa de comissões, ministérios e palavras
              </Link>
            </p>
          </div>
        </Section>

        <SeeAlso
          links={[
            { to: '/votacoes', label: 'Votações' },
            { to: '/initiatives', label: 'Iniciativas' },
            { to: '/diplomas', label: 'Diplomas' },
            { to: '/agenda', label: 'Agenda' },
          ]}
        />
      </Page>
    </>
  );
}

export default ThemesPage;
