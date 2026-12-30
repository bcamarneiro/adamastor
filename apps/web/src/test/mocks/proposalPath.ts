import type { DecreeProcess } from '@/services/decrees/decrees';
import {
  buildProposalPath,
  type PathAgendaEvent,
  type PathDiploma,
  type PathInitiative,
  type PathPetition,
} from '@/services/proposalPath/proposalPath';
import type {
  ProposalPathResult,
  UseProposalPathInput,
} from '@/services/proposalPath/useProposalPath';

/** The day the page tests are read on: after every sample date. */
export const PATH_TODAY = '2026-12-30';

/** What the path queries would answer. A page test fills in what it needs. */
export const pathSources = {
  initiatives: [] as PathInitiative[],
  petitions: [] as PathPetition[],
  agenda: [] as PathAgendaEvent[],
  decrees: [] as DecreeProcess[],
  diplomas: [] as PathDiploma[],
  failed: [] as string[],
  lastInput: null as UseProposalPathInput | null,
};

export function resetPathSources(): void {
  Object.assign(pathSources, {
    initiatives: [],
    petitions: [],
    agenda: [],
    decrees: [],
    diplomas: [],
    failed: [],
    lastInput: null,
  });
}

/** Stands in for the hook: no request, the real merge and order. */
export function fakeUseProposalPath(input: UseProposalPathInput): ProposalPathResult {
  pathSources.lastInput = input;
  const { ownDiploma } = input;
  const ownIsMissing =
    ownDiploma !== undefined &&
    !pathSources.diplomas.some(
      (diploma) =>
        diploma.external_id === ownDiploma.external_id ||
        diploma.decree_external_id === ownDiploma.external_id
    );
  return {
    groups: buildProposalPath(
      {
        initiativeIds: input.initiativeIds,
        initiatives: input.seedInitiatives ?? pathSources.initiatives,
        refs: input.seedRefs ?? [],
        petitions: pathSources.petitions,
        agenda: pathSources.agenda,
        decrees: pathSources.decrees,
        diplomas:
          ownIsMissing && ownDiploma ? [...pathSources.diplomas, ownDiploma] : pathSources.diplomas,
      },
      { today: PATH_TODAY, currentPath: input.currentPath }
    ),
    isLoading: false,
    failed: pathSources.failed,
    hasDecrees: pathSources.decrees.length > 0,
  };
}

export function pathDiploma(overrides: Partial<PathDiploma> = {}): PathDiploma {
  return {
    external_id: '125303',
    type: 'Lei',
    number: '5-A',
    civil_year: 2026,
    title: 'Registo de Transparência da Representação de Interesses',
    is_published_dr: true,
    published_at: '2026-01-28',
    dr_url: null,
    dar_published_at: '2026-01-08',
    dar_number: null,
    dar_url: null,
    decree_external_id: null,
    decree_number: null,
    decree_year: null,
    superseded_by_external_id: null,
    initiative_external_ids: [],
    ...overrides,
  };
}
