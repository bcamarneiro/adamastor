import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import {
  answeredProposals,
  answerProposal,
  type ComoVotavasState,
  clearAnswers,
  createInitialState,
  eraseSavedAnswers,
  goToNextProposal,
  hasAnySavedChoice,
  isProposalRevealed,
  isReaderVote,
  loadSavedAnswers,
  PROPOSAL_LIMIT,
  READER_VOTE_LABEL,
  type ReaderChoice,
  type ReaderVote,
  remainingCount,
  resumeVoting,
  saveAnswers,
  skippedCount,
  stopAndSummarize,
  useComoVotavasProposals,
  voteKey,
} from '@/services/comoVotavas';
import { officialUrl, type PartyVote } from '@/services/votes/votes';

const VOTE_OPTIONS: { value: ReaderVote; label: string }[] = [
  { value: 'favor', label: READER_VOTE_LABEL.favor },
  { value: 'contra', label: READER_VOTE_LABEL.contra },
  { value: 'abstenção', label: READER_VOTE_LABEL.abstenção },
];

function ProposalMeta({ vote }: { vote: PartyVote }) {
  return (
    <p className="mt-2 text-neutral-10 text-sm">
      {new Date(vote.voted_at).toLocaleDateString('pt-PT')}
      {vote.initiatives?.type ? `, ${vote.initiatives.type}` : ''}
      {vote.initiatives?.number ? ` ${vote.initiatives.number}` : ''}
    </p>
  );
}

