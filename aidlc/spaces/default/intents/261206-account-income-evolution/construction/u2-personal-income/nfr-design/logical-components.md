# Componentes lógicos — U2 (ajuste do mês e entrada avulsa)

**Entradas:** os documentos de desenho desta etapa, `functional-spec.md` de U2, `components.md` (ADR-016 e ADR-018) e `contract-summary` (contratos 1, 11 e 15).

U2 não cria serviço nem infraestrutura nova. Tudo roda no mesmo aplicativo Next.js da Vercel (`gru1`) e no mesmo banco do Supabase (`sa-east-1`) de cada ambiente.

## Inventário

| Componente | Onde | O que muda em U2 | Domínio de falha |
|---|---|---|---|
| PersonalIncome | `src/personal-income/` e tabelas `app.income_source_adjustment`, `app.income_one_off` | Tabelas novas; `saveMonthIncome`, `adjustMonth`, `clearAdjustment`, `addOneOff`, `removeOneOff`; `getMonthIncome` e `getMonthlyIncomeTotals` com ajustes e avulsas; `setEnd` limpa os ajustes; o `CONFLICT` sai do cabeçalho da porta | Transação da pessoa |
| IncomeSplit | `app.person_month_incomes`, `app.month_split`, `app.freeze_split_on_exit` e a função nova `app.my_month_split_targets`; porta de leitura em `src/income-split/` | Soma com ajustes, prontidão de BR3.6 e lista de Divisões afetadas | Transação da pessoa ou de quem publica o evento |
| Account (reação) | `app.delete_my_income_on_account_deletion` | Apaga ajustes e avulsas | Transação da exclusão |
| Platform | `src/platform/log/logger.ts` | Prefixo `income_one_off` | — |
| WebApp e UiKit | `src/app/(app)/perfil/rendimentos/` | Seção "Entradas do mês", `MonthIncomeDialog` (R4) e o formulário de avulsa (R5) | Navegador |
| Testing | `src/testing/in-memory.ts` | Dublês de ajustes, avulsas e prontidão | Só testes |
| Contratos | `inception/contract-design/contract-summary.md` e `src/personal-income/contracts/personal-income-port.v1.ts` | Contrato 1 sem `CONFLICT` e com `saveMonthIncome`; contrato 11 com a função nova e a prontidão; contrato 15 com as tabelas novas | — |

## Raio de impacto

| Se falhar… | O que para | O que continua |
|---|---|---|
| A tabela de ajustes | R4 e a Divisão dos meses abertos (a leitura dá erro) | Gastos, organizadores e os meses congelados |
| A tabela de avulsas | R4 e os totais do mês | A Divisão, que não lê avulsas |
| `app.my_month_split_targets` | Os avisos de R4 (R4 abre com o erro e oferece [Tentar de novo]) | O salvar e a Divisão |
| A migração | A publicação daquele merge | A versão anterior, que continua no ar |

## Recursos compartilhados

- **A linha do perfil** continua sendo a trava de cada pessoa. O salvar de R4 e o encerramento de fonte a tomam, e o congelamento a toma em ordem de id.
- **O banco** é o mesmo para todas as áreas; as fronteiras são as portas, a RLS e as funções restritas.

```mermaid
flowchart TB
  W[WebApp: Entradas do mês, R4, R5] --> PI[PersonalIncome]
  W --> IS[IncomeSplit: lista de Divisões afetadas]
  PI --> T1[(fontes, valores, ajustes, avulsas)]
  IS -- função interna person_month_incomes --> T1
  IS -- my_month_split_targets --> T2[(vínculos, consentimentos, meses congelados)]
  A[Account] -- AccountDeleted --> PI
```

Em texto: a aplicação web usa o PersonalIncome para as entradas do mês e o IncomeSplit para a lista de Divisões afetadas. O PersonalIncome guarda fontes, valores, ajustes e avulsas. O IncomeSplit lê a renda só pela função interna do banco e monta a lista pela função nova, sem tocar em renda. A exclusão de conta avisa o PersonalIncome, que apaga tudo da pessoa.
