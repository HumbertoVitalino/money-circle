# Plano do código: onboarding guiado

## Summary

- Builds: passos guiados no primeiro uso, convite com "Compartilhar link", tela própria e confirmação para quem é convidado, cartão "Primeiros passos" no Painel e avisos que explicam a Divisão
- Touches: src/onboarding (novo), src/app/boas-vindas, src/app/convite, src/app/auth/google, src/app/antes-de-comecar, src/proxy.ts, src/app/(app)/painel, inicio, membros e divisao, src/account, src/organizers, uma migração com duas colunas em app.user_profile, e os testes desse caminho
- Tests: cerca de 45 testes novos de unidade e componentes, 8 de integração e 6 de ponta a ponta, mais a atualização dos que fixam o fluxo de hoje

Trabalho sem unidades (escopo express), numa branch curta `feature/guided-onboarding` criada a partir de `origin/develop`, com um pull request no fim. Nenhuma dependência, variável de ambiente, cookie ou endereço do Auth muda.

## Decisões de desenho

1. **Onde vivem os passos.** A rota continua `/boas-vindas`, já protegida no `proxy`. `?passo=organizador|convite|renda` abre num passo, e é para lá que o cartão do Painel leva. A confirmação do convite é `/boas-vindas/organizador/[id]`.
2. **O que é gravado.** Só a escolha de uso e a dispensa do cartão. O resto é derivado dos dados (renda, organizador, membros, convite, consentimento, primeiro gasto), então nada fica fora de sincronia. `welcome_deferred_at` passa a marcar "saiu dos passos", por "Fazer depois" ou pelo botão do último passo.
3. **Quando os passos abrem sozinhos**, sempre com `welcome_deferred_at` vazio:
   - já escolheu o uso (começou e não terminou); ou
   - ainda não escolheu, e não tem renda nem organizador compartilhado.
4. **Para onde ir depois de entrar.** Uma função pura única decide entre `/convite`, `/antes-de-comecar` e `/painel`. Google, email, "Antes de começar" e o `proxy` passam a usá-la.
5. **Link do convite.** A resposta do envio e do reenvio leva o link uma única vez, para quem convidou. O banco continua só com o hash, e `app.accept_invitation` continua exigindo o email convidado.

## Passos

- [x] **Step 1: Branch e preparação.** Criar `feature/guided-onboarding` a partir de `origin/develop`, levando as alterações locais que já existem sem tocá-las nem incluí-las. Conferir que os comandos de `unit-test-instructions.md` rodam no estado atual, com o Supabase local de pé, e anotar os números de partida.

- [x] **Step 2: Migração (FR1.2, FR1.6, FR5.1, FR5.4, NFR2).** Uma migração nova, feita como as anteriores (`src/platform/db/schema.ts` mais SQL escrito à mão):
  - coluna `app.user_profile.usage_mode`, texto, vazia por padrão, com restrição `shared` ou `solo` (FR1.2, FR1.6, FR5.1);
  - coluna `app.user_profile.first_steps_dismissed_at`, `timestamptz`, vazia por padrão (FR5.4);
  - `app.set_my_usage_mode(p_mode text)`: grava a escolha da própria pessoa e pode ser chamada de novo (FR5.6);
  - `app.dismiss_my_first_steps()`: grava só a primeira vez, e um gatilho impede voltar atrás, como em `welcome_deferred_at`;
  - as duas funções com `security definer`, `search_path` vazio, execução só para `authenticated` e erro sem pessoa ou sem perfil; nenhum papel de cliente ganha `UPDATE` nas colunas.

  A tabela já tem Row Level Security. A publicação anterior ignora as colunas, então a migração é compatível com ela.

- [x] **Step 3: Testes da migração.** Em `tests/integration/onboarding/`, com as migrações reaplicadas do zero:
  - cada função grava só no próprio perfil;
  - valor inválido e chamada sem pessoa são recusados;
  - a dispensa não volta atrás;
  - `authenticated` não tem `UPDATE` nas colunas;
  - perfis que já existiam ficam com as duas vazias.

  Atualizar as listas de `tests/integration/u4-balance/privileges.test.ts` se elas enumerarem funções ou colunas. Rodar.

