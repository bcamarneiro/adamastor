import { describe, expect, it } from 'bun:test';
import samplePeticoes from './__fixtures__/peticoes-sample.json';
import {
  normalizeDate,
  normalizeParliamentUrl,
  normalizePetition,
  type ParliamentPeticao,
  parseSignatureCount,
  stripBom,
  toArray,
} from './petitions-helpers.js';

const fixture = samplePeticoes as unknown as ParliamentPeticao[];
const byId = (id: string) => {
  const found = fixture.find((p) => String(p.PetId) === id);
  if (!found) throw new Error(`Fixture missing PetId ${id}`);
  return found;
};

describe('petitions helpers — primitives', () => {
  it('strips UTF-8 BOM before JSON parsing', () => {
    const withBom = `\uFEFF${JSON.stringify([{ PetId: '1' }])}`;
    expect(JSON.parse(stripBom(withBom))).toEqual([{ PetId: '1' }]);
  });

  it('normalizes null, single object, and array inputs with toArray', () => {
    expect(toArray(null)).toEqual([]);
    expect(toArray(undefined)).toEqual([]);
    expect(toArray({ IdComissao: '1' })).toEqual([{ IdComissao: '1' }]);
    expect(toArray([{ IdComissao: '1' }, { IdComissao: '2' }])).toHaveLength(2);
  });

  it('parses signature counts without turning missing values into zero', () => {
    expect(parseSignatureCount('199 921')).toBe(199921);
    expect(parseSignatureCount('169')).toBe(169);
    expect(parseSignatureCount(0)).toBe(0);
    expect(parseSignatureCount(null)).toBeNull();
    expect(parseSignatureCount(undefined)).toBeNull();
    expect(parseSignatureCount('')).toBeNull();
    expect(parseSignatureCount('desconhecido')).toBeNull();
  });

  it('normalizes dates and rejects invalid values', () => {
    expect(normalizeDate('2026-04-21')).toBe('2026-04-21');
    expect(normalizeDate('2026-04-21T10:00:00')).toBe('2026-04-21');
    expect(normalizeDate('')).toBeNull();
    expect(normalizeDate(null)).toBeNull();
    expect(normalizeDate('not-a-date')).toBeNull();
  });

  it('upgrades app.parlamento.pt links to HTTPS and rejects non-HTTP schemes', () => {
    expect(normalizeParliamentUrl('http://app.parlamento.pt/webutils/docs/doc.pdf?a=1')).toBe(
      'https://app.parlamento.pt/webutils/docs/doc.pdf?a=1'
    );
    expect(normalizeParliamentUrl('https://youtu.be/example')).toBe('https://youtu.be/example');
    expect(normalizeParliamentUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeParliamentUrl(null)).toBeNull();
  });
});

