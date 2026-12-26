import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  createDeputyWithNoAttendance,
  createDeputyWithZeroMeetings,
  createExtendedInfoWithMultipleRoles,
  createExtendedInfoWithPartyChanges,
  createExtendedInfoWithStatusChanges,
  createLowPerformingDeputy,
  createMinimalDeputy,
  createMockDeputyDetail,
  createMockDeputyPartyHistory,
  createMockDeputyRole,
  createMockDeputyStatusHistory,
  createMockExtendedInfo,
  createMockNationalAverages,
  createTopPerformingDeputy,
} from '../../test/mocks/deputies';
import { ReportCardDetail } from './ReportCardDetail';

// Helper function to render with router
// biome-ignore lint/suspicious/noExplicitAny: test helper
const renderWithRouter = (ui: any) => {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
};

vi.mock('../../services/attendance/useAttendanceBreakdown', () => ({
  useAttendanceBreakdown: () => ({
    data: [
      { key: 'present', label: 'Presente', note: 'inclui presença noutro órgão', count: 7 },
      { key: 'mission', label: 'Em missão parlamentar', count: 2 },
      { key: 'justified', label: 'Falta justificada', count: 0 },
    ],
  }),
}));

// Default feature flags mock
const defaultFlags = {
  downloadImage: false,
  averageDisplay: true,
  questionCount: false,
};

// Track current flags for dynamic mocking
let currentFlags = { ...defaultFlags };

// Mock the feature flags store
vi.mock('../../store/useFeatureFlags', () => ({
  useFeatureFlags: () => ({
    flags: currentFlags,
  }),
}));

// Helper to reset flags before each test
function resetFlags() {
  currentFlags = { ...defaultFlags };
}

// Helper to set flags for specific tests
function setFlags(flags: Partial<typeof defaultFlags>) {
  currentFlags = { ...defaultFlags, ...flags };
}

