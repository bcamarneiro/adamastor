import { ChevronDown, ChevronRight } from 'lucide-react';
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

const DISCLAIMER =
  'Mostrado tal como declarado no registo oficial da Assembleia da República; pode estar desatualizado.';

interface DeputyInterestsSectionProps {
  interests?: DeputyInterestsData | null;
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

interface CollapsibleGroupProps {
  id: string;
  title: string;
  count: number;
  orderNote: string;
  children: ReactNode;
}

function CollapsibleGroup({ id, title, count, orderNote, children }: CollapsibleGroupProps) {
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
          <span className="leader" aria-hidden="true" />
          <span className="type-narrow shrink-0 font-bold text-lg">{count}</span>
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

export function DeputyInterestsSection({ interests, biographyId }: DeputyInterestsSectionProps) {
  const profile = interests?.profile ?? null;
  const positions = interests?.positions ?? [];
  const organs = interests?.organs ?? [];

  const currentPositions = positions.filter((p) => !p.is_former);
  const formerPositions = positions.filter((p) => p.is_former);
  const commissions = sortByName(organs.filter((o) => o.organ_type === 'commission'));
  const workingGroups = sortByName(organs.filter((o) => o.organ_type === 'working_group'));
  const subcommissions = sortByName(organs.filter((o) => o.organ_type === 'subcommission'));

  const profession = profile?.profession?.trim() || null;
  const hasAnyData = Boolean(profession || positions.length > 0 || organs.length > 0);

  const officialBid = profile?.cadastro_id ?? biographyId ?? null;
  const sourceUrl =
    profile?.source_url ||
    (officialBid
      ? `https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=${officialBid}`
      : OPEN_DATA_URL);
  const sourceLabel = officialBid
    ? `Fonte: parlamento.pt, registo biográfico oficial (${CURRENT_LEGISLATURE_ROMAN} Legislatura)`
    : `Fonte: parlamento.pt, dados abertos do Registo Biográfico (${CURRENT_LEGISLATURE_ROMAN} Legislatura)`;

  const formattedDate = formatFullDate(interests?.syncedAt);

  return (
    <Section
      id="registo-de-interesses"
      title="Registo de interesses e cargos"
      note={`${CURRENT_LEGISLATURE_ROMAN} Legislatura. ${DISCLAIMER}`}
    >
      <div data-testid="deputy-interests-section" className="flex flex-col gap-4">
        {!hasAnyData ? (
          <div data-testid="deputy-interests-empty" className="py-1">
            <p className="type-narrow font-bold text-2xl leading-none">sem dados</p>
            <p className="mt-2 max-w-[68ch] text-neutral-10 text-sm">
              Ainda não há registo publicado nos dados abertos do Registo Biográfico para este
              deputado.
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-neutral-5 border-b pb-3">
              <span className="font-semibold text-sm">Atividade profissional declarada</span>
              <span
                data-testid="deputy-declared-profession"
                className="min-w-0 break-words text-sm"
              >
                {profession ?? 'sem dados'}
              </span>
            </div>

            {currentPositions.length > 0 && (
              <CollapsibleGroup
                id="current-positions"
                title="Cargos e funções atuais"
                count={currentPositions.length}
                orderNote="Ordem publicada pelo Parlamento."
              >
                <PositionsList positions={currentPositions} />
              </CollapsibleGroup>
            )}

            {formerPositions.length > 0 && (
              <CollapsibleGroup
                id="former-positions"
                title="Cargos e funções anteriores"
                count={formerPositions.length}
                orderNote="Ordem publicada pelo Parlamento."
              >
                <PositionsList positions={formerPositions} />
              </CollapsibleGroup>
            )}

            {commissions.length > 0 && (
              <CollapsibleGroup
                id="commissions"
                title="Comissões parlamentares"
                count={commissions.length}
                orderNote={`Ordem alfabética. ${CURRENT_LEGISLATURE_ROMAN} Legislatura.`}
              >
                <OrgansList organs={commissions} />
              </CollapsibleGroup>
            )}

            {workingGroups.length > 0 && (
              <CollapsibleGroup
                id="working-groups"
                title="Grupos de trabalho"
                count={workingGroups.length}
                orderNote={`Ordem alfabética. ${CURRENT_LEGISLATURE_ROMAN} Legislatura.`}
              >
                <OrgansList organs={workingGroups} />
              </CollapsibleGroup>
            )}

            {subcommissions.length > 0 && (
              <CollapsibleGroup
                id="subcommissions"
                title="Subcomissões"
                count={subcommissions.length}
                orderNote={`Ordem alfabética. ${CURRENT_LEGISLATURE_ROMAN} Legislatura.`}
              >
                <OrgansList organs={subcommissions} />
              </CollapsibleGroup>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1 border-neutral-5 border-t pt-3 text-neutral-10 text-sm">
          <DataSourceBadge label={sourceLabel} sourceUrl={sourceUrl} />
          <p data-testid="deputy-interests-date">Data dos dados: {formattedDate ?? 'sem dados'}</p>
          <p>
            {DISCLAIMER}{' '}
            <Link to="/metodologia" className="link">
              O que incluímos e o que deixamos de fora
            </Link>
            .
          </p>
        </div>
      </div>
    </Section>
  );
}