- [x] **Step 4: Account e Organizers (FR1.2, FR5.3, FR5.4).**
  - `AccountPortV1`, só com acréscimos: ler a escolha e a dispensa, gravar a escolha, dispensar o cartão. Repositório do perfil e caso de uso.
  - `OrganizersPortV1`, só com acréscimos: `listPendingInvitations(organizerId)`, que devolve `invitationId`, email e validade dos convites ainda válidos, só a membro ativo e sem apagar nada.
  - `src/testing/in-memory.ts` e os dublês das duas portas acompanham.

- [x] **Step 5: Testes das portas.** Em `account-port.test.ts` e `organizers-port.test.ts`: gravar e reler a escolha; a dispensa guarda a primeira data; convite vencido fica de fora; quem não é membro recebe `NOT_FOUND`. Um teste de integração do repositório de convites. Rodar.

- [x] **Step 6: Regras dos passos (FR1.1, FR1.2, FR1.6, FR5.1 a FR5.6).** Módulo novo `src/onboarding/`, no esqueleto do projeto:
  - `domain/first-steps.ts`, funções puras:
    - o caminho: `shared`, `invited` (está num organizador compartilhado que outra pessoa criou e não criou nenhum) ou `solo`. Conta antiga sem escolha e sem organizador compartilhado segue `solo`;
    - o estado de cada passo: `todo`, `waiting` (convite válido em aberto) ou `done`;
    - o organizador de referência: o compartilhado mais adiantado e, no empate, o primeiro da lista;
    - se os passos abrem sozinhos (decisão 3), qual é o primeiro que falta e se o cartão aparece. Com convite em `waiting` o cartão continua;
  - `application/load-first-steps.ts`: junta os fatos pelas portas de Account, Organizers, PersonalIncome, IncomeSplit (`listWaitingSplits` do mês corrente, em que a pessoa aparece entre os que faltam) e Ledger (`getTransactionMonthRange` diz se já há algum lançamento), numa transação só.

  `shouldShowWelcome` sai de `src/personal-balance/domain/welcome.ts`; `balanceEmptyState` fica.

- [x] **Step 7: Testes das regras dos passos.** Em `src/onboarding/`: uma tabela de casos para caminho, estados, organizador de referência, abertura automática, retomada, cartão em espera, cartão completo, dispensado e conta antiga; e o caso de uso com os dublês. Rodar.

- [x] **Step 8: Convite com link para compartilhar (FR3.2 a FR3.6, NFR2).**
  - `InviteAnswer` e `InvitationSent` ganham `shareUrl`, montado no servidor e devolvido só na resposta do envio e do reenvio, inclusive quando o email falha.
  - Conferir que o link não entra em log, métrica nem endereço de tela.
  - `src/organizers/domain/invitation-share.ts`: texto com quem convidou, o organizador e o email com que a pessoa deve entrar.

- [x] **Step 9: Para onde ir depois de entrar (FR4.2).** Primeiro, um teste que reproduz o convite perdido com o Google no código de hoje, e guardar a falha no resumo (NFR4). Depois:
  - `src/app/_server/entry-landing.ts`: função pura com a decisão 4;
  - `google.ts`: com convite aberto, volta para `/convite`;
  - `/convite`, com sessão mas sem o aceite dos textos em vigor: leva a `/antes-de-comecar` e guarda o convite;
  - `antes-de-comecar` e o desvio do `proxy`: com convite aberto, seguem para `/convite` em vez de `/painel`. O servidor decide, porque o cookie é `HttpOnly`;
  - entrada por email usa a mesma função.

- [x] **Step 10: Email do convite (FR4.6).** Em `invitation-mailer.ts`, dizer em uma frase o que é o Orçabeto, que é preciso criar a conta se ainda não tiver uma e com qual email. Versões HTML e texto.

- [x] **Step 11: Testes do convite, da entrada e do email.**
  - `shareUrl` no envio, no reenvio e com o email falhando; nada do código nos logs;
  - o texto para compartilhar e o email;
  - a tabela da função de entrada, o retorno do Google com e sem convite, o `proxy` e "Antes de começar" com convite;
  - outro email continua recusado mesmo com o link (FR3.4), em integração.

  Rodar, com o teste do Step 9 agora verde.