describe('ReportCardDetail', () => {
  const mockAverages = createMockNationalAverages();

  describe('Header Section', () => {
    describe('Photo rendering', () => {
      it('should render deputy photo when photo_url is available', () => {
        const deputy = createMockDeputyDetail({
          photo_url: 'https://example.com/photo.jpg',
          short_name: 'João Silva',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        const img = screen.getByRole('img');
        expect(img).toBeTruthy();
        expect(img.getAttribute('src')).toBe('https://example.com/photo.jpg');
        expect(img.getAttribute('alt')).toBe('João Silva');
      });

      it('should render placeholder when photo_url is null', () => {
        const deputy = createMockDeputyDetail({
          photo_url: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Placeholder shows a "?" character
        expect(screen.getByText('?')).toBeTruthy();
        // Should not have an img element
        expect(screen.queryByRole('img')).toBeNull();
      });

      it('should render placeholder when photo_url is empty string', () => {
        const deputy = createMockDeputyDetail({
          photo_url: '',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Empty string is falsy, so should show placeholder
        expect(screen.getByText('?')).toBeTruthy();
      });
    });

    describe('Name rendering', () => {
      it('should render deputy short_name as heading', () => {
        const deputy = createMockDeputyDetail({
          short_name: 'Maria Santos',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        const heading = screen.getByRole('heading', { name: 'Maria Santos' });
        expect(heading).toBeTruthy();
        expect(heading.tagName).toBe('H1');
      });

      it('should render deputy full name below short_name', () => {
        const deputy = createMockDeputyDetail({
          name: 'Maria José Alves Santos',
          short_name: 'Maria Santos',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Maria José Alves Santos')).toBeTruthy();
      });
    });

    describe('Party badge', () => {
      it('should render party acronym badge when party_acronym is available', () => {
        const deputy = createMockDeputyDetail({
          party_acronym: 'PS',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('PS')).toBeTruthy();
      });

      it('should not render party badge when party_acronym is null', () => {
        const deputy = createMockDeputyDetail({
          party_acronym: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // The party acronym should not appear in the header badge area
        // Note: party_acronym might still appear in other sections (Party Voting), so we check the header specifically
        const header = document.querySelector('.bg-linear-to-r');
        expect(header?.textContent).not.toContain('PS');
      });
    });

    describe('District rendering', () => {
      it('should render district name when district_name is available', () => {
        const deputy = createMockDeputyDetail({
          district_name: 'Lisboa',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Lisboa')).toBeTruthy();
      });

      it('should not render district when district_name is null', () => {
        const deputy = createMockDeputyDetail({
          district_name: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Ensure no district text is rendered in header
        expect(screen.queryByText('Lisboa')).toBeNull();
      });
    });

    describe('Biography badges', () => {
      describe('Profession badge', () => {
        it('should render profession badge when profession is available', () => {
          const deputy = createMockDeputyDetail({
            profession: 'Advogado',
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

          expect(screen.getByText('Advogado')).toBeTruthy();
        });

        it('should not render profession badge when profession is null', () => {
          const deputy = createMockDeputyDetail({
            profession: null,
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

          expect(screen.queryByText('Advogado')).toBeNull();
        });
      });

      describe('Education badge', () => {
        it('should render education badge when education is available', () => {
          const deputy = createMockDeputyDetail({
            education: 'Licenciatura em Direito',
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

          expect(screen.getByText('Licenciatura em Direito')).toBeTruthy();
        });

        it('should not render education badge when education is null', () => {
          const deputy = createMockDeputyDetail({
            education: null,
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

          expect(screen.queryByText('Licenciatura em Direito')).toBeNull();
        });
      });

      it('should render both profession and education badges when both are available', () => {
        const deputy = createMockDeputyDetail({
          profession: 'Médico',
          education: 'Mestrado em Medicina',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Médico')).toBeTruthy();
        expect(screen.getByText('Mestrado em Medicina')).toBeTruthy();
      });

      it('should not render biography badges section when both profession and education are null', () => {
        const deputy = createMockDeputyDetail({
          profession: null,
          education: null,
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={mockAverages} />
        );

        // The biography badges wrapper should not exist
        const header = container.querySelector('.bg-linear-to-r');

        // The only flex-wrap in header should be for party/district, not biography badges
        // Biography badges have a specific mt-3 class
        const biographyBadges = header?.querySelector('.mt-3.flex.flex-wrap');
        expect(biographyBadges).toBeNull();
      });
    });

    describe('Minimal deputy (fallbacks)', () => {
      it('should render correctly with minimal data', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Should show placeholder for photo
        expect(screen.getByText('?')).toBeTruthy();

        // Should still show name
        expect(screen.getByRole('heading', { name: deputy.short_name })).toBeTruthy();
        expect(screen.getByText(deputy.name)).toBeTruthy();
      });
    });
  });

  describe('Grade Section', () => {
    beforeAll(() => resetFlags());

    describe('GradeCircle rendering', () => {
      it('should render the grade section heading', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByRole('heading', { name: /Classificação/i })).toBeTruthy();
      });

      it('should render GradeCircle with deputy grade', () => {
        const deputy = createMockDeputyDetail({ grade: 'A' });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // GradeCircle renders the grade letter
        expect(screen.getByText('A')).toBeTruthy();
      });

      it('should render GradeCircle with deputy work score', () => {
        const deputy = createMockDeputyDetail({ work_score: 85.3 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // GradeCircle renders the score with "pts" suffix (rounded)
        expect(screen.getByText('85 pts')).toBeTruthy();
      });

      it('should render GradeCircle with "Pontuação" label', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Pontuação')).toBeTruthy();
      });
    });

    describe('Rank displays', () => {
      it('should render national rank', () => {
        const deputy = createMockDeputyDetail({ national_rank: 45 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('#45')).toBeTruthy();
        expect(screen.getByText('nacional')).toBeTruthy();
      });

      it('should render district rank', () => {
        const deputy = createMockDeputyDetail({ district_rank: 12 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('#12')).toBeTruthy();
        expect(screen.getByText('no distrito')).toBeTruthy();
      });

      it('should render high ranks for top-performing deputies', () => {
        const deputy = createTopPerformingDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // #1 appears twice (national and district rank for top performer)
        expect(screen.getAllByText('#1').length).toBeGreaterThan(0);
        expect(screen.getByText('A')).toBeTruthy();
      });

      it('should render low ranks for low-performing deputies', () => {
        const deputy = createLowPerformingDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('#230')).toBeTruthy();
        expect(screen.getByText('F')).toBeTruthy();
      });
    });
  });

  describe('Metrics Section', () => {
    beforeAll(() => resetFlags());

    describe('Section rendering', () => {
      it('should render the metrics section heading', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Atividade Parlamentar')).toBeTruthy();
      });
    });

    describe('Proposals metric', () => {
      it('should render proposals label', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Propostas apresentadas')).toBeTruthy();
      });

      it('should render proposals count', () => {
        const deputy = createMockDeputyDetail({ proposal_count: 15 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // MetricBar renders the value as rounded integer
        expect(screen.getByText('15')).toBeTruthy();
      });

      it('should show above average indicator when proposals exceed average', () => {
        const deputy = createMockDeputyDetail({ proposal_count: 25 }); // Avg is 12.5

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Should show "acima" text (multiple MetricBars may show this)
        expect(screen.getAllByText(/acima/).length).toBeGreaterThan(0);
      });

      it('should show below average indicator when proposals are below average', () => {
        const deputy = createMockDeputyDetail({ proposal_count: 5 }); // Avg is 12.5

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Should show "abaixo" text (multiple MetricBars may show this)
        expect(screen.getAllByText(/abaixo/).length).toBeGreaterThan(0);
      });
    });

    describe('Interventions metric', () => {
      it('should render interventions label', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        expect(screen.getByText('Intervenções em debates')).toBeTruthy();
      });

      it('should render interventions count', () => {
        const deputy = createMockDeputyDetail({ intervention_count: 42 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // MetricBar renders the value as rounded integer
        expect(screen.getByText('42')).toBeTruthy();
      });
    });

    describe('Questions metric (feature flag controlled)', () => {
      it('should NOT render questions section when questionCount flag is false', () => {
        resetFlags();
        setFlags({ questionCount: false });
        const deputy = createMockDeputyDetail({ question_count: 8 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Should NOT find the questions label
        expect(screen.queryByText('Perguntas ao Governo')).toBeNull();
      });

      it('should render questions section when questionCount flag is true', () => {
        resetFlags();
        setFlags({ questionCount: true });
        const deputy = createMockDeputyDetail({ question_count: 8 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // Should find the questions label
        expect(screen.getByText('Perguntas ao Governo')).toBeTruthy();
      });

      it('should render questions count when flag is enabled', () => {
        resetFlags();
        setFlags({ questionCount: true });
        const deputy = createMockDeputyDetail({ question_count: 10 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={mockAverages} />);

        // MetricBar renders the value as rounded integer
        expect(screen.getByText('10')).toBeTruthy();
      });
    });

    describe('Averages comparison', () => {
      it('should use national averages for metric comparisons', () => {
        const averages = createMockNationalAverages({
          avg_proposal_count: 20.0,
          avg_intervention_count: 50.0,
        });
        const deputy = createMockDeputyDetail({
          proposal_count: 10, // Below avg of 20
          intervention_count: 25, // Below avg of 50
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={averages} />);

        // Both metrics should show "abaixo" text (below average)
        const belowTexts = screen.getAllByText(/abaixo/);
        expect(belowTexts.length).toBeGreaterThanOrEqual(2);
      });

      it('should handle null averages gracefully', () => {
        const deputy = createMockDeputyDetail({
          proposal_count: 15,
          intervention_count: 42,
        });

        // Should not throw with null averages
        renderWithRouter(<ReportCardDetail deputy={deputy} averages={null} />);

        // Component should still render
        expect(screen.getByText('15')).toBeTruthy();
        expect(screen.getByText('42')).toBeTruthy();
      });

      it('should display average values in MetricBar', () => {
        const averages = createMockNationalAverages({
          avg_proposal_count: 12.5,
        });
        const deputy = createMockDeputyDetail({ proposal_count: 15 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={averages} />);

        // MetricBar shows average as rounded integer: "da média (13)" for avg 12.5
        expect(screen.getByText(/da média \(13\)/i)).toBeTruthy();
      });
    });
  });

  describe('Attendance Section', () => {
    beforeAll(() => resetFlags());

    describe('Conditional rendering', () => {
      it('should render attendance section when meetings_total > 0', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: 92.5,
          meetings_attended: 74,
          meetings_total: 80,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Section heading should be rendered
        expect(screen.getByText('Presenca em Plenario')).toBeTruthy();
      });

      it('should NOT render attendance section when meetings_total is 0', () => {
        const deputy = createDeputyWithZeroMeetings();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Section heading should NOT be rendered
        expect(screen.queryByText('Presenca em Plenario')).toBeNull();
      });

      it('should NOT render attendance section when meetings_total is null', () => {
        const deputy = createDeputyWithNoAttendance();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Section heading should NOT be rendered
        expect(screen.queryByText('Presenca em Plenario')).toBeNull();
      });

      it('should NOT render attendance section when attendance_rate is null', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: null,
          meetings_attended: 74,
          meetings_total: 80,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Section heading should NOT be rendered
        expect(screen.queryByText('Presenca em Plenario')).toBeNull();
      });
    });

    describe('Attendance data display', () => {
      it('should display meetings attended and total in label', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: 92.5,
          meetings_attended: 74,
          meetings_total: 80,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.getByText('Presente em 74 de 80 sessoes')).toBeTruthy();
      });

      it('should handle zero meetings_attended gracefully', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: 0,
          meetings_attended: null,
          meetings_total: 80,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Should use 0 as fallback for null meetings_attended
        expect(screen.getByText('Presente em 0 de 80 sessoes')).toBeTruthy();
      });

      it('should render with percentage mode for MetricBar', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: 92.5,
          meetings_attended: 74,
          meetings_total: 80,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // MetricBar in percentage mode displays value with one decimal: "92.5%"
        expect(screen.getByText('92.5%')).toBeTruthy();
      });

      it('should compare attendance rate with national average', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: 95.0, // Above avg of 85.0
          meetings_attended: 76,
          meetings_total: 80,
        });
        const averages = createMockNationalAverages({ avg_attendance_rate: 85.0 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={averages} />);

        // Should show "acima" text for above-average attendance (multiple MetricBars may show this)
        expect(screen.getAllByText(/acima/).length).toBeGreaterThan(0);
      });

      it('should show below average indicator for low attendance', () => {
        const deputy = createMockDeputyDetail({
          attendance_rate: 70.0, // Below avg of 85.0
          meetings_attended: 56,
          meetings_total: 80,
        });
        const averages = createMockNationalAverages({ avg_attendance_rate: 85.0 });

        renderWithRouter(<ReportCardDetail deputy={deputy} averages={averages} />);

        // Should show "abaixo" text for below-average attendance (multiple MetricBars may show this)
        expect(screen.getAllByText(/abaixo/).length).toBeGreaterThan(0);
      });
    });
  });

  describe('Extended Info Section', () => {
    beforeAll(() => resetFlags());

    describe('Conditional rendering', () => {
      it('should NOT render extended info sections when extendedInfo is undefined', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // None of the extended info sections should be rendered
        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });

      it('should NOT render extended info sections when extendedInfo is null', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={null}
          />
        );

        // None of the extended info sections should be rendered
        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });
    });

    describe('Roles/Positions Section', () => {
      it('should render roles section when roles array has entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [createMockDeputyRole()],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('Cargos e Funcoes')).toBeTruthy();
      });

      it('should NOT render roles section when roles array is empty', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
      });

      it('should display role name for each role', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [
            createMockDeputyRole({ role_name: 'Vice-Presidente da Comissão de Economia' }),
            createMockDeputyRole({ id: 'role-2', role_name: 'Membro da Comissão de Orçamento' }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('Vice-Presidente da Comissão de Economia')).toBeTruthy();
        expect(screen.getByText('Membro da Comissão de Orçamento')).toBeTruthy();
      });

      it('should display date range for roles', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [
            createMockDeputyRole({
              role_name: 'Secretário de Mesa',
              start_date: '2024-03-26',
              end_date: null,
            }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Node.js without full-icu formats dates as "03/2024" (may appear multiple times)
        expect(screen.getAllByText(/03\/2024 - presente/i).length).toBeGreaterThan(0);
      });

      it('should display closed date range for ended roles', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [
            createMockDeputyRole({
              role_name: 'Líder Parlamentar',
              start_date: '2022-03-01',
              end_date: '2024-03-26',
            }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Node.js without full-icu formats dates as "03/2022 - 03/2024"
        expect(screen.getByText(/03\/2022 - 03\/2024/i)).toBeTruthy();
      });

      it('should render multiple roles from createExtendedInfoWithMultipleRoles', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithMultipleRoles();

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('Vice-Presidente da Comissão de Economia')).toBeTruthy();
        expect(screen.getByText('Membro da Comissão de Orçamento')).toBeTruthy();
      });
    });

    describe('Party History Section', () => {
      it('should NOT render party history section when partyHistory has only 1 entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [createMockDeputyPartyHistory()],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Party history should NOT show when there's only 1 entry
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
      });

      it('should render party history section when partyHistory has more than 1 entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithPartyChanges();

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('Histórico Partidário')).toBeTruthy();
      });

      it('should NOT render party history section when partyHistory is empty', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.queryByText('Histórico Partidário')).toBeNull();
      });

      it('should display party acronyms for each party history entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [
            createMockDeputyPartyHistory({ id: 'ph-1', party_acronym: 'PSD' }),
            createMockDeputyPartyHistory({ id: 'ph-2', party_acronym: 'IL' }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('PSD')).toBeTruthy();
        expect(screen.getByText('IL')).toBeTruthy();
      });

      it('should display date ranges for party history entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [
            createMockDeputyPartyHistory({
              id: 'ph-1',
              party_acronym: 'PSD',
              start_date: '2020-10-25',
              end_date: '2022-06-15',
            }),
            createMockDeputyPartyHistory({
              id: 'ph-2',
              party_acronym: 'IL',
              start_date: '2022-06-16',
              end_date: null,
            }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Node.js without full-icu formats dates as "10/2020 - 06/2022"
        expect(screen.getByText(/10\/2020 - 06\/2022/i)).toBeTruthy();
        // Open date range for current party
        expect(screen.getByText(/06\/2022 - presente/i)).toBeTruthy();
      });

      it('should render party history from createExtendedInfoWithPartyChanges helper', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithPartyChanges();

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Should show both party acronyms from the helper
        expect(screen.getByText('PSD')).toBeTruthy();
        expect(screen.getByText('IL')).toBeTruthy();
      });
    });

    describe('Status History Section', () => {
      it('should render status history section when statusHistory has entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory()],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('Histórico de Situação')).toBeTruthy();
      });

      it('should NOT render status history section when statusHistory is empty', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });

      it('should display status name for each status history entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [
            createMockDeputyStatusHistory({ id: 'sh-1', status: 'Efetivo' }),
            createMockDeputyStatusHistory({ id: 'sh-2', status: 'Suspenso' }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        expect(screen.getByText('Efetivo')).toBeTruthy();
        expect(screen.getByText('Suspenso')).toBeTruthy();
      });

      it('should display date ranges for status history entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [
            createMockDeputyStatusHistory({
              id: 'sh-1',
              status: 'Efetivo',
              start_date: '2024-03-26',
              end_date: null,
            }),
          ],
        });

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Node.js without full-icu formats dates as "03/2024" (may appear multiple times)
        expect(screen.getAllByText(/03\/2024 - presente/i).length).toBeGreaterThan(0);
      });

      it('should render multiple status entries with varied dates', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithStatusChanges();

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Should render all three status entries
        expect(screen.getAllByText('Efetivo').length).toBe(2);
        expect(screen.getByText('Suspenso')).toBeTruthy();
      });

      it('should apply correct color indicator for "Efetivo" status', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory({ status: 'Efetivo' })],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // The "Efetivo" status should have a green (success) indicator
        const statusIndicator = container.querySelector('.bg-success-9');
        expect(statusIndicator).toBeTruthy();
      });

      it('should apply correct color indicator for "Suspenso" status', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory({ status: 'Suspenso' })],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // The "Suspenso" status should have a yellow (warning) indicator
        const statusIndicator = container.querySelector('.bg-warning-9');
        expect(statusIndicator).toBeTruthy();
      });

      it('should apply neutral color indicator for other status types', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory({ status: 'Renunciou' })],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Other statuses should have a neutral indicator
        const statusIndicator = container.querySelector('.bg-neutral-9');
        expect(statusIndicator).toBeTruthy();
      });

      it('should handle case-insensitive status matching for color indicators', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [
            createMockDeputyStatusHistory({ id: 'sh-1', status: 'EFETIVO' }),
            createMockDeputyStatusHistory({ id: 'sh-2', status: 'suspenso temporariamente' }),
          ],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Both should use the correct color indicators despite case differences
        expect(container.querySelector('.bg-success-9')).toBeTruthy();
        expect(container.querySelector('.bg-warning-9')).toBeTruthy();
      });
    });

    describe('All extended info sections together', () => {
      it('should render all extended info sections when all have data', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = {
          roles: [createMockDeputyRole({ role_name: 'Presidente da Comissão' })],
          partyHistory: [
            createMockDeputyPartyHistory({ id: 'ph-1', party_acronym: 'PS' }),
            createMockDeputyPartyHistory({ id: 'ph-2', party_acronym: 'PSD' }),
          ],
          statusHistory: [createMockDeputyStatusHistory({ status: 'Efetivo' })],
        };

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // All sections should be rendered
        expect(screen.getByText('Cargos e Funcoes')).toBeTruthy();
        expect(screen.getByText('Histórico Partidário')).toBeTruthy();
        expect(screen.getByText('Histórico de Situação')).toBeTruthy();

        // And their content (party acronyms may appear multiple times in different sections)
        expect(screen.getByText('Presidente da Comissão')).toBeTruthy();
        expect(screen.getAllByText('PS').length).toBeGreaterThan(0);
        expect(screen.getAllByText('PSD').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Efetivo').length).toBeGreaterThan(0);
      });

      it('should only render sections with data, skipping empty ones', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = {
          roles: [], // Empty - should not render
          partyHistory: [
            createMockDeputyPartyHistory({ id: 'ph-1', party_acronym: 'PS' }),
            createMockDeputyPartyHistory({ id: 'ph-2', party_acronym: 'BE' }),
          ], // 2 entries - should render
          statusHistory: [], // Empty - should not render
        };

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Only party history should be rendered
        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
        expect(screen.getByText('Histórico Partidário')).toBeTruthy();
        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });

      it('should skip party history when only 1 entry exists but render other sections', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = {
          roles: [createMockDeputyRole({ role_name: 'Secretário' })],
          partyHistory: [createMockDeputyPartyHistory({ party_acronym: 'PS' })], // Only 1 entry - should NOT render
          statusHistory: [createMockDeputyStatusHistory({ status: 'Efetivo' })],
        };

        renderWithRouter(
          <ReportCardDetail
            deputy={deputy}
            averages={createMockNationalAverages()}
            extendedInfo={extendedInfo}
          />
        );

        // Roles and status history should render, but not party history
        expect(screen.getByText('Cargos e Funcoes')).toBeTruthy();
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
        expect(screen.getByText('Histórico de Situação')).toBeTruthy();
      });
    });
  });

  describe('Biography Section', () => {
    beforeAll(() => resetFlags());

    describe('Conditional rendering', () => {
      it('should render biography section when bio_narrative exists', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Esta é uma biografia de teste do deputado.',
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.getByText('Biografia')).toBeTruthy();
      });

      it('should NOT render biography section when bio_narrative is null', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: null,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.queryByText('Biografia')).toBeNull();
      });

      it('should NOT render biography section when bio_narrative is undefined', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.queryByText('Biografia')).toBeNull();
      });

      it('should NOT render biography section when bio_narrative is empty string', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: '',
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Empty string is falsy, so should not render
        expect(screen.queryByText('Biografia')).toBeNull();
      });
    });

    describe('Biography content display', () => {
      it('should display the full bio_narrative text', () => {
        const bioText =
          'João Silva Santos é um deputado experiente com mais de 10 anos de carreira política.';
        const deputy = createMockDeputyDetail({
          bio_narrative: bioText,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.getByText(bioText)).toBeTruthy();
      });

      it('should display long biography text correctly', () => {
        const longBio =
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
        const deputy = createMockDeputyDetail({
          bio_narrative: longBio,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.getByText(longBio)).toBeTruthy();
      });
    });

    describe('Biography source indicator', () => {
      it('should display source indicator showing scraper as source type', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Biografia do deputado.',
          biography_source_url: 'https://www.parlamento.pt/deputado/bio',
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Find the biography section and check for the Globe icon (scraper indicator)
        const biographySection = screen.getByText('Biografia').closest('div');
        expect(biographySection).toBeTruthy();

        // The source indicator should be present in the header
        const sourceIndicator = container.querySelector(
          'a[href="https://www.parlamento.pt/deputado/bio"]'
        );
        expect(sourceIndicator).toBeTruthy();
      });

      it('should render external link when biography_source_url is provided', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Biografia do deputado.',
          biography_source_url: 'https://www.parlamento.pt/deputado/12345/bio',
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Check for external link in the biography section
        const externalLink = container.querySelector(
          'a[href="https://www.parlamento.pt/deputado/12345/bio"]'
        );
        expect(externalLink).toBeTruthy();
        expect(externalLink?.getAttribute('target')).toBe('_blank');
        expect(externalLink?.getAttribute('rel')).toBe('noopener noreferrer');
      });

      it('should NOT render external link when biography_source_url is null', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Biografia do deputado.',
          biography_source_url: null,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Find the biography section
        const biographyHeading = screen.getByText('Biografia');
        const biographyContainer = biographyHeading.closest('div');

        // Check that there is no external link in this section
        // The SourceIndicator should not render the <a> element when sourceUrl is null
        const sourceIndicatorSpan = biographyContainer?.querySelector('.text-xs.text-neutral-9');
        if (sourceIndicatorSpan) {
          // Should not have an anchor inside
          const anchor = sourceIndicatorSpan.querySelector('a');
          expect(anchor).toBeNull();
        }
      });
    });
  });

  describe('Data Sources Footer', () => {
    beforeAll(() => resetFlags());

    describe('Footer rendering', () => {
      it('should always render the data sources footer', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Footer should contain API source description
        expect(screen.getByText('API: Dados base, votos')).toBeTruthy();
        // Footer should contain Scraper source description
        expect(screen.getByText('Scraper: Presenca, biografia')).toBeTruthy();
      });

      it('should render footer even for minimal deputy', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        expect(screen.getByText('API: Dados base, votos')).toBeTruthy();
        expect(screen.getByText('Scraper: Presenca, biografia')).toBeTruthy();
      });
    });

    describe('Last synced date display', () => {
      it('should display formatted last_synced_at date when available', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: '2024-10-15T08:00:00Z',
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Node.js without full-icu formats dates as "10/2024"
        expect(screen.getByText(/Atualizado:/)).toBeTruthy();
        expect(screen.getByText(/10\/2024/i)).toBeTruthy();
      });

      it('should NOT display Atualizado when last_synced_at is null', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: null,
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // The "Atualizado:" text should not appear
        expect(screen.queryByText(/Atualizado:/)).toBeNull();
      });

      it('should display different date formats correctly', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: '2024-03-01T14:30:00Z',
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Node.js without full-icu formats dates as "03/2024"
        expect(screen.getByText(/03\/2024/i)).toBeTruthy();
      });

      it('should display date from earlier years correctly', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: '2023-12-25T10:00:00Z',
        });

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Node.js without full-icu formats dates as "12/2023"
        expect(screen.getByText(/12\/2023/i)).toBeTruthy();
      });
    });

    describe('Footer structure', () => {
      it('should have proper footer styling with bg-neutral-2', () => {
        const deputy = createMockDeputyDetail();

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Find the footer element
        const footer = container.querySelector('.bg-neutral-2.p-4.border-t.border-neutral-5');
        expect(footer).toBeTruthy();
      });

      it('should contain both source icons (Database and Globe)', () => {
        const deputy = createMockDeputyDetail();

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Find footer and check for both icon types (both Database and Globe should be present)
        const footer = container.querySelector('.p-4.border-t.border-neutral-5.bg-neutral-2');
        expect(footer).toBeTruthy();

        // Both icons should render as SVG elements with specific classes
        const svgIcons = footer?.querySelectorAll('svg');
        expect(svgIcons?.length).toBeGreaterThanOrEqual(2);
      });
    });

    describe('Integration with minimal deputy', () => {
      it('should render footer but without Atualizado for minimal deputy', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(
          <ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />
        );

        // Footer sources should still render
        expect(screen.getByText('API: Dados base, votos')).toBeTruthy();
        expect(screen.getByText('Scraper: Presenca, biografia')).toBeTruthy();

        // But Atualizado should not render since last_synced_at is null
        expect(screen.queryByText(/Atualizado:/)).toBeNull();
      });
    });
  });

  describe('Official profile link and attendance breakdown', () => {
    it('shows the official link when biography_id is set', () => {
      renderWithRouter(
        <ReportCardDetail
          deputy={createMockDeputyDetail({ biography_id: 123 })}
          averages={mockAverages}
        />
      );
      expect(screen.getByTestId('official-profile-link')).toHaveAttribute(
        'href',
        'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=123'
      );
    });

    it('hides the official link when biography_id is null', () => {
      renderWithRouter(
        <ReportCardDetail
          deputy={createMockDeputyDetail({ biography_id: null })}
          averages={mockAverages}
        />
      );
      expect(screen.queryByTestId('official-profile-link')).not.toBeInTheDocument();
    });

    it('shows only non-zero buckets and the note', () => {
      renderWithRouter(
        <ReportCardDetail deputy={createMockDeputyDetail()} averages={mockAverages} />
      );
      expect(screen.getByText('Em missão parlamentar')).toBeInTheDocument();
      expect(screen.queryByText('Falta justificada')).not.toBeInTheDocument();
      expect(
        screen.getByText('Missão parlamentar e faltas justificadas são ausências autorizadas.')
      ).toBeInTheDocument();
    });
  });
});

describe('ReportCardDetail — presença no painel do cálculo', () => {
  it('mostra a presença em percentagem, sem a multiplicar por cem', () => {
    resetFlags();
    const deputy = createMockDeputyDetail({
      attendance_rate: 92,
      meetings_attended: 74,
      meetings_total: 80,
    });

    renderWithRouter(<ReportCardDetail deputy={deputy} averages={createMockNationalAverages()} />);

    fireEvent.click(screen.getByRole('button', { name: /Ver como é calculada/ }));

    expect(screen.getByText(/Presença em plenário:/)).toBeTruthy();
    expect(screen.getByText('92%')).toBeTruthy();
    expect(screen.queryByText('9200%')).toBeNull();
  });
});