export function ComoVotavasPage() {
  const { data: proposals, isLoading, error, refetch } = useComoVotavasProposals(PROPOSAL_LIMIT);

  const [state, setState] = useState<ComoVotavasState>(() => ({
    answers: loadSavedAnswers(),
    currentIndex: 0,
    revealedKey: null,
    finished: false,
  }));
  const [erasedNotice, setErasedNotice] = useState(false);

  const initialized = useRef(false);
  const pendingFocus = useRef<'reveal' | 'proposal' | 'summary' | null>(null);
  const proposalHeadingRef = useRef<HTMLHeadingElement>(null);
  const revealHeadingRef = useRef<HTMLHeadingElement>(null);
  const summaryHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!proposals || initialized.current) return;
    initialized.current = true;
    setState(createInitialState(proposals, loadSavedAnswers()));
  }, [proposals]);

  const list = proposals ?? [];
  const currentProposal = list[state.currentIndex];
  const revealed = isProposalRevealed(state, currentProposal);
  const currentChoice = currentProposal ? state.answers[voteKey(currentProposal)] : undefined;
  const currentAnswer = isReaderVote(currentChoice) ? currentChoice : null;

  const answered = answeredProposals(list, state.answers);
  const skipped = skippedCount(list, state.answers);
  const remaining = remainingCount(list, state.answers);
  const hasSaved = hasAnySavedChoice(list, state.answers);

  // Move focus sensibly after user-driven transitions without interfering with initial route focus.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    if (target === 'reveal' && revealed && revealHeadingRef.current) {
      revealHeadingRef.current.focus();
      pendingFocus.current = null;
    } else if (target === 'summary' && state.finished && summaryHeadingRef.current) {
      summaryHeadingRef.current.focus();
      pendingFocus.current = null;
    } else if (
      target === 'proposal' &&
      !state.finished &&
      !revealed &&
      proposalHeadingRef.current
    ) {
      proposalHeadingRef.current.focus();
      pendingFocus.current = null;
    }
  }, [state, revealed]);

  const handleChoice = (choice: ReaderChoice) => {
    if (!proposals) return;
    setErasedNotice(false);
    const next = answerProposal(state, proposals, choice);
    saveAnswers(next.answers);
    pendingFocus.current =
      choice === 'saltar' ? (next.finished ? 'summary' : 'proposal') : 'reveal';
    setState(next);
  };

  const handleNext = () => {
    if (!proposals) return;
    const next = goToNextProposal(state, proposals);
    pendingFocus.current = next.finished ? 'summary' : 'proposal';
    setState(next);
  };

  const handleStop = () => {
    pendingFocus.current = 'summary';
    setState((prev) => stopAndSummarize(prev));
  };

  const handleResume = () => {
    if (!proposals) return;
    const next = resumeVoting(state, proposals);
    pendingFocus.current = next.finished ? 'summary' : 'proposal';
    setState(next);
  };

  const handleErase = () => {
    eraseSavedAnswers();
    const next = clearAnswers();
    setErasedNotice(true);
    pendingFocus.current = 'proposal';
    setState(next);
  };

  const proposalTitle = currentProposal?.initiatives?.title ?? 'Sem título';

  return (
    <>
      <SEO
        title="E tu, como votavas?"
        description="Escolhe primeiro a tua posição em propostas reais do Parlamento e vê só depois o resultado e como votou cada grupo parlamentar."
        url="/como-votavas"
      />
      <Page
        cover={
          <PageHeader
            breadcrumbs={[
              { label: 'Votações', href: '/votacoes' },
              { label: 'E tu, como votavas?' },
            ]}
            title="E tu, como votavas?"
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description="Lê cada proposta e escolhe primeiro a tua posição. Só depois mostramos o resultado e como votou cada grupo parlamentar."
          />
        }
      >
        <section
          aria-label="Regras e limites desta página"
          className="mb-8 border-2 border-neutral-12 bg-neutral-2 p-4 md:p-5"
        >
          <p className="max-w-[75ch] text-sm leading-relaxed">
            <strong>Isto não é uma ferramenta de aconselhamento de voto</strong> nem sugere em quem
            votar. O título de uma proposta não conta o texto todo, e os grupos parlamentares votam
            por muitos motivos — incluindo alterações de detalhe, estratégia ou acordos de sessão. O
            Parlamento regista o voto por grupo parlamentar; o voto individual de cada deputado só é
            público em votações nominais.
          </p>
          <p className="mt-2 max-w-[75ch] text-neutral-10 text-sm leading-relaxed">
            <strong>Como são escolhidas as propostas:</strong> até {PROPOSAL_LIMIT} das votações
            mais recentes da {CURRENT_LEGISLATURE_LABEL}, da mais recente para a mais antiga,
            deixando de fora as votações unânimes e as que não têm registo da posição de cada grupo
            parlamentar. Os títulos são os oficiais do Parlamento, sem alterações.{' '}
            <OfficialSource />
          </p>
        </section>

        {erasedNotice && (
          <p
            role="status"
            className="mb-6 border-2 border-neutral-12 bg-neutral-2 px-4 py-3 font-semibold text-sm"
          >
            As tuas respostas foram apagadas deste navegador.
          </p>
        )}

        {isLoading && <LoadingState count={4} />}

        {error && (
          <ErrorState title="Não foi possível carregar as propostas." onRetry={() => refetch()} />
        )}

        {!isLoading && !error && list.length === 0 && (
          <EmptyState
            title="Não há propostas disponíveis neste momento."
            description="Podes consultar todas as votações registadas na página de votações."
            action={
              <Link to="/votacoes" className="btn">
                Ver votações
              </Link>
            }
          />
        )}

        {!isLoading && !error && list.length > 0 && !state.finished && currentProposal && (
          <div className="max-w-3xl">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p className="type-narrow font-semibold">
                Proposta {state.currentIndex + 1} de {list.length}
              </p>
              {answered.length > 0 && (
                <p className="type-narrow text-neutral-10 text-sm">
                  {answered.length === 1 ? '1 respondida' : `${answered.length} respondidas`}
                </p>
              )}
            </div>

            <article className="border-2 border-neutral-12 p-5 md:p-8">
              <h2
                ref={proposalHeadingRef}
                tabIndex={-1}
                className="max-w-[62ch] text-xl leading-snug md:text-2xl"
              >
                {proposalTitle}
              </h2>

              <ProposalMeta vote={currentProposal} />

              {currentProposal.initiatives?.external_id && (
                <a
                  href={officialUrl(currentProposal.initiatives.external_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link mt-2 inline-flex min-h-11 items-center text-sm"
                >
                  Ver texto oficial no parlamento.pt
                  <span className="sr-only">: {proposalTitle}</span>
                </a>
              )}

              {!revealed && (
                <fieldset className="mt-6 border-neutral-5 border-t pt-5">
                  <legend className="mb-3 font-semibold text-sm">Qual seria a tua posição?</legend>
                  <div className="flex flex-wrap gap-3">
                    {VOTE_OPTIONS.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => handleChoice(value)}
                        className="btn"
                      >
                        {label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleChoice('saltar')}
                      className="btn-outline"
                    >
                      Saltar
                    </button>
                  </div>
                </fieldset>
              )}

              {revealed && currentAnswer && (
                <section
                  aria-labelledby="resultado-revelado"
                  className="mt-6 border-neutral-12 border-t-2 pt-5"
                >
                  <h3
                    id="resultado-revelado"
                    ref={revealHeadingRef}
                    tabIndex={-1}
                    className="text-lg md:text-xl"
                  >
                    Como votou o Parlamento
                  </h3>
                  <p className="mt-2 text-sm">
                    A tua resposta:{' '}
                    <strong className="type-narrow inline-block border-2 border-neutral-12 px-2 py-0.5">
                      {READER_VOTE_LABEL[currentAnswer]}
                    </strong>
                  </p>

                  <div className="mt-4">
                    <VoteOutcome vote={currentProposal} />
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={handleNext} className="btn">
                      {remaining > 0 ? 'Próxima proposta' : 'Ver o resumo das respostas'}
                    </button>
                    {remaining > 0 && (
                      <button type="button" onClick={handleStop} className="btn-outline">
                        Parar e ver resumo
                      </button>
                    )}
                  </div>
                </section>
              )}
            </article>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
              <p className="text-neutral-10">
                As tuas respostas ficam guardadas apenas neste navegador e não são enviadas a
                ninguém.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                {!revealed && answered.length > 0 && (
                  <button type="button" onClick={handleStop} className="link min-h-11">
                    Parar e ver resumo
                  </button>
                )}
                {hasSaved && (
                  <button type="button" onClick={handleErase} className="link min-h-11">
                    Apagar as minhas respostas
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {!isLoading && !error && list.length > 0 && state.finished && (
          <section aria-labelledby="resumo-respostas">
            <h2
              id="resumo-respostas"
              ref={summaryHeadingRef}
              tabIndex={-1}
              className="text-2xl md:text-3xl"
            >
              As tuas respostas
            </h2>

            <p className="mt-2 max-w-[70ch] text-neutral-10">
              {answered.length === 0
                ? 'Não respondeste a nenhuma proposta.'
                : `Respondeste a ${answered.length} de ${list.length} propostas (${CURRENT_LEGISLATURE_LABEL}, da mais recente para a mais antiga)${skipped > 0 ? `, e saltaste ${skipped}` : ''}.`}
            </p>

            <p className="mt-1 max-w-[70ch] text-neutral-10 text-sm">
              As tuas respostas ficam guardadas apenas neste navegador e não são enviadas a ninguém.
            </p>

            <div className="mt-5 mb-8 flex flex-wrap items-center gap-3">
              {remaining > 0 && (
                <button type="button" onClick={handleResume} className="btn">
                  Continuar a responder
                </button>
              )}
              <button type="button" onClick={handleErase} className="btn-outline">
                Apagar as minhas respostas
              </button>
              <Link to="/votacoes" className="link inline-flex min-h-11 items-center px-1">
                Ver todas as votações
              </Link>
            </div>

            {answered.length === 0 ? (
              <EmptyState
                title="Sem respostas para mostrar."
                description="Podes apagar as escolhas guardadas para voltar ao início ou explorar todas as votações."
              />
            ) : (
              <div>
                {answered.map(({ vote, answer }) => {
                  const title = vote.initiatives?.title ?? 'Sem título';
                  return (
                    <article
                      key={voteKey(vote)}
                      className="grid gap-x-8 gap-y-4 border-neutral-12 border-t-2 py-5 md:grid-cols-[1fr_20rem]"
                    >
                      <div className="min-w-0">
                        <h3 className="max-w-[60ch] text-lg leading-snug">{title}</h3>
                        <ProposalMeta vote={vote} />
                        <p className="mt-3 text-sm">
                          A tua resposta:{' '}
                          <strong className="type-narrow inline-block border-2 border-neutral-12 px-2 py-0.5">
                            {READER_VOTE_LABEL[answer]}
                          </strong>
                        </p>
                        {vote.initiatives?.external_id && (
                          <a
                            href={officialUrl(vote.initiatives.external_id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link mt-2 inline-flex min-h-11 items-center text-sm"
                          >
                            Ver texto oficial no parlamento.pt
                            <span className="sr-only">: {title}</span>
                          </a>
                        )}
                      </div>
                      <VoteOutcome vote={vote} />
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </Page>
    </>
  );
}

export default ComoVotavasPage;
