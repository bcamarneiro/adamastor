import { Link } from 'react-router-dom';
import { OTHER_THEME, OTHER_THEME_NAME, THEMES } from 'shared';
import { Page, Section } from '@/components/layout';
import {
  COMO_VOTAVAS_PATH,
  pageLabel,
  REPOSITORY_URL,
  SECTIONS,
  tabsOf,
} from '@/components/layout/siteMap';
import { getOrganizationSchema, SEO, SEO_CONFIGS } from '@/components/SEO';
import { cn } from '@/lib/utils';
import { useCircleChoice } from '@/services/circle/savedDistrict';
import { findThemeInfo, type ThemeInfo, themePath } from '@/services/themes';
import { CircleDeputies } from './CircleDeputies';
import { CircleFinder } from './CircleFinder';
import { CircleList } from './CircleList';
import { HeroEye } from './HeroEye';
import { SinceLastVisit } from './SinceLastVisit';
import { ThisWeekInParliament } from './ThisWeekInParliament';
import { WeekVotes } from './WeekVotes';

/**
 * What the Parliament voted and what it does next, as one block: side by side where there
 * is room. A reader who has not answered yet sees only what comes next.
 */
function VotedAndNext({ withVotes, className }: { withVotes: boolean; className?: string }) {
  return (
    <div
      data-testid="voted-and-next"
      className={cn(
        'grid gap-x-10 gap-y-16 empty:hidden lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] *:only:col-span-full',
        className
      )}
    >
      {withVotes && <WeekVotes />}
      <ThisWeekInParliament />
    </div>
  );
}

/** Every theme the site has, in the order of the themes page. */
function ThemeList() {
  const themes = [...THEMES, findThemeInfo(OTHER_THEME) as ThemeInfo];

  return (
    <Section
      className="mt-12 md:mt-16"
      title="Escolhe um tema"
      note={
        <>
          Por ordem alfabética, com «{OTHER_THEME_NAME}» no fim. O tema de cada registo vem de uma
          regra fixa, igual para todos os partidos.
        </>
      }
      aside={
        <Link to="/temas" className="link">
          Ver os números de cada tema
        </Link>
      }
    >
      <ul
        data-testid="landing-themes"
        className="type-narrow gap-x-10 max-sm:flex max-sm:flex-wrap max-sm:gap-x-5 sm:columns-2 lg:columns-4"
      >
        {themes.map((theme) => (
          <li key={theme.id} className="break-inside-avoid">
            <Link
              to={themePath(theme.id)}
              className="link flex min-h-9 items-center py-1 font-semibold sm:min-h-10"
            >
              {theme.name}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const CELL = 'flex flex-col gap-1.5 bg-neutral-1 px-4 py-3 md:px-5 md:py-4';
const CELL_LINK =
  'group flex flex-col gap-1 outline-offset-4 [&>span:first-child]:underline [&>span:first-child]:decoration-2 [&>span:first-child]:decoration-transparent [&>span:first-child]:underline-offset-4 hover:[&>span:first-child]:decoration-current';

/** The whole site in one box: each section of the menu with its pages. */
function Directory() {
  return (
    <section
      aria-labelledby="ferramentas"
      data-testid="landing-directory"
      className="mt-12 md:mt-14"
    >
      <h2 id="ferramentas" className="mb-4 text-xl md:text-2xl">
        O que podes consultar
      </h2>
      <ul className="grid gap-0.5 border-2 border-ink bg-ink sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => (
          <li key={section.id} className={CELL}>
            <Link to={section.path} className={CELL_LINK}>
              <span className="font-bold text-2xl tracking-tight">{section.label}</span>
              <span className="max-w-[44ch] text-sm leading-snug">{section.description}</span>
            </Link>
            {tabsOf(section).length > 0 && (
              <ul className="type-narrow flex flex-wrap gap-x-4">
                {tabsOf(section)
                  .filter((page) => page.label !== section.label)
                  .map((page) => (
                    <li key={page.path}>
                      <Link
                        to={page.path}
                        className="link inline-flex min-h-8 items-center font-semibold"
                      >
                        {page.label}
                      </Link>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
        <li className={cn(CELL, 'bg-yellow text-ink')}>
          <Link to={COMO_VOTAVAS_PATH} className={CELL_LINK}>
            <span className="font-bold text-2xl tracking-tight">
              {pageLabel(COMO_VOTAVAS_PATH)}
            </span>
            <span className="max-w-[44ch] text-sm leading-snug">
              Vota primeiro em propostas reais e vê só depois como votou cada grupo parlamentar.
            </span>
          </Link>
        </li>
      </ul>
      <p className="mt-3 text-sm">
        Não há notas nem rankings: há contagens, com a fonte ao lado. Vê a{' '}
        <Link to="/metodologia" className="link font-semibold">
          Metodologia
        </Link>
        , como{' '}
        <Link to="/contribuir" className="link font-semibold">
          Contribuir
        </Link>{' '}
        e o{' '}
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="link font-semibold"
        >
          Código aberto no GitHub
        </a>
        .
      </p>
    </section>
  );
}

const LandingPage = () => {
  const circle = useCircleChoice();
  const { choice } = circle;
  // Once the reader has answered, what concerns them comes before the directory.
  const hasAnswered = choice.kind !== 'unset';

  return (
    <>
      <SEO {...SEO_CONFIGS.landing} structuredData={getOrganizationSchema()} />
      <Page
        cover={
          <div className="relative overflow-hidden border-ink border-b-[10px] bg-yellow text-ink md:border-b-[14px]">
            <div className="page-width relative flex flex-col gap-8 pt-8 md:min-h-[34rem] md:justify-center md:pt-10 md:pb-12">
              <div className="relative z-10 flex flex-col gap-7 md:gap-9">
                <h1 className="type-wide text-[min(11.5vw,3.5rem)] leading-[0.98] md:text-[clamp(3.5rem,6.6vw,6rem)]">
                  O Parlamento <br />
                  debaixo d'olho
                </h1>
                <CircleFinder {...circle} />
              </div>
              <HeroEye className="relative -mb-px w-[78%] self-end md:absolute md:right-0 md:bottom-0 md:w-[44%] xl:-right-16 xl:w-[50%]" />
            </div>
          </div>
        }
      >
        {hasAnswered && (
          <div className="mb-16 md:mb-24">
            {choice.kind === 'district' && <CircleDeputies district={choice} />}
            <VotedAndNext
              withVotes
              className={cn(choice.kind === 'district' && 'mt-16 md:mt-24')}
            />
          </div>
        )}
        <SinceLastVisit />
        <CircleList />
        {!hasAnswered && <VotedAndNext withVotes={false} className="mt-16 md:mt-24" />}
        <ThemeList />
        <Directory />
      </Page>
    </>
  );
};

export default LandingPage;