- [x] **Step 12: Ações do onboarding.** `src/app/_server/onboarding-use-cases.ts` e ações finas, no padrão de `guarded` e `observe`: escolher o uso, sair dos passos, dispensar o cartão e abrir a Divisão de um organizador (torna-o o atual). Criar organizador, convidar e adicionar fonte de renda usam as ações que já existem. Testes dos handlers: sucesso, sem sessão e entrada inválida. Rodar.

- [x] **Step 13: Explicação única da divisão (FR1.4, FR6.3).** `src/ui-kit/SplitExplanation/`: a frase "A conta é dividida na proporção do que cada um recebe" e um exemplo em números, calculado em centavos pela mesma regra da Divisão. O texto fica num lugar só, para quando existirem outros modos de dividir. Teste do exemplo e do componente.

- [x] **Step 14: Folha de convite (FR3.1 a FR3.6, FR2.3).** `InviteDialog` vira um componente comum, usado por Membros, Lançamentos e passos guiados:
  - antes do envio, diz que a pessoa recebe um email, precisa entrar com aquele email e tem 7 dias;
  - depois, mostra o resultado com "Compartilhar link" (`navigator.share`; sem ele, copia e avisa; sem os dois, mostra o link para copiar à mão);
  - se a pessoa fecha o compartilhamento do celular, não é erro;
  - com o email falhando, o compartilhar é o caminho em destaque;
  - "Reenviar", em Membros, abre o mesmo resultado e avisa que o link anterior deixou de valer.

- [x] **Step 15: Oferta do convite depois de criar (FR2.3).** Criar pela lista de Lançamentos leva a `/inicio?convidar=1`, que abre a folha de convite do organizador novo, com "Agora não", e limpa o endereço. O parâmetro só abre a folha num organizador compartilhado.

- [x] **Step 16: Passos guiados (FR1.1 a FR1.7, FR2.1, FR2.2, NFR1, NFR3).** Trocar `WelcomeScreen` por um fluxo em `src/app/boas-vindas/`, uma tela por assunto:
  - "Como você vai usar?"; criar o organizador, com explicação, exemplos e a sugestão "Casa"; convidar; renda, com a explicação e o formulário que já existe (`IncomeSourceForm`); resumo do que foi feito e do que falta;
  - "Passo N de M", um só botão de destaque, "Pular" em cada passo e "Fazer depois";
  - ao trocar de passo, o foco vai para o título, que o leitor de tela anuncia;
  - um passo já feito não aparece de novo, e o envio trava durante a gravação, para não criar em dobro;
  - criar um organizador a partir do caminho "Só para mim" muda a escolha para "Com outra pessoa";
  - `?passo=` abre num passo e segue pelos que faltam; sem nada a fazer, vai ao Painel;
  - mantém a gatinha e o tom da identidade.

  O Painel passa a usar a regra do Step 6 para o desvio.

- [x] **Step 17: Quem é convidado (FR4.1, FR4.3 a FR4.5, FR4.7).**
  - `/convite` sem sessão e com convite válido: tela com quem convidou, o organizador, o que é o Orçabeto, o aviso de usar o mesmo email do convite, "Criar conta" e "Já tenho conta". O email convidado não é mostrado;
  - depois de aceitar, `/boas-vindas/organizador/[id]`: "Você entrou em [organizador]", quem está lá, o que todos veem, o que é só da pessoa, a explicação da divisão, "Informar minha renda" e um link para ver o organizador. Só para membro ativo; qualquer outra pessoa volta ao Painel. Quem já tem renda vê "Abrir a Divisão" no lugar;
  - convite para outro email: "Sair e entrar com outra conta" ali mesmo, com o convite guardado, e a ida ao Painel como segunda opção;
  - vencido, cancelado e substituído ficam como estão.

- [x] **Step 18: Cartão "Primeiros passos" (FR5.1 a FR5.6).** `src/ui-kit/FirstStepsCard/` e um bloco no Painel, depois do saldo, em Suspense e limite de erro próprios:
  - cada passo com o estado em texto, e não só em cor, e o toque que leva a ele;
  - a situação do convite: "Convite enviado para [email], vale até dd/mm" ou "[nome] entrou";
  - "Dispensar"; no caminho "Só para mim", "Dividir com outra pessoa";
  - some quando tudo está feito.

