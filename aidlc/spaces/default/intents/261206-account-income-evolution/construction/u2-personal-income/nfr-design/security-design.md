# Desenho de segurança — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- `security-requirements.md` (NFR2.8 a NFR2.13, NFR3.7, NFR7.7, NFR7.8, NFR5.2 e NFR4.2) e `tech-stack-decisions.md` de U2;
- `functional-spec.md` e `rules.md` de U2;
- contratos 1, 11 e 15 de `contract-summary`;
- a migração de U1 (`supabase/migrations/20261206151733_u1_income_profile.sql`), que é o modelo das políticas e dos privilégios.

A defesa continua em camadas, como em U1:
- a conferência de origem nas ações;
- o caso de uso, que valida e devolve NOT_FOUND;
- a RLS forçada no banco;
- as funções restritas, que são o único caminho para dados de outra pessoa.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR2.8 | As duas tabelas novas têm `enable row level security` e `force row level security`, com privilégios por coluna só para `authenticated`, como U1 fez nas fontes. Nos ajustes: `grant select, delete`, `grant insert (source_id, month, amount_cents)` e `grant update (amount_cents, updated_at)`. Nas avulsas: `grant select, delete` e `grant insert (person_id, received_on, amount_cents, description, idempotency_key)`, sem `update`, porque a avulsa não é editada (BR2.5). `updated_at` e `created_at` têm `default now()`. As políticas são uma por operação concedida. **Ajustes:** `using` e `with check` com `exists (select 1 from app.income_source s where s.id = source_id and s.person_id = (select auth.uid()))`. **Avulsas:** `using` e `with check` com `person_id = (select auth.uid())`. O caso de uso confere a fonte com `findMine` antes de gravar e devolve NOT_FOUND. O banco recusa de novo se o código errar. | Duas barreiras independentes; o `with check` impede gravar um ajuste na fonte de outra pessoa mesmo por uma consulta escrita à mão. |
| NFR2.9 | `app.my_month_split_targets(p_month date) returns table (organizer_id uuid, organizer_name text, frozen boolean)`: `stable`, `security definer`, `set search_path = ''`. Ela é criada com `revoke all ... from public, anon` e `grant execute ... to authenticated`. Como precisa recusar com 42501 sem `auth.uid()`, ela é `language plpgsql`: o corpo começa com `if (select auth.uid()) is null then raise exception ... using errcode = 42501`, como `app.month_split`, e devolve a consulta com `return query`. A consulta filtra por: vínculo ativo do chamador (`app.membership.status = active`), organizador com `kind = shared`, mês de criação do organizador até `p_month`, e consentimento do chamador (`app.income_sharing_settings.consent_accepted_at is not null`). `frozen` é um `exists` em `app.split_snapshot` com o mês no formato `YYYY-MM`, como `month_split` o grava. A lista de colunas é fechada no `returns table`. | O único dado que sai é o nome do organizador, que a pessoa já vê, e se o mês está congelado. Nenhuma coluna de renda ou de outro membro existe na saída. |
| NFR2.10 | `app.person_month_incomes` não é solta nem recriada: ela muda só de corpo, com `create or replace`, e continua com a mesma assinatura e os `revoke` de U1 (`public`, `anon`, `authenticated`, `service_role` e `app_server`). "Ter fonte vigente no mês" já é dito pela própria função: ela só devolve uma linha para a pessoa e o mês quando há fonte vigente (o `generate_series` de cada fonte vai do início ao fim dela). Com ajustes, uma pessoa com todas as fontes ajustadas para zero ganha uma linha com `income_cents = 0`. Uma pessoa sem fonte vigente continua sem linha. Ver o desvio D-01 em `reliability-design.md`. O teste de catálogo usa `has_function_privilege` para os três papéis de NFR2.10, depois de todas as migrações. | Nenhum privilégio é perdido, porque a função não é solta. |
| NFR2.11 | `app.delete_my_income_on_account_deletion` ganha dois `delete`, antes dos de U1: `app.income_one_off where person_id = auth.uid()` e `app.income_source_adjustment where source_id in (fontes de auth.uid())`. A conferência de `app.account_deleting` continua sendo a primeira instrução. | Mesma função, mesma recusa; a cascata da fonte já apagaria os ajustes, mas o `delete` explícito deixa a ordem visível e testável. |
| NFR2.12 | As quatro ações novas entram em `src/app/(app)/perfil/rendimentos/income-source-handlers.ts` pelo mesmo `handle(route, schema, run)` de U1, que passa por `guarded` (`src/app/(app)/app-handlers.ts`). `guarded` confere a origem com `isSameOrigin` antes de qualquer efeito. | Mesmo caminho de U1. |
| NFR2.13 | O teste de catálogo de U1 (`pg_class.relrowsecurity` e `relforcerowsecurity` para todo o esquema `app`) não muda; ele passa a ver as tabelas novas. | Cobertura automática de toda tabela nova. |
| NFR3.7 | Na tabela de ajustes, `amount_cents bigint not null check (amount_cents between 0 and 999999999)`. Na de avulsas, `check (amount_cents between 1 and 999999999)`. As somas usam `sum(...)::bigint` e voltam como texto, como em U1 (`total_cents::text`), e o TypeScript as converte com `Number()` depois de conferir `Number.isSafeInteger`. O domínio valida com as mesmas faixas. | Dinheiro em centavos inteiros (regra do projeto); o texto evita perder precisão no driver. |
| NFR7.7 | As ações recebem `FormData` por POST de ação do servidor; nenhum valor vai para a URL. O seletor de mês usa só `?mes=AAAA-MM` na URL, que não é dado sensível. As mensagens de erro do domínio levam só o campo e o código. | Nada sensível em URL, log ou erro. |
| NFR7.8 | `app.month_split` monta a linha de um membro pronto com 0% pelo mesmo caminho de qualquer membro pronto: proporção, cota e visibilidade. Não há ramo especial nem campo `reason`. O motivo `no-income` continua só no estado "esperando", quando o membro não tem linha em `person_month_incomes` (sem fonte vigente). | A forma da resposta não revela de onde veio o zero. |
| NFR5.2 | Nada novo em `.env.example`; nenhuma chave nova. | — |
| NFR4.2 | A migração roda nos dois projetos que já existem, pelo `deliver.yml`; `vercel.json` não muda. | — |

## Fluxo de confiança de R4

```mermaid
sequenceDiagram
  participant N as Navegador
  participant A as Ação do servidor
  participant U as Caso de uso
  participant B as Banco (RLS)
  N->>A: POST salvar (FormData)
  A->>A: assertSameOrigin
  A->>U: saveMonthIncome(mês, linhas)
  U->>B: lockMine
  U->>B: ler fontes da pessoa (RLS)
  U->>U: BR1.1, BR1.2, BR1.9
  U->>B: upsert e delete de ajustes (RLS with check)
  B-->>U: ok ou erro (desfaz tudo)
  U-->>A: Result
  A-->>N: mensagem, sem valores
```

Em texto: o navegador envia o salvar por POST. A ação confere a origem e chama o caso de uso. O caso de uso toma a trava, lê as fontes da pessoa pela RLS, valida e grava os ajustes. O banco confere de novo pela RLS. Qualquer erro desfaz tudo, e a resposta não leva valores.
