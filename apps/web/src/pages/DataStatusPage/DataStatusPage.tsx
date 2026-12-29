import { AlertTriangle, Download, ExternalLink, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { VerifyNumber } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader, Section } from '@/components/layout';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { CORRECTIONS, type CorrectionEntry, sortCorrectionsNewestFirst } from '@/data/corrections';
import { MAX_EXPORT_ROWS } from '@/lib/csv';
import {
  buildDataGaps,
  buildDatasetStatuses,
  exportPublicTableCsv,
  formatCount,
  formatDateWithAge,
  formatFileSize,
  PARLIAMENT_OPEN_DATA_URL,
  PUBLIC_DOWNLOAD_TABLES,
  type PublicTableExportConfig,
  useDataStatus,
} from '@/services/dataStatus';
import { formatPortugueseDate } from '@/services/freshness/freshness';

const LICENSE_URL = 'https://github.com/bcamarneiro/debaixo-dolho/blob/main/LICENSE';

type TableDownloadState =
  | { status: 'idle' }
  | { status: 'downloading'; loaded: number }
  | { status: 'done'; count: number; truncated: boolean }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

interface DataStatusPageProps {
  /** Override corrections list (mainly for testing the empty state). */
  corrections?: readonly CorrectionEntry[];
}

function formatCorrectionDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return formatPortugueseDate(parsed);
}