- [x] **Step 19: Lançamentos e Divisão (FR6.1, FR6.2, FR6.4).**
  - Lançamentos, num organizador compartilhado com uma pessoa só: aviso, situação do convite e botão para convidar;
  - Divisão em espera: a explicação do Step 13 e o botão da parte da própria pessoa ("Informar minha renda", ou o "Aceitar" que já existe), sem dois destaques na tela;
  - "organizador" no lugar de "espaço" nos textos de `messages.ts` e `(auth)/messages.ts`.

- [x] **Step 20: Testes de componentes.** Um arquivo por componente novo ou trocado: folha de convite (compartilhar, copiar, cancelar, email falhou, reenvio), fluxo dos passos (os dois caminhos, pular, retomar, foco, sem envio em dobro), tela do convite, confirmação, aviso de outro email, cartão, aviso em Lançamentos e Divisão em espera. Atualizar os que fixavam o fluxo antigo (`WelcomeScreen`, `AcceptInvitation`, `BeforeYouStartScreen`, `MembersScreen`, `OrganizerSwitcher`, `SplitScreen`). Rodar.

- [x] **Step 21: Testes de ponta a ponta (NFR1, NFR3, NFR4).** Em `e2e/onboarding/`, com o axe em cada tela nova:
  - quem convida: de "Como você vai usar?" ao convite enviado, contando no máximo 4 toques e 2 campos, e o cartão em espera;
  - quem é convidado sem conta: tela do convite, cadastro, confirmação em outro aparelho, "Você entrou em Casa", renda e a Divisão liberada dos dois lados;
  - "Só para mim", com pular e retomar;
  - convite com outro email: sair, entrar com a conta certa e entrar no organizador;
  - primeiro acesso com os textos por aceitar e convite aberto (o trecho do Google que dá para rodar no local);
  - cartão dispensado não volta em outro aparelho.

  Atualizar `e2e/support/organizers.ts`, `e2e/u3/invite.spec.ts`, `e2e/u4-balance/welcome.spec.ts` e os demais que dependem do fluxo antigo, sem tirar nada do que eles conferem. `e2e/homologacao/entrega.spec.ts` continua chegando a `/painel` sem mudança (NFR5).

- [x] **Step 22: Suíte inteira, tipos, lint e formatação.** `npm run verify`, corrigindo o que aparecer, sem mexer no piso de cobertura. Depois, `graphify update .`.

- [x] **Step 23: Documentação.**
  - `docs/operacao/liberacao.md`: as conferências deste trabalho, com o teste das 3 duplas (NFR6) e a leitura da política de privacidade em vigor contra os dois dados novos;
  - comentários de cabeçalho dos arquivos alterados citando a intenção 261220 e os FR.

## Rastreio

| Requisito | Passos |
| --- | --- |
| FR1.1 a FR1.7 | 2, 4, 6, 7, 12, 13, 16, 20, 21 |
| FR2.1, FR2.2 | 16, 20 |
| FR2.3 | 14, 15, 20, 21 |
| FR3.1 a FR3.7 | 8, 11, 14, 16, 20, 21 |
| FR4.1 a FR4.7 | 9, 10, 11, 17, 20, 21 |
| FR5.1 a FR5.6 | 2, 4, 6, 7, 12, 18, 20, 21 |
| FR6.1 a FR6.4 | 13, 19, 20 |
| NFR1 | 16, 17, 21 |
| NFR2 | 2, 3, 8, 11, 17 |
| NFR3 | 16, 20, 21 |
| NFR4 | 9, 11, 21, 22 |
| NFR5 | 18, 21; Lighthouse do `deliver.yml` depois do merge |
| NFR6 | 23; teste com as duplas em homologação, feito por você |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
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
  "input_sha256": "sha256:659eeafd0f30d494769a14c4e83a9b19b2edf307f334337a60dc7f241f6e15b0",
  "contract_sha256": "sha256:f7beb30365b91b6647b1c452d04cc9a4d3acdc03e181f7afd85dbbebd4e5fd9a"
}
```
