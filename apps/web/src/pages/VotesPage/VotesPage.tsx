import { useEffect, useState } from 'react';
import Footer from '@/components/Footer';
import MainNav from '@/components/MainNav';
import { SEO } from '@/components/SEO';
import {
  formatList,
  officialUrl,
  resultLabel,
  useRecentVotes,
  useVoteParties,
  type VoteResult,
} from '@/services/votes';

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm ${
    active
      ? 'border-neutral-12 bg-neutral-12 text-neutral-1'
      : 'border-neutral-6 bg-neutral-1 text-neutral-11 hover:border-neutral-8'
  }`;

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
    <div className="min-h-screen bg-neutral-2 flex flex-col">
      <SEO
        title="Votações"
        description="Como votou cada partido nas propostas do Parlamento, com ligação à fonte oficial."
        url="/votacoes"
      />
      <MainNav scrollY={0} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 pt-24 pb-8">
        <h1 className="text-3xl font-bold text-neutral-12">Votações</h1>
        <p className="mt-2 text-neutral-11">
          Como votou cada partido nas propostas do Parlamento. Os votos são registados por grupo
          parlamentar.
        </p>
        <p className="mt-1 text-xs text-neutral-11">
          O voto individual de cada deputado só é público em votações nominais.
        </p>

        <div className="mt-6 space-y-3">
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pesquisar no título da proposta"
            aria-label="Pesquisar votações"
            className="w-full rounded-lg border border-neutral-6 bg-neutral-1 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por partido">
            <button
              type="button"
              aria-pressed={party === null}
              className={chip(party === null)}
              onClick={() => setParty(null)}
            >
              Todos
            </button>
            {parties?.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={party === p}
                className={chip(party === p)}
                onClick={() => setParty(party === p ? null : p)}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por resultado">
            <button
              type="button"
              aria-pressed={result === null}
              className={chip(result === null)}
              onClick={() => setResult(null)}
            >
              Qualquer resultado
            </button>
            <button
              type="button"
              aria-pressed={result === 'approved'}
              className={chip(result === 'approved')}
              onClick={() => setResult('approved')}
            >
              Aprovado
            </button>
            <button
              type="button"
              aria-pressed={result === 'rejected'}
              className={chip(result === 'rejected')}
              onClick={() => setResult('rejected')}
            >
              Rejeitado
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {isLoading && <p className="text-neutral-11">A carregar votações…</p>}
          {error && <p className="text-danger-11">Não foi possível carregar as votações.</p>}
          {!isLoading && !error && votes.length === 0 && (
            <p className="text-neutral-11">Nenhuma votação encontrada com estes filtros.</p>
          )}

          {votes.map((v) => (
            <article
              key={`${v.initiative_id}-${v.voted_at}-${v.session_number}`}
              className="rounded-lg border border-neutral-6 bg-neutral-1 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-neutral-11">
                  {new Date(v.voted_at).toLocaleDateString('pt-PT')}
                  {v.initiatives?.type ? ` · ${v.initiatives.type}` : ''}
                  {v.initiatives?.number ? ` ${v.initiatives.number}` : ''}
                </p>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    v.result === 'approved'
                      ? 'bg-success-3 text-success-11'
                      : 'bg-danger-3 text-danger-11'
                  }`}
                >
                  {resultLabel(v)}
                </span>
              </div>
              <h2 className="mt-2 text-base font-semibold text-neutral-12">
                {v.initiatives?.title ?? 'Sem título'}
              </h2>
              <div className="mt-2 space-y-1 text-sm text-neutral-11">
                <p>
                  <span className="font-semibold text-success-11">A favor:</span>{' '}
                  {formatList(v.parties_favor)}
                </p>
                <p>
                  <span className="font-semibold text-danger-11">Contra:</span>{' '}
                  {formatList(v.parties_against)}
                </p>
                <p>
                  <span className="font-semibold text-warning-11">Abstenção:</span>{' '}
                  {formatList(v.parties_abstain)}
                </p>
              </div>
              {v.initiatives?.external_id && (
                <a
                  href={officialUrl(v.initiatives.external_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block text-sm text-accent-11 underline"
                >
                  Ver no parlamento.pt
                </a>
              )}
            </article>
          ))}

          {hasNextPage && (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="w-full rounded-lg border border-neutral-6 bg-neutral-1 py-2 text-sm text-neutral-12"
            >
              {isFetchingNextPage ? 'A carregar…' : 'Ver mais votações'}
            </button>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default VotesPage;