export function DataStatusPage({ corrections = CORRECTIONS }: DataStatusPageProps) {
  const { data, isLoading, error, refetch } = useDataStatus();
  const [downloads, setDownloads] = useState<Record<string, TableDownloadState>>({});
  const controllersRef = useRef<Record<string, AbortController>>({});

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      for (const controller of Object.values(controllers)) {
        controller.abort();
      }
    };
  }, []);

  const datasets = useMemo(
    () => buildDatasetStatuses(data?.syncRows ?? [], data?.summary ?? null),
    [data]
  );

  const gaps = useMemo(() => buildDataGaps(data?.summary ?? null, data?.syncRows ?? []), [data]);

  const sortedCorrections = useMemo(() => sortCorrectionsNewestFirst(corrections), [corrections]);

  const startDownload = async (tableConfig: PublicTableExportConfig) => {
    controllersRef.current[tableConfig.id]?.abort();
    const controller = new AbortController();
    controllersRef.current[tableConfig.id] = controller;

    setDownloads((prev) => ({
      ...prev,
      [tableConfig.id]: { status: 'downloading', loaded: 0 },
    }));

    try {
      const { count, truncated } = await exportPublicTableCsv(tableConfig, {
        signal: controller.signal,
        onProgress: (loaded) => {
          setDownloads((prev) => ({
            ...prev,
            [tableConfig.id]: { status: 'downloading', loaded },
          }));
        },
      });
      setDownloads((prev) => ({
        ...prev,
        [tableConfig.id]: { status: 'done', count, truncated },
      }));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setDownloads((prev) => ({
          ...prev,
          [tableConfig.id]: { status: 'cancelled' },
        }));
      } else {
        setDownloads((prev) => ({
          ...prev,
          [tableConfig.id]: {
            status: 'error',
            message: 'Não foi possível descarregar esta tabela. Tenta novamente.',
          },
        }));
      }
    } finally {
      delete controllersRef.current[tableConfig.id];
    }
  };

  const cancelDownload = (tableId: string) => {
    controllersRef.current[tableId]?.abort();
  };

  return (
    <>
      <SEO {...SEO_CONFIGS.dataStatus} url="/dados" />
      <Page
        cover={
          <PageHeader
            title="Estado dos dados"
            description="De onde vem cada número que o site mostra, quando foi verificado pela última vez, o que ainda falta nos registos e como podes descarregar tudo para conferir por ti."
            actions={
              <Link to="/metodologia" className="btn-outline">
                Ver metodologia
              </Link>
            }
          />
        }
      >
        <nav aria-label="Secções desta página" className="mb-10">
          <ul className="type-narrow flex flex-wrap gap-x-5 gap-y-2 font-semibold text-base">
            <li>
              <a href="#fontes" className="link inline-flex min-h-11 items-center">
                Conjuntos de dados
              </a>
            </li>
            <li>
              <a href="#o-que-falta" className="link inline-flex min-h-11 items-center">
                O que falta
              </a>
            </li>
            <li>
              <a href="#descarregar" className="link inline-flex min-h-11 items-center">
                Descarregar
              </a>
            </li>
            <li>
              <a href="#correcoes" className="link inline-flex min-h-11 items-center">
                Correções
              </a>
            </li>
          </ul>
        </nav>

        <div className="space-y-14">
          <Section
            id="fontes"
            title="Conjuntos de dados"
            note="Listados por ordem de recolha: primeiro os quatro ficheiros dos Dados Abertos do Parlamento, depois as páginas oficiais recolhidas em parlamento.pt. Se um ficheiro não for verificado há mais de 48 horas (ou uma recolha de páginas há mais de 7 dias), o aviso aparece por extenso junto ao registo."
          >
            {isLoading && <LoadingState count={6} />}
            {error && (
              <ErrorState
                title="Não foi possível carregar o estado dos dados."
                onRetry={() => refetch()}
              />
            )}
            {!isLoading && !error && (
              <div className="divide-y divide-neutral-5 border-neutral-5 border-b">
                {datasets.map((dataset) => (
                  <article key={dataset.id} className="py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                      <h3 className="font-bold text-lg">{dataset.officialName}</h3>
                      <a
                        href={dataset.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-11 items-center text-sm"
                      >
                        Fonte oficial
                        <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                        <span className="sr-only">
                          : {dataset.sourceLabel} (abre noutro separador)
                        </span>
                      </a>
                    </div>

                    {dataset.isStale && (
                      <div
                        role="status"
                        className="mt-2 flex items-start gap-2 border-2 border-neutral-12 bg-warning-2 px-3 py-2 text-neutral-12 text-sm"
                      >
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <p>
                          <strong>{dataset.staleHeading}</strong> Os números deste conjunto podem
                          não refletir atualizações recentes do Parlamento.
                        </p>
                      </div>
                    )}

                    <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <dt className="font-semibold text-neutral-10">{dataset.dateLabel}</dt>
                        <dd className="type-narrow mt-0.5">
                          {formatDateWithAge(dataset.lastCheckedAt)}
                        </dd>
                      </div>
                      {dataset.kind === 'open-data' && (
                        <div>
                          <dt className="font-semibold text-neutral-10">
                            Última alteração do ficheiro
                          </dt>
                          <dd className="type-narrow mt-0.5">
                            {formatDateWithAge(dataset.lastChangedAt)}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="font-semibold text-neutral-10">Registos que guardamos</dt>
                        <dd className="type-narrow mt-0.5">{dataset.recordsHeld}</dd>
                      </div>
                      {dataset.kind === 'open-data' && (
                        <div>
                          <dt className="font-semibold text-neutral-10">Tamanho do ficheiro</dt>
                          <dd className="type-narrow mt-0.5">
                            {formatFileSize(dataset.fileSizeBytes)}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {dataset.note && (
                      <p className="mt-2 max-w-[75ch] text-neutral-10 text-sm">{dataset.note}</p>
                    )}

                    <VerifyNumber
                      sourceLabel={dataset.sourceLabel}
                      sourceUrl={dataset.sourceUrl}
                      scope={dataset.scope}
                      dataDate={dataset.lastCheckedAt}
                    />
                  </article>
                ))}
              </div>
            )}
          </Section>

          <Section
            id="o-que-falta"
            title="O que falta"
            note="Lacunas contadas diretamente sobre os registos guardados na base de dados. Nenhum destes números aponta responsabilidade a um deputado ou a um partido: refletem o que existe nas fontes oficiais e o que foi possível associar."
          >
            {isLoading && <LoadingState count={5} />}
            {error && (
              <ErrorState
                title="Não foi possível calcular o que falta nos dados."
                onRetry={() => refetch()}
              />
            )}
            {!isLoading && !error && (
              <div className="divide-y divide-neutral-5 border-neutral-5 border-b">
                {gaps.map((gap) => (
                  <article key={gap.id} className="py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <h3 className="font-bold text-lg">{gap.label}</h3>
                      <p
                        className="type-narrow font-semibold text-lg"
                        data-testid={`gap-count-${gap.id}`}
                      >
                        {gap.missingCount === null || gap.totalCount === null
                          ? 'sem dados'
                          : `${formatCount(gap.missingCount)} de ${formatCount(gap.totalCount)}`}
                      </p>
                    </div>
                    <p className="mt-1 text-neutral-10 text-sm">
                      <strong className="font-semibold text-neutral-12">Âmbito:</strong> {gap.scope}
                    </p>
                    <p className="mt-1 max-w-[75ch] text-sm">{gap.explanation}</p>
                    <VerifyNumber
                      sourceLabel={gap.sourceLabel}
                      sourceUrl={gap.sourceUrl}
                      scope={gap.scope}
                      dataDate={gap.dataDate}
                    />
                  </article>
                ))}

                <article className="py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="font-bold text-lg">
                      Unanimidade ainda não marcada nos registos de votação
                    </h3>
                    <p className="type-narrow font-semibold text-lg">lacuna conhecida</p>
                  </div>
                  <p className="mt-1 text-neutral-10 text-sm">
                    <strong className="font-semibold text-neutral-12">Âmbito:</strong> Votações por
                    grupo parlamentar guardadas na base de dados
                  </p>
                  <p className="mt-1 max-w-[75ch] text-sm">
                    O campo de unanimidade não está ainda preenchido corretamente na base de dados,
                    pelo que votações unânimes publicadas sem detalhe por grupo ainda aparecem na
                    contagem acima. Por essa razão, a coluna de unanimidade foi retirada dos
                    ficheiros CSV de votações até o problema estar corrigido.
                  </p>
                </article>
              </div>
            )}
          </Section>

          <Section
            id="descarregar"
            title="Descarregar"
            note={`Cada botão lê a tabela pública diretamente da base de dados em páginas sucessivas e gera um ficheiro CSV no teu navegador (UTF-8 com BOM, separador ponto e vírgula, datas em formato ISO e limite de segurança de ${formatCount(MAX_EXPORT_ROWS)} registos). Podes cancelar a qualquer momento. A lista está por ordem temática das entidades parlamentares.`}
          >
            <div className="divide-y divide-neutral-5 border-neutral-5 border-b">
              {PUBLIC_DOWNLOAD_TABLES.map((tableConfig) => {
                const state = downloads[tableConfig.id] ?? { status: 'idle' };
                const isBusy = state.status === 'downloading';

                return (
                  <div
                    key={tableConfig.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <h3 className="font-bold text-base">{tableConfig.label}</h3>
                      <p className="mt-0.5 text-neutral-10 text-sm">{tableConfig.description}</p>
                      <p className="mt-0.5 font-mono text-neutral-10 text-xs">
                        {tableConfig.table}
                      </p>
                      <div role="status" aria-live="polite" className="mt-1 text-sm">
                        {state.status === 'downloading' && (
                          <span className="type-narrow font-semibold">
                            A descarregar… {formatCount(state.loaded)} registos lidos
                          </span>
                        )}
                        {state.status === 'done' && (
                          <span className="type-narrow">
                            {state.truncated
                              ? `Ficheiro pronto (${formatCount(state.count)} registos — limite de segurança de ${formatCount(MAX_EXPORT_ROWS)} registos atingido; há mais registos na base de dados).`
                              : `Ficheiro pronto (${formatCount(state.count)} ${state.count === 1 ? 'registo' : 'registos'}).`}
                          </span>
                        )}
                        {state.status === 'cancelled' && <span>Descarregamento cancelado.</span>}
                        {state.status === 'error' && (
                          <span className="text-danger-9">{state.message}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isBusy ? (
                        <button
                          type="button"
                          onClick={() => cancelDownload(tableConfig.id)}
                          className="btn-outline"
                        >
                          <X className="size-4" aria-hidden="true" />
                          Cancelar
                          <span className="sr-only"> descarregamento de {tableConfig.label}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startDownload(tableConfig)}
                          className="btn-outline"
                        >
                          <Download className="size-4" aria-hidden="true" />
                          Descarregar CSV
                          <span className="sr-only"> — {tableConfig.label}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 border-2 border-neutral-12 bg-neutral-2 p-4 text-sm">
              <h3 className="font-bold text-base">Licenças e atribuição</h3>
              <p className="mt-2 max-w-[75ch]">
                <strong>Dados parlamentares:</strong> os dados provêm dos{' '}
                <a
                  href={PARLIAMENT_OPEN_DATA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Dados Abertos da Assembleia da República
                </a>{' '}
                e das páginas públicas de parlamento.pt. A sua reutilização segue os termos da
                Assembleia da República, devendo citar sempre a fonte oficial.
              </p>
              <p className="mt-2 max-w-[75ch]">
                <strong>Código e estrutura do Debaixo d'olho:</strong> distribuídos sob{' '}
                <a href={LICENSE_URL} target="_blank" rel="noopener noreferrer" className="link">
                  Licença MIT
                </a>
                . Podes reutilizar o código e conferir como cada tabela é construída.
              </p>
            </div>
          </Section>

          <Section
            id="correcoes"
            title="Correções"
            note="Registo público de erros encontrados nos dados ou na forma como eram apresentados, da correção mais recente para a mais antiga."
          >
            {sortedCorrections.length === 0 ? (
              <EmptyState
                title="Ainda não há correções registadas."
                description="Quando corrigirmos um erro nos dados, fica aqui registado com a data e a ligação à alteração."
              />
            ) : (
              <ol className="divide-y divide-neutral-5 border-neutral-5 border-b">
                {sortedCorrections.map((entry) => (
                  <li key={`${entry.date}-${entry.referenceUrl}`} className="py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <h3 className="font-bold text-lg">{entry.title}</h3>
                      <time dateTime={entry.date} className="type-narrow text-neutral-10 text-sm">
                        {formatCorrectionDate(entry.date)}
                      </time>
                    </div>
                    <dl className="mt-2 max-w-[75ch] space-y-1.5 text-sm">
                      <div>
                        <dt className="inline font-semibold">O que estava errado: </dt>
                        <dd className="inline">{entry.whatWasWrong}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold">O que mudou: </dt>
                        <dd className="inline">{entry.whatChanged}</dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-sm">
                      <a
                        href={entry.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-11 items-center"
                      >
                        Ver alteração ({entry.referenceLabel})
                        <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                        <span className="sr-only"> no GitHub (abre noutro separador)</span>
                      </a>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </Page>
    </>
  );
}

export default DataStatusPage;
