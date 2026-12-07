# Desenho de observabilidade — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `observability-requirements.md` (NFR7.3 a NFR7.5, NFR8.1) e `tech-stack-decisions.md` (NFR6.1, NFR8.2, NFR8.3) de U1, `functional-spec.md` de U1, o `Result` dos contratos 1 e 2 de `contract-summary` e as respostas Q1 e Q2.

O caminho continua o da primeira entrega: `observe()` envolve cada ação e grava uma linha estruturada pelo `writeLog`, que só aceita os campos permitidos. Não há rastreamento distribuído, painel nem alerta novo.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR7.3 | Em `src/platform/log/logger.ts`, a lista de prefixos de `ROUTE` ganha `income_source`, e o comentário acima dela é atualizado. As ações usam os códigos `income_source.create`, `income_source.change`, `income_source.end`, `income_source.delete` e `split.consent`. `income.save` sai do código, de `logger.test.ts` e de `docs/operacao/observabilidade.md`, incluindo a consulta do p95 da renda, que passa a filtrar `route like 'income_source.%'`. | Sem o prefixo, o registrador grava `unknown`. |
| NFR7.4 | Nada muda no registrador: ele já descarta qualquer campo fora de nível, horário, correlação, código, resultado, duração, quantidade e tipo do erro. Os eventos de U1 continuam com o formato do contrato 10: só identificadores. | A regra já é garantida pela lista de campos. |
| NFR7.5 | Nada novo: o `deliver.yml` já mostra as migrações aplicadas e roda a conferência de homologação depois. | — |
| NFR8.1 | Os testes da renda por vínculo e das entradas saem junto com o código. O piso de 80% em `vitest.config.ts` não muda. | — |
| NFR8.2 | `src/testing/in-memory.ts` ganha fontes, valores, a soma do mês, a trava (no dublê, uma fila simples por pessoa), a marca do `end_membership` e o congelamento pela renda do perfil. A renda por vínculo sai. | Regra do time. |
| NFR8.3 | Dois testes de equivalência: `app.person_month_incomes` contra a função TypeScript da renda do mês, e as cotas SQL contra as cotas TypeScript, com os mesmos cenários aleatórios. | Q2: uma função só no banco facilita a comparação. |
| NFR6.1 | As telas novas usam os componentes do design system já testados com o axe. O teste ponta a ponta de fontes roda só com o teclado. | — |

## Códigos depois de U1

| Código | Quando | Campos extras |
|---|---|---|
| `income_source.create` | criar fonte | nenhum |
| `income_source.change` | mudar valor | nenhum |
| `income_source.end` | encerrar fonte | nenhum |
| `income_source.delete` | excluir fonte | nenhum |
| `split.consent` | dar o consentimento | nenhum |
| `split.view` | abrir a aba Divisão | nenhum |
| `income.visibility` | escolher a visibilidade | nenhum |
| `income.consent_withdraw` | retirar o consentimento | nenhum |
| `split.freeze` | congelamento | `count`, a quantidade de meses |
