import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Page } from '@/components/layout';
import { getOrganizationSchema, SEO, SEO_CONFIGS } from '@/components/SEO';
import { cn } from '@/lib/utils';
import { useCircleChoice } from '@/services/circle/savedDistrict';
import { CircleDeputies } from './CircleDeputies';
import { CircleFinder } from './CircleFinder';
import { CircleList } from './CircleList';
import { HeroEye } from './HeroEye';
import { SinceLastVisit } from './SinceLastVisit';
import { ThisWeekInParliament } from './ThisWeekInParliament';
import { WeekVotes } from './WeekVotes';

const REPO = 'https://github.com/bcamarneiro/debaixo-dolho';

/**
 * A box of the directory. Boxes come in different sizes, as they did in print,
 * and only for what belongs to this site: never for a deputy or a party.
 */
function Box({
  to,
  title,
  children,
  className,
  titleClassName,
}: {
  to: string;
  title: string;
  children: ReactNode;
  className?: string;
  titleClassName?: string;
}) {
  const classes = cn(
    'group flex flex-col justify-between gap-6 p-5 md:p-6',
    'outline-offset-[-6px] focus-visible:outline-current',
    className
  );
  const content = (
    <>
      <h3
        className={cn(
          'underline decoration-2 decoration-transparent underline-offset-4 group-hover:decoration-current',
          titleClassName
        )}
      >
        {title}
      </h3>
      <p className="max-w-[44ch] leading-snug">{children}</p>
    </>
  );

  return to.startsWith('http') ? (
    <a href={to} target="_blank" rel="noopener noreferrer" className={classes}>
      {content}
    </a>
  ) : (
    <Link to={to} className={classes}>
      {content}
    </Link>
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
            <WeekVotes
              className={choice.kind === 'district' ? 'mt-16 md:mt-24' : 'border-t-0 pt-0'}
            />
            <ThisWeekInParliament />
          </div>
        )}
        <SinceLastVisit />
        <CircleList />
        {!hasAnswered && <ThisWeekInParliament />}

        <section aria-labelledby="ferramentas" className="mt-16 md:mt-24">
          <h2 id="ferramentas" className="mb-4 text-xl md:text-2xl">
            O que podes consultar
          </h2>
          <div className="grid border-2 border-ink bg-ink md:grid-cols-6 md:gap-0.5">
            <Box
              to="/lista"
              title="Deputados"
              className="bg-yellow text-ink md:col-span-4 md:row-span-2 md:min-h-80"
              titleClassName="type-wide text-6xl md:text-8xl"
            >
              Todos os deputados em funções, por ordem alfabética, com as presenças e as iniciativas
              de cada um.
            </Box>
            <Box
              to="/votacoes"
              title="Votações"
              className="bg-ink text-yellow md:col-span-2"
              titleClassName="text-3xl"
            >
              Como votou cada partido, votação a votação.
            </Box>
            <Box
              to="/partidos"
              title="Partidos"
              className="bg-neutral-1 md:col-span-2"
              titleClassName="text-3xl"
            >
              Os deputados de cada partido e a média de presenças em plenário.
            </Box>
            <Box
              to="/initiatives"
              title="Iniciativas"
              className="border-ink bg-neutral-1 max-md:border-t-2 md:col-span-2"
              titleClassName="type-narrow text-4xl"
            >
              Projetos de lei, propostas e resoluções, com o texto oficial.
            </Box>
            <Box
              to="/como-votavas"
              title="E tu, como votavas?"
              className="border-ink bg-neutral-1 max-md:border-t-2 md:col-span-4"
              titleClassName="text-3xl"
            >
              Vota primeiro em propostas reais e vê só depois como votou cada grupo parlamentar.
            </Box>
            <Box
              to="/metodologia"
              title="Metodologia"
              className="border-ink bg-neutral-1 max-md:border-t-2 md:col-span-2"
              titleClassName="text-xl"
            >
              De onde vem cada número, o que mede e o que não mostra. Não há notas nem rankings: há
              contagens, com a fonte ao lado.
            </Box>
            <Box
              to="/contribuir"
              title="Contribuir"
              className="border-ink bg-neutral-1 max-md:border-t-2 md:col-span-2"
              titleClassName="text-xl"
            >
              Viste um número errado ou queres ajudar? Começa aqui.
            </Box>
            <Box
              to={REPO}
              title="Código aberto no GitHub"
              className="border-ink bg-neutral-1 max-md:border-t-2 md:col-span-2"
              titleClassName="text-xl"
            >
              Tudo o que faz este site funcionar está à vista, com licença MIT.
            </Box>
          </div>
        </section>
      </Page>
    </>
  );
};

export default LandingPage;
