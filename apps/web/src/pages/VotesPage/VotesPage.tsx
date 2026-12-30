import { Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { OfficialSource } from '@/components/DataSource/OfficialSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import {
  Choice,
  ChoiceGroup,
  CountLine,
  FeedLinks,
  FilterFields,
  ListFilters,
  ListRow,
  ListSource,
  LoadMore,
  readTheme,
  SearchField,
  THEME_PARAM,
  ThemeSelect,
  useFocusFirstNew,
} from '@/components/ListPage';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { MAX_EXPORT_ROWS } from '@/lib/csv';
import { formatMoment } from '@/lib/formatMoment';
import { STATIC_PAGES } from '@/lib/share/previews';
import { exportFilteredVotesCsv, formatCount } from '@/services/dataStatus';
import { THEMES_METHODOLOGY_PATH, useRowThemes, useThemeFilterReady } from '@/services/themes';
import {
  officialUrl,
  useRecentVotes,
  useVoteParties,
  type VoteResult,
  votePath,
} from '@/services/votes';
import { FollowTopic } from './FollowTopic';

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
  // The theme view does not know when a vote reached the site: no theme while `desde` is on.
  const themeReady = useThemeFilterReady('votes');
  const theme = since ? null : readTheme(get(THEME_PARAM));
  const hasFilters = Boolean(party || result || search || since || theme);

  const { data: parties } = useVoteParties();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useRecentVotes({ party, result, search, since, theme });
  const votes = data?.pages.flat() ?? [];

  const rowThemes = useRowThemes(
    'initiative',
    votes.map((vote) => vote.initiatives?.external_id)
  );

  const list = useRef<HTMLDivElement>(null);
  const rememberFirstNew = useFocusFirstNew(list, votes.length);

  const clearFilters = () => {
    setInput('');
    set({ q: null, partido: null, resultado: null, desde: null, [THEME_PARAM]: null });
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
        { party, result, search, since, theme },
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
      <SEO {...STATIC_PAGES['/votacoes']} url="/votacoes" />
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
        <ListFilters>
          <SearchField
            id="vote-search"
            label="Pesquisar votações"
            hint="Procura no título da proposta, com ou sem acentos."
            value={input}
            onChange={setInput}
          />
          {!since && (themeReady || theme) && (
            <FilterFields>
              <ThemeSelect
                id="vote-theme"
                value={theme}
                onChange={(next) => set({ [THEME_PARAM]: next })}
              />
            </FilterFields>
          )}
          <ChoiceGroup legend="Filtrar por partido">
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
          </ChoiceGroup>
          <ChoiceGroup legend="Filtrar por resultado">
            {RESULTS.map(({ value, param, label }) => (
              <Choice
                key={label}
                active={result === value}
                onClick={() => set({ resultado: param })}
              >
                {label}
              </Choice>
            ))}
          </ChoiceGroup>
          {since && (
            <p className="flex flex-wrap items-center gap-x-4">
              <span>Só as que chegaram ao site depois de {formatMoment(since)}.</span>
              <button type="button" onClick={() => set({ desde: null })} className="link min-h-11">
                Mostrar todas
              </button>
            </p>
          )}
        </ListFilters>

        <CountLine
          onClear={hasFilters ? clearFilters : null}
          actions={
            <>
              <FollowTopic topic={search} />
              {!isLoading && !error && votes.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {exportState.status === 'downloading' ? (
                    <button
                      type="button"
                      onClick={handleCancelCsv}
                      className="link inline-flex min-h-11 items-center gap-1.5 font-semibold text-sm"
                    >
                      <X className="size-4" aria-hidden="true" />
                      Cancelar ({formatCount(exportState.loaded)})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="link inline-flex min-h-11 items-center gap-1.5 font-semibold text-sm"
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
            </>
          }
        >
          {isLoading && 'A carregar votações…'}
          {!isLoading &&
            !error &&
            (votes.length === 0
              ? 'Nenhuma votação encontrada'
              : `${hasNextPage ? 'A mostrar ' : ''}${count}, da mais recente para a mais antiga`)}
        </CountLine>

        {isLoading && <LoadingState count={10} />}
        {error && (
          <ErrorState title="Não foi possível carregar as votações." onRetry={() => refetch()} />
        )}
        {!isLoading && !error && votes.length === 0 && (
          <EmptyState
            title="Não há votações com estes filtros."
            description="Experimenta outro partido, outro resultado, outro tema ou menos palavras."
          />
        )}

        <div ref={list}>
          {votes.map((v) => (
            <ListRow
              key={v.external_id || `${v.initiative_id}-${v.voted_at}-${v.session_number}`}
              title={v.initiatives?.title ?? 'Sem título'}
              to={votePath(v.external_id)}
              date={new Date(v.voted_at).toLocaleDateString('pt-PT')}
              kind={
                v.initiatives?.type
                  ? `${v.initiatives.type}${v.initiatives.number ? ` ${v.initiatives.number}` : ''}`
                  : (v.initiatives?.number ?? null)
              }
              themes={rowThemes.get(v.initiatives?.external_id ?? '')}
              aside={<VoteOutcome vote={v} />}
            >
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
            </ListRow>
          ))}
        </div>

        {hasNextPage && (
          <LoadMore
            label="Ver mais votações"
            loading={isFetchingNextPage}
            onClick={() => {
              rememberFirstNew();
              fetchNextPage();
            }}
          />
        )}

        <ListSource>
          <p>
            A lista tem as votações da {CURRENT_LEGISLATURE_LABEL} que constam nos dados abertos do
            Parlamento, cada uma ligada à iniciativa votada. O resultado e a posição de cada grupo
            parlamentar são os que o Parlamento registou: os votos são registados por grupo
            parlamentar, não por deputado. <OfficialSource />
          </p>
          <p>
            O tema de uma votação é o da iniciativa votada.{' '}
            <Link to={THEMES_METHODOLOGY_PATH} className="link">
              Como classificamos por tema
            </Link>
            .
          </p>
          <FeedLinks feeds={[{ href: '/feeds/votacoes', label: 'Novas votações' }]} />
        </ListSource>
      </Page>
    </>
  );
}

export default VotesPage;
