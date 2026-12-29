import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

interface MockPartyVote {
  initiative_id: string;
  session_number: number;
  voted_at: string;
  result: 'approved' | 'rejected';
  is_unanimous: boolean;
  parties_favor: string[];
  parties_against: string[];
  parties_abstain: string[];
  initiatives: {
    external_id: string;
    number: string;
    type: string;
    title: string;
  };
}

function buildMockVotes(): MockPartyVote[] {
  const validTitles = [
    'Reforça o acesso a consultas de saúde mental nos centros de saúde',
    'Cria um passe ferroviário regional para ligações intermunicipais',
    'Altera o regime de arrendamento acessível para jovens',
    'Estabelece medidas de proteção da floresta autóctone contra incêndios',
    'Prevê apoio à eficiência energética em habitações permanentes',
    'Atualiza o regime jurídico das bolsas de estudo no ensino superior',
    'Determina a publicação mensal dos tempos de espera nos hospitais públicos',
    'Reforça a fiscalização da qualidade da água nas bacias hidrográficas',
    'Simplifica o licenciamento de pequenas unidades de produção solar',
    'Promove a conservação da rede de arquivos municipais',
  ];

  const validVotes: MockPartyVote[] = validTitles.map((title, index) => {
    const day = String(20 - index).padStart(2, '0');
    const approved = index % 2 === 0;
    return {
      initiative_id: `mock-init-${index + 1}`,
      session_number: 50 - index,
      voted_at: `2026-06-${day}`,
      result: approved ? 'approved' : 'rejected',
      is_unanimous: false,
      parties_favor: approved ? ['PSD', 'CDS-PP', 'IL'] : ['BE', 'PCP', 'L'],
      parties_against: approved ? ['PS', 'BE', 'PCP'] : ['PSD', 'CDS-PP', 'CH', 'IL'],
      parties_abstain: approved ? ['CH', 'L', 'PAN'] : ['PS', 'PAN'],
      initiatives: {
        external_id: String(90001 + index),
        number: `${101 + index}/XVII/1`,
        type: index % 3 === 0 ? 'Projeto de Lei' : 'Projeto de Resolução',
        title,
      },
    };
  });

  // Should be filtered out by the stated selection rule (unanimous / no party breakdown).
  const excludedVotes: MockPartyVote[] = [
    {
      initiative_id: 'mock-unanimous',
      session_number: 60,
      voted_at: '2026-06-28',
      result: 'approved',
      is_unanimous: true,
      parties_favor: ['PSD', 'PS', 'CH', 'IL', 'BE', 'PCP', 'L', 'CDS-PP', 'PAN'],
      parties_against: [],
      parties_abstain: [],
      initiatives: {
        external_id: '99901',
        number: '1/XVII/1',
        type: 'Voto',
        title: 'Voto de saudação unânime que deve ficar de fora',
      },
    },
    {
      initiative_id: 'mock-no-parties',
      session_number: 59,
      voted_at: '2026-06-27',
      result: 'approved',
      is_unanimous: false,
      parties_favor: [],
      parties_against: [],
      parties_abstain: [],
      initiatives: {
        external_id: '99902',
        number: '2/XVII/1',
        type: 'Projeto de Lei',
        title: 'Proposta sem registo de partidos que deve ficar de fora',
      },
    },
  ];

  return [...excludedVotes, ...validVotes];
}

async function mockSupabase(page: Page) {
  const requests: string[] = [];
  const votes = buildMockVotes();

  await page.route('**/rest/v1/**', async (route) => {
    const request = route.request();
    const url = request.url();
    requests.push(`${url} ${request.postData() ?? ''}`);

    if (url.includes('/rest/v1/sync_state')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ last_synced_at: new Date().toISOString() }]),
      });
      return;
    }

    if (url.includes('/rest/v1/party_votes')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(votes),
      });
      return;
    }

    if (url.includes('/rest/v1/parties')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ acronym: 'PS' }, { acronym: 'PSD' }]),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  return { requests, votes };
}

