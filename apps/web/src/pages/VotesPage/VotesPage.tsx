import { useEffect, useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { cn } from '@/lib/utils';
import {
  formatList,
  hasPartyRecord,
  officialUrl,
  resultLabel,
  useRecentVotes,
  useVoteParties,
  type VoteResult,
} from '@/services/votes';

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'type-narrow min-h-11 border-2 border-neutral-12 px-3 font-semibold',
        active ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}

const RESULTS: { value: VoteResult | null; label: string }[] = [
  { value: null, label: 'Qualquer resultado' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' },
];

export function VotesPage() {
  const [party, setParty] = useState<string | null>(null);
  const [result, setResult] = useState<VoteResult | null>(null);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(input), 350);
    return () => clearTimeout(t);
  }, [input]);

  const { data: parties } = useVoteParties();
  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useRecentVotes(
    { party, result, search }
  );
  const votes = data?.pages.flat() ?? [];

  return (
    <>
      <SEO
        title="Votações"
        description="Como votou cada partido nas propostas do Parlamento, com ligação à fonte oficial."
        url="/votacoes"
      />
      <Page
        cover={
          <PageHeader
            title="Votações"
            description="Como votou cada partido nas propostas do Parlamento. Os votos são registados por grupo parlamentar; o voto individual de cada deputado só é público em votações nominais."
          />
        }
      >
        <div className="mb-10 space-y-5">
          <div className="max-w-xl">
            <label htmlFor="vote-search" className="mb-1 block font-semibold text-sm">
              Pesquisar votações
            </label>
            <input
              id="vote-search"
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Pesquisar no título da proposta"
              className="field"
            />
          </div>
          <fieldset>
            <legend className="mb-1 font-semibold text-sm">Filtrar por partido</legend>
            <div className="flex flex-wrap gap-2">
              <Choice active={party === null} onClick={() => setParty(null)}>
                Todos
              </Choice>
              {parties?.map((p) => (
                <Choice
                  key={p}
                  active={party === p}
                  onClick={() => setParty(party === p ? null : p)}
                >
                  {p}
                </Choice>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1 font-semibold text-sm">Filtrar por resultado</legend>
            <div className="flex flex-wrap gap-2">
              {RESULTS.map(({ value, label }) => (
                <Choice key={label} active={result === value} onClick={() => setResult(value)}>
                  {label}
                </Choice>
              ))}
            </div>
          </fieldset>
        </div>

        {isLoading && <LoadingState count={10} />}
        {error && (
          <ErrorState
            title="Não foi possível carregar as votações."
            message="Tenta novamente mais tarde."
          />
        )}
        {!isLoading && !error && votes.length === 0 && (
          <EmptyState
            title="Nenhuma votação encontrada com estes filtros."
            description="Experimenta outro partido, outro resultado ou menos palavras."
          />
        )}

        {votes.map((v) => (
          <article
            key={`${v.initiative_id}-${v.voted_at}-${v.session_number}`}
            className="grid gap-x-8 gap-y-3 border-neutral-12 border-t-2 py-5 md:grid-cols-[1fr_20rem]"
          >
            <div>
              <h2 className="max-w-[60ch] text-lg leading-snug">
                {v.initiatives?.title ?? 'Sem título'}
              </h2>
              <p className="mt-1 text-sm">
                {new Date(v.voted_at).toLocaleDateString('pt-PT')}
                {v.initiatives?.type ? `, ${v.initiatives.type}` : ''}
                {v.initiatives?.number ? ` ${v.initiatives.number}` : ''}
              </p>
              {v.initiatives?.external_id && (
                <a
                  href={officialUrl(v.initiatives.external_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link mt-1 inline-flex min-h-10 items-center text-sm"
                >
                  Ver no parlamento.pt
                </a>
              )}
            </div>
            <div>
              <p className="mb-1 font-bold">{resultLabel(v)}</p>
              {hasPartyRecord(v) ? (
                <dl className="type-narrow grid grid-cols-[5.5rem_1fr] gap-y-1">
                  <dt>A favor</dt>
                  <dd className="font-semibold">{formatList(v.parties_favor)}</dd>
                  <dt>Contra</dt>
                  <dd className="font-semibold">{formatList(v.parties_against)}</dd>
                  <dt>Abstenção</dt>
                  <dd className="font-semibold">{formatList(v.parties_abstain)}</dd>
                </dl>
              ) : (
                <p className="text-sm">Os dados do Parlamento não dizem como votou cada partido.</p>
              )}
            </div>
          </article>
        ))}

        {hasNextPage && (
          <button
            type="button"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="btn-outline mt-4 w-full"
          >
            {isFetchingNextPage ? 'A carregar…' : 'Ver mais votações'}
          </button>
        )}
      </Page>
    </>
  );
}

export default VotesPage;
