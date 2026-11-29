# Plano de Código — U2 Categorias (`u2-categories`)

## Summary

- Builds: a gestão das categorias de cada organizador (criar, renomear, arquivar e restaurar), a tela "Categorias" no Perfil, as 5 mais usadas no registro rápido e a limpeza quando um organizador é apagado.
- Touches: `src/categories/`, `src/ledger/` (a contagem de uso), `src/app/` (Perfil, categorias e registro rápido), `src/platform/` (esquema e assinante do evento), duas migrações em `supabase/migrations/`, `tests/integration/u2/` e `e2e/u2/`.
- Tests: cerca de 55 testes: cerca de 22 de unidade, 12 de componentes e telas, 17 de integração contra o Supabase local e 4 de ponta a ponta.

## Entradas

- Desenho funcional: `construction/u2-categories/functional-design/` (`entities.md`, `rules.md` BR6.1–BR8.3, `functional-spec.md` F1–F7).
- NFR: `construction/u2-categories/nfr-requirements/` e `nfr-design/`, com `security-design.md` como fonte das políticas e da função de limpeza.
- Infraestrutura: sem mudança; vale a da U1.
- Contratos: `inception/contract-design/contract-summary.md` (`CategoriesPortV1`, `LedgerPortV1.getCategoryUsage`, `OrganizerDeleted`, `Result`, pontos de extensão).
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md`.

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after): implementar a camada e, logo depois, escrever e rodar os testes dela.
- **Nomes:** código em inglês; textos da interface em português.
- **Dependências:** nenhuma nova. Os componentes de menu, diálogo e seção recolhida vêm do pacote `radix-ui`, já instalado.

## Ajustes ao desenho, a partir das revisões

1. **Leituras em sequência, não em paralelo.** O `performance-design.md` dizia em paralelo, mas a U1 permite uma conexão por execução por vez (NFR10.2). A ordem continua no orçamento de 300 ms (50 + 250).
2. **Prazo total da contagem.** Além do `statement_timeout` de 1 s, a composição corta a espera em 1 s, para cobrir a espera por conexão.
3. **Repetir arquivar ou restaurar é sucesso.** O caso de uso lê a categoria antes: não achou é `NOT_FOUND`; "Outras" é `VALIDATION`; já está no estado pedido é sucesso sem gravar.
4. **Função de limpeza.** Levanta erro quando quem chama não é dono ativo, usa o nome qualificado da restrição no `set constraints`, e o adiamento vale até o fim da transação. Ela depende de o dono da função ignorar Row Level Security, como `app.is_active_member`; o teste de integração confere o apagamento.
5. **Ordem que a U3 terá de seguir.** Publicar `OrganizerDeleted` enquanto quem pede é dono ativo e antes de apagar participações e organizador. Fica escrito na migração, no assinante e no `code-summary.md`; o contrato aprovado não é alterado aqui.

## Passos

### Step 1 — Estrutura

- [x] Criar as pastas `tests/integration/u2/` e `e2e/u2/` e o registro `src/ui-kit/registrations/u2.ts` (vazio até o Step 11).
- Histórias: base de US2.7 e US2.8.

### Step 2 — Conferir o executor de testes

- [x] Rodar `npx vitest run --project unit src/categories src/ledger` e ver os testes da U1 verdes antes de mudar o código.
- Regras: NFR11.5.

### Step 3 — Banco

- [x] Em `src/platform/db/schema.ts`, declarar o índice `transaction_category_usage_idx` em `(organizer_id, author_membership_id, kind, category_id)` e gerar a migração com `npm run db:generate` (NFR10.5).
- [x] Escrever à mão a migração `supabase/migrations/<data>_u2_categories_security.sql`:
  - `grant update (name, archived_at) on app.category to authenticated` (NFR3.9);
  - política `category_update`, que exige membro ativo e exclui a "Outras" padrão (NFR3.9, NFR3.10);
  - função `app.delete_organizer_categories(uuid)`, `SECURITY DEFINER`, `search_path` vazio, `execute` só para `authenticated` (BR8.3);
  - `transaction_category_same_organizer_fk` passa a `deferrable initially immediate`.
- Histórias: US2.8, US4.7, US6.2. Regras: BR6.8, BR8.2, BR8.3.

### Step 4 — Testes do banco

- [x] `tests/integration/u2/rls.test.ts`: não membro não insere, não altera, não apaga e não chama a limpeza; membro não muda organizador, tipo, marca de padrão, ordem nem "Outras", e não apaga direto (NFR3.9–NFR3.11).
- [x] `tests/integration/u2/cleanup.test.ts`: o dono apaga pela função; membro que não é dono recebe erro; com lançamentos apagados na mesma transação, passa; com lançamento sobrando, tudo é desfeito (BR8.3, NFR9.10).
- [x] Rodar `npx vitest run --project integration tests/integration/u2`.

### Step 5 — Repositórios

- [x] `src/categories/infrastructure/category-repository.ts`: listar com arquivadas; procurar pelo nome normalizado com a mesma expressão do índice único; inserir com a próxima posição e `on conflict do nothing`; renomear; arquivar; restaurar; apagar pela função. Ordem padrão desempatada por nome e identificador (BR6.2, BR6.4, NFR9.9).
- [x] `src/ledger/infrastructure/transaction-repository.ts`: contagem por categoria do organizador, do tipo e da participação de quem chama (BR7.2).
- Histórias: US2.7, US2.8.

### Step 6 — Testes dos repositórios

- [x] `tests/integration/u2/repositories.test.ts`: nome repetido com outra grafia e acento; duas criações simultâneas gravam uma; renomear para nome existente; posição nova no fim.
- [x] `tests/integration/u2/usage.test.ts`: a contagem não inclui outro membro nem outro organizador; com 10.000 lançamentos e `VACUUM ANALYZE`, o plano usa o índice e a ordem sai em até 300 ms (NFR1.5, NFR10.5).
- [x] Rodar os testes de integração da U2.

### Step 7 — Regras e casos de uso

- [x] `src/categories/domain/category-name.ts`: normalização NFC, aparar, reduzir espaços, 1 a 40 caracteres contados por ponto de código, como o banco (BR6.1).
- [x] `src/categories/domain/quick-record-order.ts`: até 5 mais usadas, empate pela ordem padrão, completar com as demais, ignorar contagens de fora da lista (BR7.1, BR7.3, NFR9.9).
- [x] `src/categories/domain/category-rules.ts`: a regra da "Outras" fixa (BR6.8).
- [x] `src/categories/application/manage-categories.ts`: listar, criar, renomear, arquivar e restaurar, sempre depois de `requireActiveMembership`, com as mensagens de BR6.2 e BR6.3 (BR8.1).
- [x] `src/categories/application/categories-port.ts`: `orderForQuickRecord`, no lugar de `listForQuickRecord`.
- [x] `src/categories/application/on-organizer-deleted.ts` e o assinante "Categories (U2)" em `src/platform/events/registry.ts`, com `UNITS_WITH_SUBSCRIBERS` incluindo `U2` (BR8.3).
- [x] `src/ledger/application/ledger-port.ts`: `getCategoryUsage`.
- Histórias: US2.7, US2.8, US4.7, US6.2.

### Step 8 — Testes das regras e dos casos de uso

- [x] `src/categories/domain/category-name.test.ts`, `quick-record-order.test.ts`, `src/categories/application/manage-categories.test.ts` (inclui não membro em cada caso de uso, repetição e "Outras"), `on-organizer-deleted.test.ts`, `src/ledger/application/category-usage.test.ts`.
- [x] Ajustar `categories-port.test.ts`, `src/platform/events/bus.test.ts` e `catalog.test.ts` ao que mudou.
- [x] Rodar os testes de unidade da U2.

### Step 9 — Servidor

- [x] `src/app/_server/category-use-cases.ts`: composição dos casos de uso na transação da pessoa.
- [x] `src/app/_server/quick-record-categories.ts`: categorias ativas e, depois, a contagem numa transação própria com `statement_timeout` de 1 s e prazo total de 1 s; em falha, ordem padrão e aviso `category.usage_unavailable` (BR7.4, NFR9.8).
- [x] `src/app/_server/use-cases.ts`: `loadHome` usa a ordem acima.
- [x] `src/app/(app)/perfil/categorias/actions.ts` e `category-handlers.ts`: criar, renomear, arquivar e restaurar, com validação de entrada, conferência de origem, registro e métrica `category.*`, sem o nome (NFR1.7, NFR7.6, NFR13.7, NFR14.3).
- Histórias: US2.7, US2.8.

### Step 10 — Testes do servidor

- [x] `src/app/_server/quick-record-categories.test.ts`: falha e demora da contagem caem na ordem padrão.
- [x] `src/app/(app)/perfil/categorias/category-handlers.test.ts`: entrada inválida, outra origem, sem sessão e registro sem nome.
- [x] Rodar esses testes.

### Step 11 — Telas

- [x] `src/app/(app)/perfil/categorias/page.tsx`, `loading.tsx`, `error.tsx` e `CategoriesScreen.tsx` (T10): seções Despesas e Receitas, menu `[...]` com "Renomear" e "Arquivar" (sem menu em "Outras"), "Arquivadas (n)" recolhida com "Restaurar", diálogo de nome que mantém o digitado em erro, botão desabilitado no envio, `data-testid` nos controles (NFR8.2, NFR9.7).
- [x] Registrar o item "Categorias" do Perfil em `src/ui-kit/registrations/u2.ts` e ligá-lo em `extension-registry`.
- [x] `src/app/(app)/inicio/HomeScreen.tsx`: atualizar a ordem depois de um registro; o `QuickAdd` continua mostrando as 5 primeiras e "Mais" só quando houver mais de 5 (BR7.5).
- Histórias: US2.7, US2.8.

### Step 12 — Testes das telas e ponta a ponta

- [x] `CategoriesScreen.test.tsx` (inclui 100 categorias, NFR10.6), e ajustes em `QuickAdd.test.tsx` e `HomeScreen.test.tsx`.
- [x] `e2e/u2/categories.spec.ts`: criar "Pet", repetir "pet", arquivar, restaurar e renomear; "Pet" no registro; o mais usado entre os primeiros; envio sem rede mantém o nome.
- [x] `e2e/u2/a11y-keyboard.spec.ts`: axe sem violação AA e o fluxo só com teclado; URLs sem nome nem identificador.
- [x] Rodar os testes de componente e `npx playwright test e2e/u2`.

### Step 13 — Configuração

- [ ] Nenhuma variável de ambiente nova. Rodar `npm run verify` inteiro e conferir que os testes da U1 continuam verdes e o piso de 80% se mantém.

### Step 14 — Documentação e rastreabilidade

- [ ] `code-summary.md`, `traceability.json` e `source-manifest.json`.

## Fora deste plano

- Apagar categoria pela tela, reordenar à mão, ícone ou cor por categoria.
- "Entrada" no registro rápido (U4) e troca de organizador (U3).
- Apagar organizador pela tela (U3) e exclusão de conta (U7).
- Publicação em homologação e o projeto Supabase novo.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A), em vez de TDD ou de uma cadência mista para as regras de acesso.\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso (Q6). O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:12cf4f2fabeb377efd2d8d2258270351f6c975c791a704c65070b41a1b2f3102",
  "contract_sha256": "sha256:2f74a3133f22e1a1dc327aab3a0fc6b17e6c0cea5db1de02f4cc4be2ea3a353a"
}
```