/** Moves keyboard focus with Tab until `target` is focused, then presses Enter. */
async function tabToAndActivate(page: Page, target: Locator, maxTabs = 40) {
  for (let step = 0; step < maxTabs; step++) {
    const isFocused = await target.evaluate((el) => el === document.activeElement);
    if (isFocused) {
      await page.keyboard.press('Enter');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error('Could not reach target control using Tab within step limit');
}

async function expectNoPartyLeakInMain(page: Page) {
  const html = await page.getByRole('main').innerHTML();
  for (const leaked of ['Aprovado', 'Rejeitado', 'PSD', 'CDS-PP', 'PCP', 'PAN']) {
    expect(html).not.toContain(leaked);
  }
  await expect(page.getByRole('heading', { name: 'Como votou o Parlamento' })).toHaveCount(0);
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('E tu, como votavas?', () => {
  test('completes the full flow from the keyboard without leaking party votes before answering', async ({
    page,
  }) => {
    const { requests } = await mockSupabase(page);
    await page.goto('/como-votavas');

    // Disclaimer and neutral selection rule are printed on the page.
    await expect(
      page.getByText(/Isto não é uma ferramenta de aconselhamento de voto/)
    ).toBeVisible();
    await expect(page.getByText(/deixando de fora as votações unânimes/)).toBeVisible();

    // First valid proposal (unanimous and incomplete rows excluded by rule).
    const firstTitle = 'Reforça o acesso a consultas de saúde mental nos centros de saúde';
    await expect(page.getByText('Proposta 1 de 10')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: firstTitle })).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Ver texto oficial no parlamento\.pt/ })
    ).toHaveAttribute('href', /BID=90001/);

    // No party positions or results in the DOM before answering.
    await expectNoPartyLeakInMain(page);
    const requestsBeforeVoting = requests.length;

    // Answer proposal 1 via keyboard: "A favor".
    await tabToAndActivate(page, page.getByRole('button', { name: 'A favor' }));

    // Focus moves to the revealed result heading and VoteOutcome renders.
    const revealHeading = page.getByRole('heading', {
      level: 3,
      name: 'Como votou o Parlamento',
    });
    await expect(revealHeading).toBeVisible();
    await expect(revealHeading).toBeFocused();
    await expect(page.getByText('Aprovado')).toBeVisible();
    await expect(page.getByText('PSD, CDS-PP, IL')).toBeVisible();

    // Advance to proposal 2 via keyboard.
    await tabToAndActivate(page, page.getByRole('button', { name: 'Próxima proposta' }));
    const secondTitle = 'Cria um passe ferroviário regional para ligações intermunicipais';
    const secondHeading = page.getByRole('heading', { level: 2, name: secondTitle });
    await expect(secondHeading).toBeVisible();
    await expect(secondHeading).toBeFocused();
    await expectNoPartyLeakInMain(page);

    // Skip proposal 2 via keyboard: moves straight to proposal 3 without revealing proposal 2.
    await tabToAndActivate(page, page.getByRole('button', { name: 'Saltar' }));
    const thirdTitle = 'Altera o regime de arrendamento acessível para jovens';
    const thirdHeading = page.getByRole('heading', { level: 2, name: thirdTitle });
    await expect(thirdHeading).toBeVisible();
    await expect(thirdHeading).toBeFocused();
    await expectNoPartyLeakInMain(page);

    // Answer proposal 3 via keyboard: "Contra".
    await tabToAndActivate(page, page.getByRole('button', { name: 'Contra' }));
    await expect(revealHeading).toBeVisible();
    await expect(revealHeading).toBeFocused();

    // Stop early and open the summary via keyboard.
    await tabToAndActivate(page, page.getByRole('button', { name: 'Parar e ver resumo' }));
    const summaryHeading = page.getByRole('heading', { level: 2, name: 'As tuas respostas' });
    await expect(summaryHeading).toBeVisible();
    await expect(summaryHeading).toBeFocused();

    // Summary lists ONLY the 2 answered proposals beside VoteOutcome, never the skipped one.
    await expect(page.getByRole('heading', { level: 3, name: firstTitle })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: thirdTitle })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: secondTitle })).toHaveCount(0);

    // No score, percentage, closest party, or voting-advice suggestion.
    const mainText = await page.getByRole('main').innerText();
    expect(mainText).not.toMatch(/%|afinidade|compatibilidade|mais pr[oó]ximo|ranking|pontuaç/i);

    // Answers stay in this browser only: answering and viewing summary send zero requests.
    expect(requests.slice(requestsBeforeVoting)).toEqual([]);

    // Reloading preserves saved progress in this browser (resumes at proposal 4).
    await page.reload();
    await expect(page.getByText('Proposta 4 de 10')).toBeVisible();
    await expect(page.getByText('2 respondidas')).toBeVisible();
    await expectNoPartyLeakInMain(page);

    // Erase answers via keyboard: clears localStorage and returns to proposal 1.
    await tabToAndActivate(page, page.getByRole('button', { name: 'Apagar as minhas respostas' }));
    await expect(page.getByText('As tuas respostas foram apagadas deste navegador.')).toBeVisible();
    await expect(page.getByText('Proposta 1 de 10')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: firstTitle })).toBeFocused();
    await expectNoPartyLeakInMain(page);

    const storedAfterErase = await page.evaluate(() => localStorage.getItem('dolho:como-votavas'));
    expect(storedAfterErase).toBeNull();
  });

  test('reaches the summary automatically after answering or skipping all ten proposals via keyboard', async ({
    page,
  }) => {
    await mockSupabase(page);
    await page.goto('/como-votavas');

    for (let index = 0; index < 10; index++) {
      await expect(page.getByText(`Proposta ${index + 1} de 10`)).toBeVisible();
      if (index % 3 === 2) {
        await tabToAndActivate(page, page.getByRole('button', { name: 'Saltar' }));
      } else {
        const choice = index % 2 === 0 ? 'A favor' : 'Abstenção';
        await tabToAndActivate(page, page.getByRole('button', { name: choice }));
        const nextLabel = index === 9 ? 'Ver o resumo das respostas' : 'Próxima proposta';
        await tabToAndActivate(page, page.getByRole('button', { name: nextLabel }));
      }
    }

    const summaryHeading = page.getByRole('heading', { level: 2, name: 'As tuas respostas' });
    await expect(summaryHeading).toBeVisible();
    await expect(summaryHeading).toBeFocused();
    await expect(page.getByText(/Respondeste a 7 de 10 propostas/)).toBeVisible();
    await expect(page.locator('main article')).toHaveCount(7);
  });

  test('is linked from both the front page and the votes page', async ({ page }) => {
    await mockSupabase(page);

    await page.goto('/');
    await page
      .getByRole('link', { name: /E tu, como votavas\?/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/como-votavas$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'E tu, como votavas?' })
    ).toBeVisible();

    await page.goto('/votacoes');
    await page.getByRole('link', { name: 'E tu, como votavas?' }).first().click();
    await expect(page).toHaveURL(/\/como-votavas$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'E tu, como votavas?' })
    ).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`meets WCAG 2.2 AA in ${colorScheme} mode across voting, revealed, and summary states`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await mockSupabase(page);
      await page.goto('/como-votavas');
      await expect(page.getByText('Proposta 1 de 10')).toBeVisible();
      await expectNoViolations(page);

      await page.getByRole('button', { name: 'A favor' }).click();
      await expect(page.getByRole('heading', { name: 'Como votou o Parlamento' })).toBeVisible();
      await expectNoViolations(page);

      await page.getByRole('button', { name: 'Parar e ver resumo' }).click();
      await expect(page.getByRole('heading', { name: 'As tuas respostas' })).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test('fits a 390px phone at 200% text size without overflow in every state', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockSupabase(page);
    await page.goto('/como-votavas');
    await expect(page.getByText('Proposta 1 de 10')).toBeVisible();
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(200);

    const checkNoOverflow = async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    };

    await checkNoOverflow();

    await page.getByRole('button', { name: 'A favor' }).click();
    await expect(page.getByRole('heading', { name: 'Como votou o Parlamento' })).toBeVisible();
    await checkNoOverflow();

    await page.getByRole('button', { name: 'Parar e ver resumo' }).click();
    await expect(page.getByRole('heading', { name: 'As tuas respostas' })).toBeVisible();
    await checkNoOverflow();
  });
});
