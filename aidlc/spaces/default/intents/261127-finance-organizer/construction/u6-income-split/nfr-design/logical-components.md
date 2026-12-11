# Componentes Lógicos — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** os requisitos não funcionais da U6 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Componente | O que a U6 acrescenta | Requisitos |
|---|---|---|
| SharedKernel | Divisão proporcional exata em centavos com a regra da sobra | NFR5.4, NFR9.25 |
| IncomeSplit, domínio | Renda, visibilidade, consentimento, estados do mês, congelado | BR20.x |
| IncomeSplit, aplicação | Informar renda, preferência, retirar consentimento, ler a Divisão, reações a `MembershipEnded` e `OrganizerDeleted` | NFR1.21–NFR1.23, NFR9.26 |
| IncomeSplit, infraestrutura | Repositórios e chamadas às funções restritas | NFR3.26–NFR3.29 |
| Ledger | Coluna `split_mode`, `getSplitExpensesTotal` de verdade e a função restrita `app.split_expense_total` | BR20.7, NFR3.29 |
| Plataforma | Prefixos `split` e `income` no registrador; assinantes "IncomeSplit (U6)" no registro de eventos | NFR13.13 |
| Telas | Aba Divisão (T8), IncomeDialog, faixa de renda pendente, seção "Dividida / Individual" em T4 e T6, marca na lista | NFR8.6, NFR2.5 |
| Banco | Uma migração gerada (tabelas, colunas, índices) e uma escrita à mão (políticas, privilégios por coluna, funções restritas, preenchimento de `split_mode`) | NFR3.27 |

**Falhas e alcance:**
- Uma falha no congelamento desfaz a saída, a remoção ou a exclusão da conta.
- Uma falha na leitura da Divisão afeta só aquela tela.

**Infraestrutura nova:** nenhuma.
