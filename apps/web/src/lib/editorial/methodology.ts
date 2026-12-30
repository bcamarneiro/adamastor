/** Single source for /metodologia, shared by MethodologyPage and the server HTML. */
export const METHODOLOGY_MD = `O Debaixo d'Olho mostra factos sobre a atividade de cada deputado, um de cada vez e com a fonte ao lado. Não dá notas, não soma os números num só valor e não ordena deputados do melhor para o pior.

Esta página explica o que é cada indicador, de onde vem e o que não mede.

## Os indicadores

### Presenças em plenário

**O que é:** a percentagem de reuniões plenárias em que o deputado esteve presente ou em missão parlamentar, e o número de reuniões que entram na conta (por exemplo, «presente ou em missão parlamentar em 46 de 50»). A missão parlamentar é trabalho em nome da Assembleia fora do plenário, e por isso conta como presença.

**De onde vem:** dos registos de presenças publicados em parlamento.pt para cada reunião plenária.

**O que não mede:** o trabalho nas comissões, as reuniões fora do plenário e o motivo das faltas. A percentagem não diz porque é que um deputado faltou.

Quando não há registos para um deputado, o site escreve **«sem dados»**. Nunca mostra 0\u00A0% nesse caso, porque não saber não é o mesmo que faltar sempre.

### Iniciativas

**O que é:** o número de iniciativas legislativas (projetos de lei, projetos de resolução e outras) em que o deputado é autor ou coautor na legislatura atual.

**De onde vem:** dos dados abertos das iniciativas publicados pelo Parlamento.

**O que não mede:** a qualidade, a importância ou o resultado de cada iniciativa. Uma iniciativa assinada por vinte deputados conta uma vez para cada um deles. Por isso, o total de um partido ou de um círculo é a soma das contagens dos seus deputados e pode contar a mesma iniciativa mais de uma vez.

### Votações do partido

**O que é:** quantas vezes o grupo parlamentar do deputado votou a favor, contra ou se absteve nas votações registadas.

**De onde vem:** dos resultados das votações publicados pelo Parlamento, que indicam o sentido de voto de cada grupo parlamentar.

**O que não mede:** o voto individual do deputado. O voto de cada pessoa só é público nas votações nominais, que são raras.

### Registo biográfico: profissão, cargos e órgãos

**O que é:** a informação pública declarada por cada deputado no ficheiro de dados abertos do Registo Biográfico — atividade profissional e cargos ou funções (atuais ou anteriores) — juntamente com as comissões, grupos de trabalho e subcomissões parlamentares que integra na legislatura atual.

**Relação com o Registo de Interesses e enquadramento legal:** o registo de interesses dos deputados está previsto na **Lei n.º 52/2019, de 31 de julho** (regime do exercício de funções por titulares de cargos políticos e altos cargos públicos) e no **Estatuto dos Deputados** (**Lei n.º 7/93, de 1 de março**, na sua redação atual). Na XVII Legislatura, a Assembleia da República não publica um ficheiro autónomo de dados abertos de registo de interesses; a declaração de interesses não está incluída nestes dados abertos e é consultável através da [página do Registo de Interesses do Parlamento](https://www.parlamento.pt/RegistoInteresses/Paginas/deputados-e-membrosgoverno.aspx) e da [Entidade para a Transparência](https://entidadetransparencia.pt/).

**De onde vem e o que lemos:** esta secção lê exclusivamente os seguintes campos do ficheiro oficial de dados abertos do [Registo Biográfico](https://www.parlamento.pt/Cidadania/Paginas/DARegistoBiografico.aspx) da XVII Legislatura:

- identificador de cadastro do deputado;
- atividade profissional declarada (\`CadProfissao\`);
- cargos e funções declarados (\`CadCargosFuncoes\`), com a indicação oficial de atuais ou anteriores;
- participação em comissões, grupos de trabalho e subcomissões na legislatura atual (\`CadActividadeOrgaos\`), com a condição de membro (efetivo ou suplente) e o cargo ocupado no órgão, quando existe.

Os textos livres são mostrados tal como declarados (com remoção automática de sequências de nove ou mais dígitos, endereços de correio eletrónico e endereços web que possam surgir no texto) e podem estar desatualizados. Quando o deputado não consta do ficheiro publicado, escrevemos **«Sem dados»**; quando consta mas não declarou nada num grupo, escrevemos **«Nada declarado neste campo»**.

**O que esta importação não lê nem inclui:**

- Campos pessoais e familiares do ficheiro (data de nascimento, sexo, estado civil, nome de cônjuge ou familiares, morada e contactos) não são lidos por esta importação e são descartados em memória antes de o ficheiro ser gravado ou arquivado.
- A declaração de interesses propriamente dita e outros elementos da Declaração Única (como rendimentos ou património), que não fazem parte dos dados abertos do Registo Biográfico.
- Contagens por grupo, somas ou comparações entre deputados ou partidos, alertas ou juízos de valor. Cabe a quem lê consultar o registo oficial e tirar as suas próprias conclusões.

## O que o site não mostra

- **Intervenções por deputado.** O Parlamento só publica o total de intervenções em debates por partido. Dividir esse total em partes iguais pelos deputados seria uma estimativa, não uma contagem. O total aparece apenas ao nível do partido.
- **Perguntas ao Governo.** Ainda não temos estes dados, por isso o indicador não aparece.
- **Trabalho em comissões, trabalho no círculo e negociações.** Não estão nos dados que recolhemos.

## Partidos e círculos eleitorais

Para cada partido e cada círculo eleitoral mostramos o número de deputados em funções, o total de iniciativas e, quando existe, a média das presenças em plenário dos seus deputados. Quem não tem registos de presenças fica fora dessa média.

Os partidos aparecem por número de deputados e, em caso de igualdade, por ordem alfabética. Os círculos eleitorais aparecem por ordem alfabética. No mapa, a cor indica apenas o número de deputados de cada círculo.

As comparações entre dois partidos ou dois círculos põem os mesmos números lado a lado. Não há vencedor.

## A lista de deputados

A [lista](/lista) tem todos os deputados em funções, por ordem alfabética. Podes filtrar por partido e por círculo e, se quiseres, ordenar por nome, por presenças ou por iniciativas. A ordem é uma escolha de quem lê, não uma classificação do site.

Só entram deputados em funções. Quem está suspenso, foi substituído ou deixou o mandato não aparece.

## A nota de A a F que existia antes

Até dezembro de 2026, o site mostrava uma nota de A a F e uma pontuação para cada deputado, e ordenava os deputados por essa pontuação. Retirámos as três coisas por duas razões: a média usada no cálculo incluía pessoas que não eram deputados em funções, e as intervenções eram estimativas (o total do partido a dividir pelos seus deputados). Um número assim não se consegue defender, por isso passámos a mostrar cada indicador em separado, com a sua fonte.

## Fontes de dados

Todos os dados vêm de fontes públicas oficiais:

| Fonte | Dados |
|-------|-------|
| **Dados abertos do Parlamento** | Deputados, partidos, círculos eleitorais, iniciativas, votações, registo biográfico (cargos declarados, atividade profissional e comissões) |
| **parlamento.pt** | Registos de presenças nas reuniões plenárias, biografias |

Os dados são atualizados **diariamente** por um processo automático que consulta as fontes oficiais e volta a contar as presenças e as iniciativas.

Podes consultar a data de atualização de cada conjunto, o que ainda falta nos registos, o registo público de correções e descarregar todas as tabelas em CSV na página [Estado dos dados](/dados).

Para programadores e assistentes de IA, o site tem um [resumo para modelos de linguagem](/llms.txt) e um servidor MCP só de leitura, descritos na mesma página.

## Código aberto

O código que recolhe e conta estes dados está no nosso repositório GitHub:

- [Recolha e tratamento dos dados](https://github.com/bcamarneiro/debaixo-dolho/tree/main/apps/watcher)

Qualquer pessoa pode verificar como se chega a cada número. Se encontrares um erro, [diz-nos](/contribuir).

---

*Última atualização: dezembro de 2026*`;

export const METHODOLOGY_THEMES_MARKER = '## O que o site não mostra';

/** Inserts the themes section right before «O que o site não mostra», as MethodologyPage does. */
export function assembleMethodologyMarkdown(themesSection: string): string {
  return METHODOLOGY_MD.includes(METHODOLOGY_THEMES_MARKER)
    ? METHODOLOGY_MD.replace(
        METHODOLOGY_THEMES_MARKER,
        `${themesSection}\n\n---\n\n${METHODOLOGY_THEMES_MARKER}`
      )
    : `${METHODOLOGY_MD}\n\n---\n\n${themesSection}`;
}
