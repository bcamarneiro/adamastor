export interface CorrectionEntry {
  /** ISO date (YYYY-MM-DD) when the correction was applied. */
  date: string;
  /** Short plain-language title in European Portuguese. */
  title: string;
  /** What was wrong in the published data or presentation. */
  whatWasWrong: string;
  /** What changed to correct it. */
  whatChanged: string;
  /** Public link to the commit or pull request. */
  referenceUrl: string;
  /** Short human-readable reference label (e.g. "PR #377"). */
  referenceLabel: string;
}

const REPO = 'https://github.com/bcamarneiro/debaixo-dolho';

/**
 * Public errata log of verified fixes to data or figures that readers could have seen.
 * Add new entries as real public data issues are found and corrected.
 */
export const CORRECTIONS: readonly CorrectionEntry[] = [
  {
    date: '2026-12-29',
    title: 'Remoção das letras de avaliação (A a F) e das listas ordenadas por atividade',
    whatWasWrong:
      'Cada deputado aparecia com uma letra de A a F, um índice composto e uma posição numa lista ordenada. A média usada no cálculo incluía pessoas fora de funções e o número de intervenções era uma divisão igualitária do total do partido, não uma contagem individual.',
    whatChanged:
      'Retirámos a letra, o índice composto e as listas ordenadas. O site passou a mostrar cada indicador em separado (presenças em plenário e iniciativas) com a fonte ao lado, e a lista de deputados passou a ser alfabética.',
    referenceUrl: `${REPO}/pull/375`,
    referenceLabel: 'PR #375',
  },
  {
    date: '2026-12-29',
    title: 'Vinte reuniões plenárias da XVII Legislatura gravadas como XVI',
    whatWasWrong:
      'Vinte reuniões plenárias realizadas entre 30 de setembro e 18 de dezembro de 2025 ficaram guardadas com o valor por omissão da legislatura anterior (XVI) e ficavam de fora das contas de presenças da XVII Legislatura.',
    whatChanged:
      'Reclassificámos essas 20 reuniões para a XVII Legislatura e recalculámos as presenças em plenário.',
    referenceUrl: `${REPO}/pull/377`,
    referenceLabel: 'PR #377',
  },
  {
    date: '2026-12-29',
    title: 'Totais de partidos e círculos identificados como assinaturas',
    whatWasWrong:
      'Os totais mostrados nas páginas de partidos e círculos somavam as iniciativas de cada deputado, contando várias vezes a mesma proposta assinada em conjunto, mas tinham o rótulo «iniciativas».',
    whatChanged:
      'Passámos a designar esses totais por «assinaturas» e acrescentámos uma nota junto às listas a explicar o que é contado.',
    referenceUrl: `${REPO}/commit/b888269857a79f7405f644e409bf6701feef7038`,
    referenceLabel: 'commit b888269',
  },
  {
    date: '2026-12-29',
    title: 'Recusa de ficheiros incompletos de iniciativas antes da gravação',
    whatWasWrong:
      'Nos dias 26 e 27 de dezembro de 2026, o Parlamento devolveu 344 iniciativas em vez de 2508 e a sincronização sobrescreveu as contagens de propostas dos deputados com esse ficheiro truncado.',
    whatChanged:
      'Introduzimos uma verificação que trava a sincronização quando o ficheiro de iniciativas chega com uma queda abrupta face ao número já guardado.',
    referenceUrl: `${REPO}/pull/367`,
    referenceLabel: 'PR #367',
  },
  {
    date: '2026-12-06',
    title: 'Recálculo automático de presenças bloqueado por erro de SQL',
    whatWasWrong:
      'Um erro na instrução SQL de recálculo bloqueava a atualização automática das presenças desde 30 de dezembro de 2025, deixando deputados entrados em funções a 29 de dezembro de 2025 com 0 % de presença.',
    whatChanged:
      'Corrigimos a instrução SQL de recálculo e voltámos a calcular as presenças em plenário de todos os deputados.',
    referenceUrl: `${REPO}/commit/d31f45356b10a92036d3eb610ba04298abefc611`,
    referenceLabel: 'commit d31f453',
  },
  {
    date: '2026-12-05',
    title: 'Missão parlamentar passa a contar como presença em plenário',
    whatWasWrong:
      'As ausências em «missão parlamentar» (trabalho em nome da Assembleia fora do plenário) não contavam como presença na taxa de presenças em plenário.',
    whatChanged:
      'Passámos a contar a missão parlamentar como presença e recalculámos as estatísticas (125 deputados mudaram; a média passou de 91,5 % para 94,6 %).',
    referenceUrl: `${REPO}/commit/b004618648037f5c29f546380507f3b4269a61a9`,
    referenceLabel: 'commit b004618',
  },
  {
    date: '2026-12-05',
    title: 'Reclassificação das ausências em missão parlamentar já guardadas',
    whatWasWrong:
      'Registos de «Ausência em Missão Parlamentar (AMP)» recolhidos antes da correção do classificador tinham ficado marcados como falta injustificada.',
    whatChanged:
      'Reclassificámos na base de dados todos os registos anteriores de missão parlamentar para falta justificada.',
    referenceUrl: `${REPO}/commit/8b9c49e788b5a1aecd2dc2b07b426b836b7b8230`,
    referenceLabel: 'commit 8b9c49e',
  },
];

/** Sort corrections newest first without mutating the source array. */
export function sortCorrectionsNewestFirst(entries: readonly CorrectionEntry[]): CorrectionEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}
