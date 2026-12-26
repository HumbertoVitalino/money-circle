# Desenho de observabilidade — U2 (ajuste do mês e entrada avulsa)

**Entradas:** `observability-requirements.md` (NFR7.9 a NFR7.11 e NFR8.4) e `tech-stack-decisions.md` (NFR6.2, NFR8.5 e NFR8.6) de U2, `functional-spec.md` de U2, o `Result` do contrato 1 e o registrador de U1 (`src/platform/log/logger.ts`).

O registrador e a métrica por código continuam os mesmos. U2 só acrescenta códigos.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR7.9 | As ações novas entram em `src/app/(app)/perfil/rendimentos/income-source-handlers.ts` pelo `handle(route, schema, run)` de U1, cujo `guarded` grava o registro e a métrica com o código da rota. Os códigos: o salvar de R4 é `income_source.adjust` (Q3); o "Voltar ao padrão" sozinho é `income_source.clear_adjustment`; lançar uma avulsa é `income_one_off.add`; excluir é `income_one_off.remove`. `ROUTE` em `logger.ts` ganha `income_one_off`. `logger.test.ts` ganha os quatro códigos. `docs/operacao/observabilidade.md` ganha as quatro linhas na lista de códigos. | Um código por intenção da pessoa; o prefixo novo evita `unknown`. |
| NFR7.10 | O registrador continua com a lista fechada de campos de U1. As ações passam ao registrador só o código e o resultado do `Result` (`ok` ou o tipo do erro). | Nada sensível pode entrar, porque não há campo para isso. |
| NFR7.11 | A migração aparece em `supabase migration list` na parte "migrar" do `deliver.yml`, e a conferência de homologação roda depois dela. | Mesmo rastro de U1. |
| NFR8.4 | O `npm run verify` roda os testes novos em `tests/integration/u2-income/` e `e2e/u2-income/`, e o piso de 80% continua em `vitest.config.ts`. | Mesmo caminho de U1. |
| NFR6.2 | R4 e R5 usam o `Dialog` do shadcn/ui, que já prende o foco e o devolve ao fechar. Os avisos ficam num `<ul id="month-income-notices">`, ligado ao botão Salvar por `aria-describedby`. "Ajustado" é um texto ao lado do valor, não só uma cor. O teste `e2e/u2-income/keyboard.spec.ts` faz F2, F3 e F4 só com o teclado e roda o axe em cada estado de R4. | WCAG 2.1 AA com os componentes que já existem. |
| NFR8.5 | `src/testing/in-memory.ts` ganha os mapas de ajustes (chave `fonte|mês`) e de avulsas, e a mesma regra pura de `effectiveCents` do domínio. O dublê da Divisão passa a usar a prontidão de BR3.6 (pronto quando há linha de renda e consentimento; a soma zero de todos espera). O teste que compara o dublê e o banco ganha os cenários "ajuste", "ajuste zero de um membro" e "soma zero". | Os dublês seguem o banco (team.md). |
| NFR8.6 | `tests/integration/u2-income/equivalence.test.ts` compara a soma do mês e a prontidão do domínio com `app.person_month_incomes` e `app.month_split`, em cenários com ajuste, ajuste zero, fonte encerrada e avulsas (que não podem entrar). | Regra que existe em TypeScript e em SQL tem equivalência (team.md). |

Não há alerta nem painel novo.
