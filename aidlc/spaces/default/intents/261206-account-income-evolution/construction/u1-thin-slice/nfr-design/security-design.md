# Desenho de segurança — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `security-requirements.md` (NFR2.1 a NFR2.7, NFR3.1, NFR4.1, NFR5.1, NFR7.1, NFR7.2 e NFR7.6) de U1;
- `functional-spec.md` e `rules.md` (BR2.7, BR5.1 a BR5.6) de U1;
- contratos 1, 11 e 16 de `contract-summary`;
- as respostas Q1 e Q2 de `nfr-design-questions.md`.

A defesa continua em camadas, como na primeira entrega: RLS no banco, funções restritas para o que cruza pessoas, casos de uso no servidor com a conferência de origem e telas que só mostram o que o servidor devolve.

## Camadas

```mermaid
flowchart LR
  B[Navegador] -->|ação do servidor, conferência de origem| S[Servidor Next.js em gru1]
  S -->|transação da pessoa: role authenticated + claims| DB[(PostgreSQL sa-east-1)]
  DB --> RLS[RLS: fontes e valores só da própria pessoa]
  DB --> F[Funções restritas: month_split, freeze_split_on_exit]
  F --> I[Interna: person_month_incomes]
```

Texto alternativo: o navegador fala só com o servidor. O servidor abre a transação da pessoa no banco. As tabelas de fontes e de valores têm RLS só da própria pessoa. As rendas de outros só são lidas pelas duas funções restritas, que usam a função interna. O esquema `app` não é exposto pela API de dados.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR2.1 | `app.income_source` e `app.income_source_amount` com `enable` e `force row level security`. Políticas de `select`, `insert`, `update` e `delete` para `authenticated` com `person_id = (select auth.uid())`, como em `app.user_profile`; na tabela de valores, pela fonte (`exists` na fonte da pessoa). Nenhuma política para `anon` nem para `service_role`. | Igual às tabelas da primeira entrega; força a RLS também para o dono das tabelas. |
| NFR2.2 | `app.month_split` e `app.freeze_split_on_exit` são `security definer` com `search_path = ''`, `execute` só para `authenticated`. As duas conferem o chamador e chamam `app.person_month_incomes` passando só as pessoas com consentimento no organizador. Para o estado (BR2.2), usam `exists` de fonte vigente no mês, sem ler valor. | A renda de quem não consentiu nunca é somada nem devolvida. |
| NFR2.2 | `app.person_month_incomes` é `security definer`, `search_path = ''`, com `revoke all ... from public, anon, authenticated, service_role`. Só as duas funções restritas, donas do mesmo esquema, a chamam. | Ninguém de fora lê rendas de várias pessoas. |
| NFR2.3 | O congelamento decide o caso pelo `ended_at` do vínculo comparado a `now()`, pelo consentimento restante e pela marca. Ordem das conferências: motivo válido (22023); vínculo ativo só com `consent-withdrawn` da própria pessoa; vínculo encerrado com `ended_at = now()` exige marca; encerrado antes devolve 0 sem consentimento e recusa com consentimento. | Os três casos do BR2.7 e as quatro recusas, sem ambiguidade. |
| NFR2.4 | `app.end_membership` grava `set_config('app.membership_end.' \|\| replace(id::text, '-', ''), person_id::text, true)` antes de limpar a pessoa. O congelamento lê só a chave do vínculo que recebeu. A suposição "só o servidor executa SQL" vale porque `app` não está em `schemas` de `supabase/config.jsonc` e todo acesso passa por `src/platform/db/person-transaction.ts` (regra do ESLint). | Contrato 16; o nome por vínculo impede usar a marca de outro. |
| NFR2.5 | Um teste de integração lê `pg_class` (`relrowsecurity`, `relforcerowsecurity`) de toda tabela de `app` e procura `monthly_income` em `pg_proc.prosrc`. | Pega uma tabela sem RLS ou uma função esquecida. |
| NFR2.6 | A migração troca os checks de `kind` para `kind = 'expense'`. O caso de uso e o validador de domínio recusam entrada com VALIDATION antes do banco. | Duas barreiras. |
| NFR2.7 | As ações novas chamam `assertSameOrigin` de `src/platform/http/origin.ts`, como as ações existentes. | Nada novo para esquecer. |
| NFR7.1, NFR7.6 | A resposta de `app.month_split` só tem: estado, motivos por membro (`no-income`, `no-consent`), proporção, cota e, para quem escolheu "o valor", o total do mês. Nunca nomes de fonte, nunca valores de fonte. | O formato do contrato 11 já limita o que sai. |
| NFR7.2 | Ver `observability-design.md`. | — |
| NFR3.1 | `amount_cents bigint` com `check (amount_cents between 1 and 999999999)`; somas em `bigint`; cotas com piso em inteiros. | Sem ponto flutuante (regra do projeto). |
| NFR4.1, NFR5.1 | Nenhum serviço, segredo ou variável nova. | — |

## Trava por pessoa (Q1)

Toda escrita de fonte começa por `select 1 from app.user_profile where person_id = $1 for update`. O congelamento trava os perfis dos participantes com `... where person_id = any($1) order by person_id for update`. O perfil existe durante toda a exclusão de conta, porque o PersonalIncome apaga as fontes antes do perfil sair (ADR-018).