describe('normalizePetition — real XVII fixture cases', () => {
  it('handles a petition awaiting admissibility redistributed across two committees', () => {
    const { petition, committeeSteps } = normalizePetition(byId('44365'));

    expect(petition.external_id).toBe('44365');
    expect(petition.number).toBe('126');
    expect(petition.legislature).toBe(17);
    expect(petition.legislature_roman).toBe('XVII');
    expect(petition.status).toBe('Aguarda deliberação sobre a sua admissibilidade');
    expect(petition.entered_at).toBe('2026-01-26');
    expect(petition.signatures).toBe(12);
    expect(petition.initial_signatures).toBeNull();
    // First committee archived on redistribution; second committee is still open.
    expect(petition.archived_at).toBeNull();
    expect(petition.text_url).toMatch(/^https:\/\/app\.parlamento\.pt\/webutils\/docs\/doc\.pdf/);

    expect(committeeSteps).toHaveLength(2);
    expect(committeeSteps[0]?.step_order).toBe(0);
    expect(committeeSteps[0]?.archived_at).toBe('2026-04-14');
    expect(committeeSteps[1]?.step_order).toBe(1);
    expect(committeeSteps[1]?.committee_name).toBe(
      'Comissão de Orçamento, Finanças e Administração Pública'
    );
    expect(committeeSteps[1]?.archived_at).toBeNull();
  });

  it('handles a petition under appraisal in committee with observations', () => {
    const { petition, committeeSteps } = normalizePetition(byId('34255'));

    expect(petition.status).toBe('Em apreciação');
    expect(petition.signatures).toBe(25008);
    expect(petition.archived_at).toBeNull();
    expect(petition.observations).toContain('ADSE');

    expect(committeeSteps).toHaveLength(1);
    expect(committeeSteps[0]?.referred_at).toBe('2025-07-24');
    expect(committeeSteps[0]?.admitted_at).toBe('2025-09-24');
    // Empty placeholder DadosRelatorioFinal with all nulls is omitted
    expect(committeeSteps[0]?.final_reports).toEqual([]);
  });

  it('handles a petition with a committee hearing', () => {
    const { petition, committeeSteps } = normalizePetition(byId('34257'));

    expect(petition.status).toBe('Em apreciação');
    expect(petition.signatures).toBe(1588);
    // Prefers "Texto final" document over earlier "Anexos"
    expect(petition.text_url).toContain('dbf8f11d-2fd1-4f13-bc0d-a69e12a265a2.pdf');

    expect(committeeSteps[0]?.hearings).toEqual([
      {
        id: '159649',
        date: '2025-12-09',
        title: 'Audição em 2025-12-09 com Associação C',
        entities: null,
        type: null,
      },
    ]);
  });

  it('handles a petition debated in plenary that originated initiatives', () => {
    const { petition, committeeSteps } = normalizePetition(byId('34251'));

    expect(petition.status).toBe('Concluída');
    expect(petition.signatures).toBe(23349);
    expect(petition.debate_at).toBe('2026-12-18');
    expect(petition.archived_at).toBe('2026-04-21');
    expect(petition.originated_initiative_external_ids).toEqual([
      '377432',
      '377475',
      '377476',
      '377485',
      '377491',
      '377493',
      '377486',
    ]);

    expect(committeeSteps[0]?.sent_to_par_at).toBe('2026-04-22');
    expect(committeeSteps[0]?.hearings).toHaveLength(1);
    expect(committeeSteps[0]?.final_reports).toHaveLength(1);
    expect(committeeSteps[0]?.final_reports[0]?.date).toBe('2026-04-21');
    expect(committeeSteps[0]?.final_reports[0]?.url).toMatch(/^https:\/\/app\.parlamento\.pt\//);
  });

  it('handles an archived petition with a voted final report and links', () => {
    const { petition, committeeSteps } = normalizePetition(byId('34220'));

    expect(petition.number).toBe('1');
    expect(petition.status).toBe('Concluída');
    expect(petition.archived_at).toBe('2025-09-10');
    expect(petition.links).toEqual([
      {
        title: 'Video da Petição',
        date: '2025-07-03',
        url: 'https://youtu.be/3UAXGGzpHUg',
      },
    ]);

    expect(committeeSteps[0]?.final_reports).toHaveLength(1);
    expect(committeeSteps[0]?.final_reports[0]).toMatchObject({
      date: '2025-09-10',
      vote_date: '2025-09-10',
      result: 'Aprovado',
      unanimous: true,
      title: 'Relatório',
    });
  });

  it('handles a withdrawn petition', () => {
    const { petition, committeeSteps } = normalizePetition(byId('44420'));

    expect(petition.status).toBe('Retirada a pedido do Peticionário');
    expect(petition.signatures).toBe(199);
    expect(petition.archived_at).toBe('2026-09-23');
    expect(committeeSteps[0]?.admitted_at).toBe('2026-06-24');
  });

  it('handles a concluded petition with a single originated initiative', () => {
    const { petition, committeeSteps } = normalizePetition(byId('34298'));

    expect(petition.originated_initiative_external_ids).toEqual(['315160']);
    expect(committeeSteps[0]?.hearings).toHaveLength(1);
    expect(committeeSteps[0]?.final_reports[0]?.result).toBe('Aprovado');
  });
});

describe('normalizePetition — defensive shapes and idempotency', () => {
  it('handles single-object-instead-of-array fields and missing signatures', () => {
    const quirky: ParliamentPeticao = {
      PetId: 99999,
      PetNr: '999',
      PetLeg: 'XVII',
      PetAssunto: 'Assunto de teste',
      PetAutor: null,
      PetDataEntrada: '2026-05-01',
      PetNrAssinaturas: null,
      PetNrAssinaturasInicial: '42',
      PetSituacao: 'Em apreciação',
      PetUrlTexto: 'http://app.parlamento.pt/webutils/docs/doc.pdf?direct=1',
      DataDebate: null,
      Iniciativasoriginadas: '555001',
      DadosComissao: {
        IdComissao: 8447,
        Nome: 'Comissão Exemplo',
        Numero: 1,
        DataBaixaComissao: '2026-05-03',
        Audicoes: {
          id: '1',
          data: '2026-06-01',
          titulo: 'Audição única',
        },
        DadosRelatorioFinal: {
          data: '2026-06-15',
          votacao: { resultado: 'Aprovado', unanime: 'N' },
        },
      },
      Documentos: {
        TipoDocumento: 'Texto final',
        TituloDocumento: 'Texto',
        URL: 'http://app.parlamento.pt/webutils/docs/doc.pdf?fallback=1',
      },
    };

    const first = normalizePetition(quirky);
    const second = normalizePetition(quirky);

    expect(first).toEqual(second);
    expect(first.petition.signatures).toBeNull();
    expect(first.petition.initial_signatures).toBe(42);
    expect(first.petition.text_url).toBe(
      'https://app.parlamento.pt/webutils/docs/doc.pdf?direct=1'
    );
    expect(first.petition.originated_initiative_external_ids).toEqual(['555001']);
    expect(first.committeeSteps).toHaveLength(1);
    expect(first.committeeSteps[0]?.hearings).toHaveLength(1);
    expect(first.committeeSteps[0]?.final_reports).toHaveLength(1);
    expect(first.committeeSteps[0]?.final_reports[0]?.unanimous).toBe(false);
  });
});
