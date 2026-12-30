import { Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { MAX_EXPORT_ROWS } from '@/lib/csv';
import { formatMoment } from '@/lib/formatMoment';
import { cn } from '@/lib/utils';
import { exportFilteredVotesCsv, formatCount } from '@/services/dataStatus';
import {
  officialUrl,
  useRecentVotes,
  useVoteParties,
  type VoteResult,
  votePath,
} from '@/services/votes';
import { FollowTopic } from './FollowTopic';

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

/** `param` is the word in the address. */
const RESULTS: { value: VoteResult | null; param: string; label: string }[] = [
  { value: null, param: '', label: 'Qualquer resultado' },
  { value: 'approved', param: 'aprovado', label: 'Aprovado' },
  { value: 'rejected', param: 'rejeitado', label: 'Rejeitado' },
];

export function VotesPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');
  const party = get('partido') || null;
  const result = RESULTS.find(({ param }) => param === get('resultado'))?.value ?? null;
  // Rewritten in full: the browser reads dates that the database would refuse.
  const sinceMs = Date.parse(get('desde'));
  const since = Number.isFinite(sinceMs) ? new Date(sinceMs).toISOString() : null;
  const hasFilters = Boolean(party || result || search || since);

  const { data: parties } = useVoteParties();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useRecentVotes({ party, result, search, since });
  const votes = data?.pages.flat() ?? [];

  // «Ver mais» takes the reader to the first of the new votes: the button moves down the
  // page, or disappears, and would take the focus with it.
  const firstNew = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstNew.current === null || votes.length <= firstNew.current) return;
    list.current?.querySelectorAll('h2')[firstNew.current]?.focus();
    firstNew.current = null;
  }, [votes.length]);

  const clearFilters = () => {
    setInput('');
    set({ q: null, partido: null, resultado: null, desde: null });
  };

  type ExportState =
    | { status: 'idle' }
    | { status: 'downloading'; loaded: number }
    | { status: 'done'; count: number; truncated: boolean }
    | { status: 'cancelled' }
    | { status: 'error' };

  const [exportState, setExportState] = useState<ExportState>({ status: 'idle' });
  const exportControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      exportControllerRef.current?.abort();
    };
  }, []);

  const handleDownloadCsv = async () => {
    exportControllerRef.current?.abort();
    const controller = new AbortController();
    exportControllerRef.current = controller;
    setExportState({ status: 'downloading', loaded: 0 });

    try {
      const { count: exported, truncated } = await exportFilteredVotesCsv(
        { party, result, search, since },
        {
          signal: controller.signal,
          onProgress: (loaded) => setExportState({ status: 'downloading', loaded }),
        }
      );
      setExportState({ status: 'done', count: exported, truncated });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportState({ status: 'cancelled' });
      } else {
        setExportState({ status: 'error' });
      }
    } finally {
      if (exportControllerRef.current === controller) {
        exportControllerRef.current = null;
      }
    }
  };

  const handleCancelCsv = () => {
    exportControllerRef.current?.abort();
  };

  const count = votes.length === 1 ? '1 votação' : `${votes.length} votações`;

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
            actions={
              <Link to="/como-votavas" className="btn">
                E tu, como votavas?
              </Link>
            }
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
              aria-describedby="vote-search-hint"
              className="field"
            />
            <p id="vote-search-hint" className="mt-1 text-neutral-10 text-sm">
              Procura no título da proposta, com ou sem acentos.
            </p>
          </div>
          <fieldset>
            <legend className="mb-1 font-semibold text-sm">Filtrar por partido</legend>
            <div className="flex flex-wrap gap-2">
              <Choice active={party === null} onClick={() => set({ partido: null })}>
                Todos
              </Choice>
              {parties?.map((p) => (
                <Choice
                  key={p}
                  active={party === p}
                  onClick={() => set({ partido: party === p ? null : p })}
                >
                  {p}
                </Choice>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1 font-semibold text-sm">Filtrar por resultado</legend>
            <div className="flex flex-wrap gap-2">
              {RESULTS.map(({ value, param, label }) => (
                <Choice
                  key={label}
                  active={result === value}
                  onClick={() => set({ resultado: param })}
                >
                  {label}
                </Choice>
              ))}
            </div>
          </fieldset>
          {since && (
            <p className="flex flex-wrap items-center gap-x-4">
              <span>Só as que chegaram ao site depois de {formatMoment(since)}.</span>
              <button type="button" onClick={() => set({ desde: null })} className="link min-h-11">
                Mostrar todas
              </button>
            </p>
          )}
        </div>

        <div className="mb-3 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
          <p role="status" className="font-semibold">
            {isLoading && 'A carregar votações…'}
            {!isLoading &&
              !error &&
              (votes.length === 0
                ? 'Nenhuma votação encontrada'
                : `${hasNextPage ? 'A mostrar ' : ''}${count}, da mais recente para a mais antiga`)}
          </p>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="link min-h-11">
              Limpar filtros
            </button>
          )}
          <FollowTopic topic={search} />
          {!isLoading && !error && votes.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {exportState.status === 'downloading' ? (
                <button
                  type="button"
                  onClick={handleCancelCsv}
                  className="link inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold"
                >
                  <X className="size-4" aria-hidden="true" />
                  Cancelar ({formatCount(exportState.loaded)})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="link inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Descarregar CSV
                </button>
              )}
              <span role="status" aria-live="polite" className="text-neutral-10 text-sm">
                {exportState.status === 'done' &&
                  (exportState.truncated
                    ? `CSV pronto (${formatCount(exportState.count)} registos — limite de segurança de ${formatCount(MAX_EXPORT_ROWS)} registos atingido).`
                    : `CSV pronto (${formatCount(exportState.count)} ${exportState.count === 1 ? 'registo' : 'registos'}).`)}
                {exportState.status === 'cancelled' && 'Descarregamento cancelado.'}
                {exportState.status === 'error' && 'Não foi possível gerar o CSV.'}
              </span>
            </div>
          )}
        </div>

        {isLoading && <LoadingState count={10} />}
        {error && (
          <ErrorState title="Não foi possível carregar as votações." onRetry={() => refetch()} />
        )}
        {!isLoading && !error && votes.length === 0 && (
          <EmptyState
            title="Não há votações com estes filtros."
            description="Experimenta outro partido, outro resultado ou menos palavras."
          />
        )}

        <div ref={list}>
          {votes.map((v) => (
            <article
              key={v.external_id || `${v.initiative_id}-${v.voted_at}-${v.session_number}`}
              className="grid gap-x-8 gap-y-3 border-neutral-12 border-t-2 py-5 md:grid-cols-[1fr_20rem]"
            >
              <div>
                <h2 tabIndex={-1} className="max-w-[60ch] text-lg leading-snug">
                  <Link to={votePath(v.external_id)} className="link">
                    {v.initiatives?.title ?? 'Sem título'}
                  </Link>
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
                    <span className="sr-only">: {v.initiatives.title}</span>
                  </a>
                )}
              </div>
              <VoteOutcome vote={v} />
            </article>
          ))}
        </div>

        {hasNextPage && (
          <button
            type="button"
            onClick={() => {
              if (isFetchingNextPage) return;
              firstNew.current = votes.length;
              fetchNextPage();
            }}
            aria-disabled={isFetchingNextPage}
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
