import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_ROMAN } from 'shared';
import type {
  DeputyDeclaredPosition,
  DeputyInterestsData,
  DeputyParliamentaryOrgan,
} from '../../lib/supabase';
import { DataSourceBadge } from '../DataSource';
import { Section } from '../layout/Section';

const OPEN_DATA_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DARegistoBiografico.aspx';
const INTERESTS_OFFICIAL_URL =
  'https://www.parlamento.pt/RegistoInteresses/Paginas/deputados-e-membrosgoverno.aspx';

const DISCLAIMER =
  'Mostrado tal como declarado no registo oficial da Assembleia da República; pode estar desatualizado.';

interface DeputyInterestsSectionProps {
  interests?: DeputyInterestsData | null;
  isLoading?: boolean;
  onRetry?: () => void;
  biographyId?: number | null;
}

function formatFullDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function sortByName(organs: DeputyParliamentaryOrgan[]): DeputyParliamentaryOrgan[] {
  return [...organs].sort((a, b) => a.organ_name.localeCompare(b.organ_name, 'pt'));
}

function GroupError({
  testId,
  title,
  onRetry,
}: {
  testId: string;
  title: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className="border-neutral-5 border-t py-3 first:border-t-0"
    >
      <h3 className="text-base">{title}</h3>
      <p className="mt-1 text-neutral-10 text-sm">Não foi possível carregar.</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-outline mt-2 text-sm">
          Tentar novamente
        </button>
      )}
    </div>
  );
}

function EmptyGroupRow({ id, title }: { id: string; title: string }) {
  return (
    <div
      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0"
      data-testid={`interests-group-${id}`}
    >
      <h3 className="text-base">{title}</h3>
      <p className="text-neutral-10 text-sm">Nada declarado neste campo</p>
    </div>
  );
}

interface CollapsibleGroupProps {
  id: string;
  title: string;
  orderNote: string;
  children: ReactNode;
}

function CollapsibleGroup({ id, title, orderNote, children }: CollapsibleGroupProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = `interests-group-${id}`;
  const Chevron = isOpen ? ChevronDown : ChevronRight;

  return (
    <div
      className="border-neutral-5 border-t first:border-t-0"
      data-testid={`interests-group-${id}`}
    >
      <h3 className="text-base">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex min-h-11 w-full items-baseline gap-2.5 py-2.5 text-left hover:bg-neutral-3"
        >
          <Chevron className="size-4 shrink-0 self-center" aria-hidden="true" />
          <span className="min-w-0 break-words font-semibold">{title}</span>
        </button>
      </h3>

      {isOpen && (
        <div id={panelId} className="pt-1 pb-4 pl-6">
          <p className="mb-2 text-neutral-10 text-xs">{orderNote}</p>
          {children}
        </div>
      )}
    </div>
  );
}

function PositionsList({ positions }: { positions: DeputyDeclaredPosition[] }) {
  return (
    <ul>
      {positions.map((item) => (
        <li key={item.id} className="border-neutral-5 border-t py-2 first:border-t-0 first:pt-0">
          <p className="max-w-[68ch] whitespace-pre-line break-words">{item.description}</p>
          <p className="mt-0.5 text-neutral-10 text-xs">
            {item.is_former ? 'Cargo ou função anterior' : 'Cargo ou função atual'}
          </p>
        </li>
      ))}
    </ul>
  );
}

