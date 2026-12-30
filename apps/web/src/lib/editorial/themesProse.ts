import { OTHER_THEME_TEXT } from '../share/previews.js';

/**
 * Prose of the «Temas» section of /metodologia, shared between the server HTML and
 * `themesMethodologyMarkdown()` (which appends the rule tables from `packages/shared`).
 * Kept in its own file so pages that import `services/themes` do not pull in `METHODOLOGY_MD`.
 */
export const THEMES_METHODOLOGY_PROSE = `## Temas

As páginas de [temas](/temas) juntam iniciativas, votações, diplomas, petições, perguntas ao Governo e reuniões da agenda por assunto. O tema de cada registo vem de uma regra fixa, igual para todos os partidos, aplicada por um programa. Ninguém escolhe à mão o tema de um registo e não é usado nenhum modelo de inteligência artificial.

**Primeiro, o sinal oficial.** Uma iniciativa recebe o tema da comissão parlamentar competente para a apreciar (uma comissão que só dá parecer não conta). Uma petição recebe o tema das comissões a que foi enviada. Uma pergunta recebe o tema do membro do Governo a quem foi dirigida; um secretário de Estado segue a regra da sua pasta.

**Depois, as palavras do título.** Cada tema tem uma lista curta de palavras e expressões. Se o título ou o assunto tiver uma delas, o registo recebe também esse tema. As palavras são procuradas inteiras, sem distinguir maiúsculas nem acentos: «renda» não encontra «rendas», por isso os plurais estão na lista.

**Comissões e ministérios com vários assuntos.** Quando uma comissão trata de mais de um tema (por exemplo, habitação e transportes), são as palavras do título que escolhem entre eles. Se o título não tiver nenhuma, aplica-se o tema indicado na tabela.

**O que herda o tema.** Uma votação tem os temas da iniciativa votada. Um diploma tem os temas das iniciativas que lhe deram origem, mais os que o seu título indicar. Uma reunião de comissão na agenda tem todos os temas dessa comissão e os das iniciativas que a agenda refere.

**Vários temas e nenhum tema.** Um registo pode ter mais de um tema e conta em cada um deles, por isso a soma dos temas é maior do que o total de registos. O Orçamento do Estado é enviado a todas as comissões e aparece em todos os temas com comissão. O que não recebe nenhum tema fica em «${OTHER_THEME_TEXT.name}», é contado e pode ser consultado.

**O que isto não mede.** O tema diz de que assunto trata um registo, não diz se é bom ou mau nem quem se preocupa mais com o assunto. Não há contagens por partido nas páginas de temas. A regra pode errar: um título pode usar uma palavra noutro sentido. A lista de palavras e as tabelas abaixo são a regra completa e estão no [código aberto](https://github.com/bcamarneiro/debaixo-dolho/blob/main/packages/shared/src/themes.ts).`;
