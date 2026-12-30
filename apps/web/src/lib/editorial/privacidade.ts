/** Single source for /privacidade, shared by PrivacidadePage and the server HTML. */
export const PRIVACIDADE_MD = `**Última atualização:** 30 de dezembro de 2026

---

## Compromisso com a privacidade

O **Debaixo d'Olho** respeita a privacidade dos seus utilizadores. Esta política explica que informação recolhemos, como a utilizamos, e quais os teus direitos.

---

## Informação que recolhemos

### Dados de navegação

Quando visitas o nosso site, recolhemos automaticamente:

- **Endereço IP**, que serve para contar visitantes e não fica guardado nas estatísticas
- **Tipo de navegador** e sistema operativo
- **Páginas visitadas** e tempo de permanência
- **Fonte de referência** (de onde vieste)

Estes dados são recolhidos através do PostHog, do Vercel Analytics e do Vercel Speed Insights, e só os usamos em conjunto: não identificamos utilizadores individuais. Quando o site dá um erro, o Sentry recebe os detalhes técnicos desse erro; de algumas visitas recebe também os tempos de carregamento. Estas ferramentas ficam a saber que página abriste, mas não o que pesquisaste nela: essa parte do endereço é cortada antes do envio.

### Como contamos as visitas

O PostHog conta as visitas sem cookies e sem guardar nada no teu aparelho. Os dados ficam em servidores na União Europeia. De cada página que abres, recebe:

- O endereço da página, sem o que pesquisaste nem o círculo eleitoral
- O nome do site de onde vieste e, se a ligação que seguiste a trouxer, a etiqueta da campanha
- O navegador, o sistema operativo, o tipo de aparelho e o fuso horário

Regista também quando partilhas uma página, copias uma citação ou o endereço de um feed, descarregas uma tabela ou segues uma ligação para outro site. Desse outro site só fica o nome.

Para não contar a mesma pessoa duas vezes no mesmo dia, o PostHog junta o endereço IP e a identificação do navegador a um número aleatório que muda todos os dias, e transforma tudo num código. O IP e a identificação completa do navegador são apagados antes de o registo ser guardado, e o número aleatório é apagado dias depois. No dia seguinte o teu código é outro, por isso não sabemos se voltaste.

Não gravamos o ecrã, os movimentos do rato nem o que escreves. Se o teu navegador pedir para não ser seguido (*Do Not Track* ou *Global Privacy Control*), o PostHog não é sequer carregado.

Também contamos os pedidos de assistentes de IA e motores de busca que se identificam como tal (por exemplo, GPTBot, ClaudeBot ou Googlebot). Guardamos só o nome do agente, para que serve, o tipo de página e o domínio. Não guardamos o endereço IP, a página exata, a pesquisa nem o texto do pedido. Como qualquer programa pode usar um destes nomes, o número é aproximado.

### Dados que não recolhemos

**Não recolhemos:**

- Nomes ou informação pessoal identificável
- Endereços de email (não temos registo de utilizadores)
- Histórico de navegação fora do nosso site
- Localização precisa (apenas país/região aproximada)

**Não utilizamos:**

- Cookies de terceiros para publicidade
- Rastreamento entre sites (cross-site tracking)
- Técnicas para te reconhecer de um dia para o outro ou noutros sites

---

## Como utilizamos a informação

Os dados de navegação agregados são utilizados para:

- **Melhorar o site** - entender quais páginas são mais úteis
- **Corrigir problemas técnicos** - detetar erros e melhorar performance
- **Entender o público** - saber de onde vêm os visitantes (sem identificar indivíduos)

**Nunca:**

- Vendemos dados a terceiros
- Partilhamos informação com partidos políticos
- Utilizamos dados para publicidade direcionada
- Criamos perfis individuais de utilizadores

---

## O que fica guardado no teu navegador

O site não usa cookies de publicidade nem de rastreamento. Guarda no teu navegador:

- **O teu círculo eleitoral**, se o escolheres, para não teres de o procurar outra vez
- **O aspeto do site** (claro, escuro ou como no aparelho)
- **As datas da tua última visita e da atual**, para te mostrar o que chegou desde então
- **Os temas que segues**, se escolheres algum
- **As tuas respostas em «E tu, como votavas?»**, se responderes a alguma proposta — podes apagá-las a qualquer momento com o botão «Apagar as minhas respostas» na própria página

Não há conta nem perfil, e nem a lista de temas nem as tuas respostas em «E tu, como votavas?» são enviadas a ninguém: ficam apenas neste navegador, e a contagem de temas é feita localmente. Para saber o que é novo, o site pergunta à base de dados o que chegou depois da data da tua última visita, e esse pedido não leva nome, conta nem número que te identifique. Quando pesquisas ou abres um tema, essas palavras vão no pedido à base de dados e ficam no endereço da página, para o poderes guardar ou partilhar. Se abrires ou recarregares um endereço desses, o servidor do site recebe-o por inteiro.

Podes apagar estes dados nas definições do teu navegador, e o site continua a funcionar.

---

## Ferramentas de terceiros

O site usa:

- **Vercel**, que aloja o site e conta as visitas (Analytics) e a velocidade das páginas (Speed Insights)
- **PostHog**, que conta as visitas sem cookies, em servidores na União Europeia
- **Supabase**, onde estão os dados parlamentares que o site lê
- **Sentry**, que recebe os erros técnicos e os tempos de carregamento

Cada um tem a sua própria política de privacidade.

---

## Dados parlamentares

Os dados sobre deputados e atividade parlamentar apresentados no site são **públicos** e provenientes de fontes oficiais (Assembleia da República, Diário da República). Não adicionamos informação privada nem fazemos rastreamento de deputados.

---

## Os teus direitos

Ao abrigo do RGPD, tens direito a:

- **Saber que dados temos** sobre ti (muito poucos, e agregados)
- **Solicitar a eliminação** de qualquer dado pessoal (se aplicável)
- **Opor-te ao tratamento** de dados

Como não recolhemos informação identificável, é improvável que tenhamos dados pessoais sobre ti. Mas se tiveres dúvidas, contacta-nos através do [GitHub](https://github.com/bcamarneiro/debaixo-dolho/issues).

---

## Segurança

Tomamos medidas razoáveis para proteger os dados que recolhemos:

- **HTTPS** em todas as páginas (ligação encriptada)
- **Endereços IP** apagados das estatísticas do PostHog antes de serem guardadas
- **Acesso restrito** a dados analíticos (apenas membros da equipa)
- **Infraestrutura segura** com fornecedores respeitáveis

No entanto, nenhum sistema é 100% seguro. Se detetares uma vulnerabilidade, reporta-a de forma responsável através do nosso repositório GitHub.

---

## Crianças

Este site não é direcionado a menores de 16 anos e não recolhemos intencionalmente dados de crianças. Se acreditares que recolhemos dados de um menor, contacta-nos para que possamos eliminá-los.

---

## Alterações a esta política

Podemos atualizar esta política ocasionalmente. Quaisquer alterações significativas serão anunciadas no site e a data de "última atualização" será revista.

---

## Transparência

Como projeto **open source**, o nosso código está disponível no [GitHub](https://github.com/bcamarneiro/debaixo-dolho). Podes verificar exatamente como funciona o site e que dados são recolhidos.

Se tens dúvidas sobre privacidade que não estão respondidas aqui, abre uma *issue* no repositório.

---

## Contacto

Para questões sobre privacidade:

- **GitHub Issues:** [github.com/bcamarneiro/debaixo-dolho/issues](https://github.com/bcamarneiro/debaixo-dolho/issues)
- **Email:** (a definir)

---

**Em resumo:** Respeitamos a tua privacidade. Recolhemos o mínimo necessário, não vendemos dados, e somos transparentes sobre o que fazemos.`;