function OrgansList({ organs }: { organs: DeputyParliamentaryOrgan[] }) {
  return (
    <ul>
      {organs.map((organ) => {
        const meta: string[] = [];
        if (organ.membership_type) meta.push(organ.membership_type);
        if (organ.roles.length > 0) meta.push(organ.roles.join(', '));

        return (
          <li key={organ.id} className="border-neutral-5 border-t py-2 first:border-t-0 first:pt-0">
            <p className="max-w-[68ch] break-words font-semibold">
              {organ.organ_name}
              {organ.organ_acronym && (
                <span className="font-normal text-neutral-10"> ({organ.organ_acronym})</span>
              )}
            </p>
            {meta.length > 0 && (
              <p className="mt-0.5 break-words text-neutral-10 text-sm">{meta.join(' · ')}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Skeleton rows only; makes no text claim while data is in flight. */
function InterestsSkeleton() {
  return (
    <output
      aria-busy="true"
      aria-label="A carregar registo biográfico"
      data-testid="deputy-interests-loading"
      className="flex flex-col"
    >
      {[55, 42, 60, 48].map((width) => (
        <div
          key={width}
          aria-hidden="true"
          className="flex min-h-11 animate-pulse items-center border-neutral-5 border-t first:border-t-0"
        >
          <span className="h-3.5 bg-neutral-4" style={{ width: `${width}%` }} />
        </div>
      ))}
    </output>
  );
}

export function DeputyInterestsSection({
  interests,
  isLoading = false,
  onRetry,
  biographyId,
}: DeputyInterestsSectionProps) {
  const profile = interests?.profile ?? null;
  const positions = interests?.positions ?? [];
  const organs = interests?.organs ?? [];
  const profileError = interests?.profileError ?? false;
  const positionsError = interests?.positionsError ?? false;
  const organsError = interests?.organsError ?? false;
  const hasAnyProfiles = interests?.hasAnyProfiles ?? false;

  const currentPositions = positions.filter((p) => !p.is_former);
  const formerPositions = positions.filter((p) => p.is_former);
  const commissions = sortByName(organs.filter((o) => o.organ_type === 'commission'));
  const workingGroups = sortByName(organs.filter((o) => o.organ_type === 'working_group'));
  const subcommissions = sortByName(organs.filter((o) => o.organ_type === 'subcommission'));

  const profession = profile?.profession?.trim() || null;

  const officialBid = profile?.cadastro_id ?? biographyId ?? null;
  const sourceUrl =
    profile?.source_url ||
    (officialBid
      ? `https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=${officialBid}`
      : OPEN_DATA_URL);
  const sourceLabel = officialBid
    ? `Fonte: parlamento.pt, registo biográfico oficial (${CURRENT_LEGISLATURE_ROMAN} Legislatura)`
    : `Fonte: parlamento.pt, dados abertos do Registo Biográfico (${CURRENT_LEGISLATURE_ROMAN} Legislatura)`;

  const formattedProfileDate = formatFullDate(interests?.profileSyncedAt);
  const formattedFileDate = formatFullDate(interests?.fileSyncedAt);

  // If the profile query failed, or if profile is missing while a sibling query failed,
  // treat the whole section as an error so we never claim the deputy is absent.
  const sectionFailed = profileError || (!profile && (positionsError || organsError));

  return (
    <Section
      id="registo-biografico"
      title="Registo biográfico: profissão, cargos e órgãos"
      note={
        <>
          {CURRENT_LEGISLATURE_ROMAN} Legislatura. A declaração do registo de interesses não está
          incluída nestes dados abertos; podes consultá-la no{' '}
          <a
            href={INTERESTS_OFFICIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            Registo de Interesses do Parlamento
            <ExternalLink className="ml-1 inline size-3.5 align-[-0.1em]" aria-hidden="true" />
            <span className="sr-only"> (abre noutro separador)</span>
          </a>
          .
        </>
      }
    >
      <div data-testid="deputy-interests-section" className="flex flex-col gap-4">
        {isLoading ? (
          <InterestsSkeleton />
        ) : sectionFailed ? (
          <div role="alert" data-testid="deputy-interests-error" className="py-2">
            <p className="font-semibold">Não foi possível carregar</p>
            <p className="mt-1 max-w-[68ch] text-neutral-10 text-sm">
              Ocorreu um erro ao obter os dados do registo biográfico.
            </p>
            {onRetry && (
              <button type="button" onClick={onRetry} className="btn-outline mt-3">
                Tentar novamente
              </button>
            )}
          </div>
        ) : !profile ? (
          hasAnyProfiles ? (
            <div data-testid="deputy-interests-absent" className="py-1">
              <p className="max-w-[68ch]">
                {formattedFileDate
                  ? `Sem dados: este deputado não consta do ficheiro publicado pelo Parlamento em ${formattedFileDate}.`
                  : 'Sem dados: este deputado não consta do ficheiro publicado pelo Parlamento.'}
              </p>
            </div>
          ) : (
            <div data-testid="deputy-interests-empty" className="py-1">
              <p>Sem dados</p>
            </div>
          )
        ) : (
          <div className="flex flex-col">
            <div
              data-testid="interests-group-profession"
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-neutral-5 border-b pb-3"
            >
              <h3 className="text-base">Atividade profissional</h3>
              <p
                data-testid="deputy-declared-profession"
                className={
                  profession
                    ? 'min-w-0 break-words text-sm'
                    : 'min-w-0 break-words text-neutral-10 text-sm'
                }
              >
                {profession ?? 'Nada declarado neste campo'}
              </p>
            </div>

            {positionsError ? (
              <GroupError
                testId="interests-group-positions-error"
                title="Cargos e funções declarados"
                onRetry={onRetry}
              />
            ) : (
              <>
                {currentPositions.length > 0 ? (
                  <CollapsibleGroup
                    id="current-positions"
                    title="Cargos e funções atuais"
                    orderNote="Ordem publicada pelo Parlamento."
                  >
                    <PositionsList positions={currentPositions} />
                  </CollapsibleGroup>
                ) : (
                  <EmptyGroupRow id="current-positions" title="Cargos e funções atuais" />
                )}

                {formerPositions.length > 0 ? (
                  <CollapsibleGroup
                    id="former-positions"
                    title="Cargos e funções anteriores"
                    orderNote="Ordem publicada pelo Parlamento."
                  >
                    <PositionsList positions={formerPositions} />
                  </CollapsibleGroup>
                ) : (
                  <EmptyGroupRow id="former-positions" title="Cargos e funções anteriores" />
                )}
              </>
            )}

            {organsError ? (
              <GroupError
                testId="interests-group-organs-error"
                title="Órgãos e comissões parlamentares"
                onRetry={onRetry}
              />
            ) : (
              <>
                {commissions.length > 0 ? (
                  <CollapsibleGroup
                    id="commissions"
                    title="Comissões parlamentares"
                    orderNote={`Ordem alfabética. ${CURRENT_LEGISLATURE_ROMAN} Legislatura.`}
                  >
                    <OrgansList organs={commissions} />
                  </CollapsibleGroup>
                ) : (
                  <EmptyGroupRow id="commissions" title="Comissões parlamentares" />
                )}

                {workingGroups.length > 0 ? (
                  <CollapsibleGroup
                    id="working-groups"
                    title="Grupos de trabalho"
                    orderNote={`Ordem alfabética. ${CURRENT_LEGISLATURE_ROMAN} Legislatura.`}
                  >
                    <OrgansList organs={workingGroups} />
                  </CollapsibleGroup>
                ) : (
                  <EmptyGroupRow id="working-groups" title="Grupos de trabalho" />
                )}

                {subcommissions.length > 0 ? (
                  <CollapsibleGroup
                    id="subcommissions"
                    title="Subcomissões"
                    orderNote={`Ordem alfabética. ${CURRENT_LEGISLATURE_ROMAN} Legislatura.`}
                  >
                    <OrgansList organs={subcommissions} />
                  </CollapsibleGroup>
                ) : (
                  <EmptyGroupRow id="subcommissions" title="Subcomissões" />
                )}
              </>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1 border-neutral-5 border-t pt-3 text-neutral-10 text-sm">
          <DataSourceBadge label={sourceLabel} sourceUrl={sourceUrl} />
          {!isLoading && profile && (
            <p data-testid="deputy-interests-date">
              Data dos dados: {formattedProfileDate ?? 'sem dados'}
            </p>
          )}
          <p>
            {DISCLAIMER}{' '}
            <Link to="/metodologia" className="link">
              Ver metodologia
            </Link>
            .
          </p>
        </div>
      </div>
    </Section>
  );
}
