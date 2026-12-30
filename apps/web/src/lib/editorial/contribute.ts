/** Single source for /contribuir, shared by ContributePage and the server HTML. */
export const CONTRIBUTE_MD = `O Debaixo d'Olho é um projeto **open source** e a tua ajuda é bem-vinda! Há várias formas de contribuir, independentemente do teu nível técnico.

## Para todos

### Reportar problemas
Encontraste um erro ou algo que não funciona bem? Ajuda-nos a melhorar:

1. Vai aos [GitHub Issues](https://github.com/bcamarneiro/debaixo-dolho/issues)
2. Clica em "New Issue"
3. Descreve o problema:
   - O que estavas a fazer?
   - O que esperavas que acontecesse?
   - O que aconteceu realmente?
   - Se possível, inclui uma captura de ecrã

### Validar correções
Quando corrigimos um problema, precisamos de alguém para confirmar que está resolvido:

1. Vai aos [issues com label "needs validation"](https://github.com/bcamarneiro/debaixo-dolho/issues?q=is%3Aissue+label%3A%22needs+validation%22)
2. Segue os passos de validação descritos no issue
3. Comenta se funcionou ou se ainda há problemas

### Sugerir melhorias
Tens ideias para novas funcionalidades ou melhorias?

1. Cria um [novo issue](https://github.com/bcamarneiro/debaixo-dolho/issues/new)
2. Descreve a tua ideia e porque achas que seria útil
3. Se possível, inclui exemplos ou mockups

### Partilhar
Ajuda-nos a chegar a mais pessoas:
- Partilha o projeto nas redes sociais
- Fala sobre ele com amigos e família
- Menciona-o em discussões sobre transparência política

## Para técnicos

### Investigar Issues
Ajuda a diagnosticar problemas:

1. Escolhe um [issue aberto](https://github.com/bcamarneiro/debaixo-dolho/issues?q=is%3Aissue+is%3Aopen)
2. Tenta reproduzir o problema
3. Investiga a causa
4. Comenta com as tuas descobertas

### Corrigir bugs
Queres resolver um problema?

1. Comenta no issue que queres trabalhar nele
2. Faz fork do repositório
3. Cria uma branch: \`git checkout -b fix/issue-XX-descricao\`
4. Faz as alterações e testa
5. Abre um Pull Request referenciando o issue

### Adicionar funcionalidades
Para novas funcionalidades:

1. Discute primeiro no issue para alinhar a abordagem
2. Segue o mesmo processo de fork + branch + PR
3. Inclui testes se aplicável

### Stack técnica

| Componente | Tecnologia |
|------------|------------|
| Frontend | React + TypeScript + Vite |
| Styling | Tailwind CSS + Radix UI |
| Backend | Supabase (PostgreSQL) |
| Data Pipeline | Bun + TypeScript |
| Monorepo | Turborepo |

## Workflow de contribuição

\`\`\`
1. Issue criado (bug/feature)
        ↓
2. Alguém comenta que vai trabalhar
        ↓
3. Fork → Branch → Commit → PR
        ↓
4. Review de código
        ↓
5. Merge para staging
        ↓
6. Issue move para "Needs Validation"
        ↓
7. Validador confirma a correção
        ↓
8. Issue fechado ✓
\`\`\`

## Código de conduta

- Sê respeitoso e construtivo
- Foca-te no problema, não na pessoa
- Aceita feedback com abertura
- Ajuda outros contribuidores

## Dúvidas?

- Abre um [issue de discussão](https://github.com/bcamarneiro/debaixo-dolho/issues/new)
- Consulta a [documentação do projeto](https://github.com/bcamarneiro/debaixo-dolho)

---

*Obrigado por considerares contribuir! Cada ajuda, por mais pequena que seja, faz diferença.*`;
