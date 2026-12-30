import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { FUTURE_DAY, mockProposalApi } from './helpers/proposalPathMock';

/**
 * «O percurso desta proposta»: the same block on the four pages that show a piece of one
 * proposal. Every answer comes from invented sample rows (see helpers/proposalPathMock.ts).
 */

const INITIATIVE = '/initiatives/9001/details';
const VOTE = '/votacoes/V-9001';
const DIPLOMA = '/diplomas/9302';
const PETITION = '/peticoes/9101';
const PAGES = [INITIATIVE, VOTE, DIPLOMA, PETITION];

function ptDate(isoDay: string): string {
  const [year, month, day] = isoDay.split('-');
  return `${day}/${month}/${year}`;
}

async function openPath(page: Page, route: string) {
  await page.goto(route);
  const path = page.getByTestId('proposal-path');
  await expect(path.getByTestId('path-steps').first()).toBeVisible();
  await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);
  return path;
}

const steps = (scope: ReturnType<Page['getByTestId']>) =>
  scope.getByTestId('path-steps').first().locator(':scope > li');

test.describe('O percurso desta proposta', () => {
  for (const route of PAGES) {
    test(`${route} opens with the path, directly after the cover`, async ({ page }) => {
      await mockProposalApi(page);
      const path = await openPath(page, route);

      // The first section heading of the page is the path, and the theme labels follow it.
      await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toHaveText(
        'O percurso desta proposta'
      );
      const order = await page.evaluate(() => {
        const cover = document.querySelector('main h1');
        const block = document.querySelector('[data-testid="proposal-path"]');
        const themes = document.querySelector('[data-testid="theme-labels"]');
        if (!cover || !block || !themes) return null;
        return {
          coverBeforePath: Boolean(
            cover.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING
          ),
          pathBeforeThemes: Boolean(
            block.compareDocumentPosition(themes) & Node.DOCUMENT_POSITION_FOLLOWING
          ),
        };
      });
      expect(order).toEqual({ coverBeforePath: true, pathBeforeThemes: true });
      await expect(page.getByTestId('theme-labels').getByRole('link').first()).toHaveAttribute(
        'href',
        '/temas/educacao'
      );

      // The step of this page is marked and is not a link to itself.
      const current = path.getByTestId('path-group').first().locator('[aria-current="step"]');
      await expect(current).toHaveCount(1);
      await expect(current).toContainText('Esta página');
      await expect(path.locator(`a[href="${route}"]`)).toHaveCount(0);

      // Nothing the menu already offers is repeated as a generic list.
      await expect(page.getByRole('heading', { name: 'Ver também' })).toHaveCount(0);
      await expect(path.getByTestId('path-incomplete')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }

  test('the initiative page shows every dated step once, in order, each linked to its page', async ({
    page,
  }) => {
    await mockProposalApi(page);
    const path = await openPath(page, INITIATIVE);

    await expect(steps(path)).toHaveText([
      /03\/11\/2025.*Petição que deu origem à iniciativa.*Petição n.º 45\/XVII\/1/,
      /12\/01\/2026.*70 dias depois do passo anterior.*Entrada na Assembleia da República.*Esta página/,
      // In the agenda of a plenary sitting with no vote recorded that day: shown.
      /18\/02\/2026.*Esteve na agenda de uma reunião plenária/,
      // The sitting of 20/02 is not repeated: the vote of that day already says it.
      /20\/02\/2026.*2 dias depois do passo anterior.*Votação: Aprovado.*Reunião n.º 41/,
      /10\/04\/2026.*Votação: Aprovado.*Reunião n.º 58/,
      /28\/04\/2026.*Publicação no Diário da Assembleia da República/,
      /04\/05\/2026.*Envio para promulgação/,
      /20\/05\/2026.*Promulgação/,
      /02\/06\/2026.*13 dias depois do passo anterior.*Publicação em Diário da República.*Lei n.º 31\/2026/,
    ]);
    // A past committee meeting is not a step, and no «next step» is drawn.
    await expect(path).not.toContainText('Audição em comissão');
    await expect(path).not.toContainText(/próximo passo|falta|segue-se/i);

    await expect(
      path.getByRole('link', { name: /^Petição que deu origem à iniciativa/ })
    ).toHaveAttribute('href', '/peticoes/9101');
    await expect(path.locator('a[href="/votacoes/V-9001"]').first()).toContainText(
      'Votação: Aprovado'
    );
    await expect(
      path.getByRole('link', { name: /^Publicação em Diário da República/ })
    ).toHaveAttribute('href', '/diplomas/9302');
    await expect(path.getByRole('link', { name: /^Ver no Diário da República/ })).toHaveAttribute(
      'href',
      'https://diariodarepublica.pt/dr/detalhe/lei/31-2026-example'
    );

    // The result of each vote in plain words, per parliamentary group, each group linked.
    const firstVote = steps(path).nth(3);
    await expect(firstVote).toContainText('A favor');
    await expect(firstVote).toContainText('Contra');
    await expect(firstVote).toContainText('Abstenção');
    await expect(firstVote.getByRole('link', { name: 'PSD', exact: true })).toHaveAttribute(
      'href',
      '/partidos/psd'
    );
    await expect(path).toContainText('Os votos são registados por grupo parlamentar');

    // What the decree file does not record is said, not guessed.
    await expect(path.getByTestId('decree-state')).toHaveText('Publicado como lei');
    await expect(path.getByTestId('decree-missing-steps')).toContainText('Referenda');
    // Source of the block.
    await expect(path.getByRole('link', { name: 'Iniciativas', exact: true })).toHaveAttribute(
      'href',
      'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx'
    );

    // Authors link to the page of each deputy.
    await expect(page.getByRole('link', { name: /Ana Exemplo/ })).toHaveAttribute(
      'href',
      /^\/deputado\/[0-9a-f-]{36}$/
    );
    // The sections the path replaced are gone.
    for (const name of ['Votações', 'Depois da votação', 'Deu origem a']) {
      await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0);
    }
  });

  test('a scheduled meeting is shown as scheduled, and an initiative with nothing else says so', async ({
    page,
  }) => {
    await mockProposalApi(page);
    let path = await openPath(page, '/initiatives/9003/details');
    await expect(steps(path)).toHaveText([
      /02\/03\/2026.*Entrada na Assembleia da República.*Esta página/,
      new RegExp(
        `${ptDate(FUTURE_DAY)}.*Agendada em comissão.*Data futura, como consta na agenda oficial`
      ),
    ]);
    await expect(path.getByRole('link', { name: /^Agendada em comissão/ })).toHaveAttribute(
      'href',
      '/agenda'
    );
    await expect(path.getByTestId('path-only-entry')).toHaveCount(0);

    path = await openPath(page, '/initiatives/9007/details');
    await expect(steps(path)).toHaveCount(1);
    await expect(path.getByTestId('path-only-entry')).toBeVisible();
    await expect(path.getByTestId('path-only-entry')).toContainText('entrada');
  });

  test('the vote page names its initiative, links it, and links each parliamentary group', async ({
    page,
  }) => {
    await mockProposalApi(page);
    const path = await openPath(page, VOTE);

    const facts = page.getByTestId('vote-cover-facts');
    await expect(facts).toContainText('Votação de Projeto de Lei n.º 101/XVII');
    await expect(facts.getByRole('link', { name: 'Projeto de Lei n.º 101/XVII' })).toHaveAttribute(
      'href',
      '/initiatives/9001/details'
    );
    await expect(
      path.getByRole('heading', { level: 3, name: 'Regime de apoio às bibliotecas escolares' })
    ).toBeVisible();
    await expect(path.locator('[aria-current="step"]')).toContainText('Votação: Aprovado');
    await expect(path.locator('[aria-current="step"]')).toContainText('Reunião n.º 41');
    // The other vote of the same initiative is a link.
    await expect(path.locator('a[href="/votacoes/V-9002"]').first()).toContainText(
      'Votação: Aprovado'
    );

    const sides = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Como votou cada grupo parlamentar' }) });
    for (const [acronym, slug] of [
      ['PS', 'ps'],
      ['PSD', 'psd'],
      ['L', 'l'],
      ['CH', 'ch'],
      ['IL', 'il'],
    ]) {
      await expect(
        sides.getByRole('link', { name: acronym as string, exact: true })
      ).toHaveAttribute('href', `/partidos/${slug}`);
    }
    await expect(page.getByRole('heading', { name: 'Dados da votação' })).toHaveCount(0);
  });

  test('a diploma of several initiatives groups the path by initiative, the first three open', async ({
    page,
  }) => {
    await mockProposalApi(page);
    const path = await openPath(page, DIPLOMA);

    // Five initiatives, in the order of the official record: three open, two behind a disclosure.
    const more = path.getByTestId('path-more-groups');
    await expect(path.getByTestId('path-group')).toHaveCount(5);
    await expect(more.getByTestId('path-group')).toHaveCount(2);
    await expect(path.locator('h3')).toHaveText([
      'Regime de apoio às bibliotecas escolares',
      'Reforço das bibliotecas municipais',
      'Horário alargado das bibliotecas públicas',
      'Rede de bibliotecas itinerantes',
      'Fundo de aquisição de livros escolares',
    ]);
    await expect(path).toContainText('As iniciativas estão pela ordem do registo oficial');
    await expect(more.getByTestId('path-group').first()).toBeHidden();

    // The disclosure opens by keyboard.
    const summary = more.locator('summary');
    await expect(summary).toHaveText('Ver o percurso de mais 2 iniciativas');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(more.getByTestId('path-group').first()).toBeVisible();
    await expect(
      more.getByRole('link', { name: /^Entrada na Assembleia da República/ }).first()
    ).toHaveAttribute('href', '/initiatives/9005/details');

    // In each group this diploma is the current step; a rejected vote is told the same plain way.
    await expect(path.locator('[aria-current="step"]')).toHaveCount(5);
    await expect(path.locator('a[href="/votacoes/V-9003"]').first()).toContainText(
      'Votação: Rejeitado'
    );

    // The dates and intervals of the diploma itself are kept, with their source.
    const dates = page.getByTestId('diploma-dates');
    await expect(dates).toContainText('Publicação em Diário da República');
    await expect(dates).toContainText('02/06/2026');
    await expect(page.getByRole('heading', { name: 'Dados do diploma' })).toBeVisible();
  });

  test('the petition page shows the path of what it gave rise to, then its own chronology', async ({
    page,
  }) => {
    await mockProposalApi(page);
    const path = await openPath(page, PETITION);

    await expect(steps(path).first()).toContainText('Petição que deu origem à iniciativa');
    await expect(steps(path).first()).toHaveAttribute('aria-current', 'step');
    await expect(
      path.getByRole('link', { name: /^Entrada na Assembleia da República/ })
    ).toHaveAttribute('href', '/initiatives/9001/details');
    await expect(page.getByTestId('petition-timeline').locator(':scope > li')).toHaveText([
      /03\/11\/2025.*Entrada na Assembleia da República/,
      /10\/11\/2025.*Baixa à comissão/,
      /24\/11\/2025.*Admitida em comissão/,
      /30\/01\/2026.*Arquivo em comissão/,
    ]);
    // The petitioner is never asked for, by the page or by the path.
    await expect(page.locator('body')).not.toContainText('Nome Não Mostrado');

    // A petition that gave rise to no initiative says so in one sentence.
    await page.goto('/peticoes/9102');
    await expect(page.getByTestId('proposal-path')).toContainText(
      'O registo oficial não liga esta petição a nenhuma iniciativa.'
    );
    await expect(page.getByTestId('path-steps')).toHaveCount(0);
  });

  test('a secondary request that fails leaves its steps out and says the path may be incomplete', async ({
    page,
  }) => {
    await mockProposalApi(page, { failing: ['agenda_events', 'decree_processes'] });
    await page.goto(INITIATIVE);
    const path = page.getByTestId('proposal-path');

    const note = path.getByTestId('path-incomplete');
    await expect(note).toHaveText(
      'Não foi possível carregar: agenda, passos do decreto. O percurso pode estar incompleto.',
      { timeout: 15_000 }
    );
    await expect(note).toHaveAttribute('role', 'status');
    // The page stands, with the steps of the requests that answered.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Regime de apoio às bibliotecas escolares'
    );
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(path.locator('a[href="/votacoes/V-9001"]')).toBeVisible();
    await expect(
      path.getByRole('link', { name: /^Publicação em Diário da República/ })
    ).toBeVisible();
    await expect(path).not.toContainText('Envio para promulgação');
    await expect(path).not.toContainText('Esteve na agenda');
    // Nothing is said about decrees when the request for them failed.
    await expect(path.getByTestId('path-no-decree')).toHaveCount(0);
  });

  for (const route of PAGES) {
    test(`${route} asks only for the records of its own proposal`, async ({ page }) => {
      const log = await mockProposalApi(page);
      await openPath(page, route);
      await page.waitForLoadState('networkidle');

      // Every request to a table of the path names the ids it wants: never a whole table.
      const byId =
        /(external_id|initiative_id|initiative_external_ids?|originated_initiative_external_ids|petition_id|or)=/;
      const pathTables = [
        'initiatives',
        'party_votes',
        'petitions',
        'petition_committee_steps',
        'agenda_events',
        'decree_processes',
        'diplomas',
        'diploma_initiatives',
        'theme_items',
      ];
      const asked = log.requests.filter((request) => pathTables.includes(request.table));
      expect(asked.length).toBeGreaterThan(0);
      for (const request of asked) {
        expect(decodeURIComponent(request.query), `${request.table} is asked by id`).toMatch(byId);
      }
      // No table is asked twice for the same thing, and the whole page stays small.
      const keys = log.requests.map((request) => `${request.table}${request.query}`);
      expect(new Set(keys).size).toBe(keys.length);
      expect(log.requests.length).toBeLessThanOrEqual(12);
      const bytes = log.requests.reduce((sum, request) => sum + request.bytes, 0);
      expect(bytes).toBeLessThan(20_000);
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no axe violations on the four pages in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await mockProposalApi(page);

      for (const route of PAGES) {
        const path = await openPath(page, route);
        const more = path.getByTestId('path-more-groups');
        if ((await more.count()) > 0) await more.locator('summary').click();

        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        expect(
          violations.map(
            ({ id, nodes }) => `${route} ${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
          )
        ).toEqual([]);
      }
    });
  }

  for (const route of PAGES) {
    test(`${route} fits a 390px phone at 200% text without horizontal overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await mockProposalApi(page);
      const path = await openPath(page, route);
      const more = path.getByTestId('path-more-groups');
      if ((await more.count()) > 0) await more.locator('summary').click();

      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('the path is reachable by keyboard, with a visible focus on its links', async ({ page }) => {
    await mockProposalApi(page);
    const path = await openPath(page, INITIATIVE);

    const link = path.getByRole('link', { name: /^Petição que deu origem à iniciativa/ });
    await link.focus();
    await expect(link).toBeFocused();
    const outline = await link.evaluate((el) => {
      const style = getComputedStyle(el);
      return style.outlineStyle !== 'none' || style.boxShadow !== 'none';
    });
    expect(outline).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/peticoes\/9101$/);
    await expect(page.getByTestId('proposal-path').locator('[aria-current="step"]')).toContainText(
      'Petição que deu origem à iniciativa'
    );
  });
});
