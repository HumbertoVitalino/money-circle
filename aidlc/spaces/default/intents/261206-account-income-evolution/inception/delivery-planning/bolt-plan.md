# Plano de Bolts — Dinheiro no nível da pessoa

**Entradas:**
- **Unidades e grafo:**
  - `inception/units-generation/unit-of-work.md` (unit-of-work): U1 a U7, com tamanho e responsabilidades;
  - `unit-of-work-dependency.md` (unit-of-work-dependency): o grafo;
  - `unit-of-work-story-map.md` (unit-of-work-story-map): histórias e telas de cada unidade.
- **Requisitos, histórias e telas:**
  - `inception/requirements-analysis/requirements.md` (requirements), em especial NFR1 (3 s no 4G) e NFR10 (entrega por fatia);
  - `inception/user-stories/stories.md` (stories);
  - `inception/refined-mockups/mockups.md` (mockups), telas R1 a R14.
- **Componentes e contratos:** `inception/domain-design/components.md` (components) e `inception/contract-design/contract-summary.md` (contract-summary), com as V2 que entram em cada unidade e as perguntas em aberto.
- **Práticas da equipe:** `inception/practices-discovery/team-practices.md` (team-practices) e `team.md`. Elas definem a fatia fina primeiro, uma branch por fatia, merge commit e testes depois de cada camada.
- **Respostas:** Q1 a Q4 de `delivery-planning-questions.md`, confirmadas no resumo.

Um **Bolt** é uma passada de construção sobre uma parte do trabalho que termina em algo funcionando: desenho funcional, código, testes e a conferência no fim. A **fatia fina** (*walking skeleton*) é o primeiro Bolt: a menor parte que prova que a mudança se liga de ponta a ponta no produto que já existe.

## Como a construção roda

- **Sete Bolts, uma unidade por Bolt (Q2), um de cada vez.** A construção está marcada como `unit-major`, `serial` e com conferência no fim de cada unidade. Cada Bolt passa pelas etapas de construção da sua unidade antes do próximo começar.
- **Ordem:** U1 → U2 → U3 → U4 → U5 → U6 → U7. U2 vem antes de U3 (Q1). O resto da ordem é obrigado pelo grafo e pela ordem das fatias da Definição de Escopo.
- **Quem constrói:** você com o agente desenvolvedor do AI-DLC, em todos os Bolts (`team-allocation.md`).
- **Conferência de cada Bolt:** `npm run verify`, que roda tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura. O comando é confirmado com você antes da construção.

## Sequência

| # | Bolt | Unidade | Fatia | Branch | Pull request em `develop` | Fatia fina |
|---|---|---|---|---|---|---|
| 1 | B1 Renda do perfil na Divisão | U1 `u1-thin-slice` | 1 | `feature/slice-1-core` | PR 1 (só U1) | Sim |
| 2 | B2 Renda do mês | U2 `u2-personal-income` | 1 | `feature/slice-1-core` | PR 2 (U2 a U4) | — |
| 3 | B3 De quem é | U3 `u3-expense-ownership` | 1 | `feature/slice-1-core` | PR 2 | — |
| 4 | B4 Saldo e painel | U4 `u4-personal-balance` | 1 | `feature/slice-1-core` | PR 2 | — |
| 5 | B5 Cartão compartilhado | U5 `u5-shared-cards` | 2 | `feature/slice-2-shared-cards` | PR 3 | — |
| 6 | B6 Caixinhas | U6 `u6-savings` | 3 | `feature/slice-3-savings` | PR 4 | — |
| 7 | B7 VR/VA e textos legais | U7 `u7-benefits` | 4 | `feature/slice-4-benefits` | PR 5 | — |

Depois de B7, um pull request de `develop` em `main` leva as quatro fatias para a produção (`team.md`, Deployment).

```mermaid
flowchart LR
  B1["B1 U1 fatia fina"] --> PR1(["PR 1 em develop: homologação"])
  PR1 --> B2["B2 U2"] --> B3["B3 U3"] --> B4["B4 U4"] --> PR2(["PR 2: homologação"])
  PR2 --> B5["B5 U5"] --> PR3(["PR 3: homologação"])
  PR3 --> B6["B6 U6"] --> PR4(["PR 4: homologação"])
  PR4 --> B7["B7 U7"] --> PR5(["PR 5: homologação"])
  PR5 --> MAIN(["develop em main: produção"])
```

Texto alternativo: B1 vira o PR 1 e é publicado em homologação. B2, B3 e B4 vêm em seguida e viram o PR 2. B5, B6 e B7 viram, cada um, o seu PR. No fim, `develop` é promovida para `main`, que publica em produção.

## O que vale para todo Bolt (Definição de Pronto comum)

Um Bolt está pronto quando:
1. o desenho funcional, os requisitos não funcionais e o código da unidade estão aprovados;
2. cada camada tem os seus testes, escritos logo depois dela: unidade, componente, integração contra o Supabase local com as migrações reaplicadas do zero, e ponta a ponta com o axe nas telas novas;
3. `npm run verify` passa inteiro, com cobertura de linhas de pelo menos 80%;
4. toda tabela nova tem RLS ligada e forçada, com o teste de "outra pessoa não lê nem muda";
5. a unidade entra na ordem de `AccountDeleted` (ADR-018), e o `x-subscribers` do catálogo e o teste `subscribersOf("AccountDeleted")` estão atualizados;
6. os dublês em `src/testing/in-memory.ts` refletem cada mudança de banco, e as regras que existem em TypeScript e SQL têm teste de equivalência;
7. as V1 que a unidade substitui não têm mais consumidores (`contract-summary.md`, Regras de dono e de mudança);
8. você aprovou a conferência da unidade.

Quando o Bolt fecha uma fatia, valem também:
- o pull request em `develop` com o CI verde e merge commit;
- `entrega-homologacao` verde depois do merge;
- a conferência da fatia em homologação.

## B1 — Renda do perfil na Divisão (U1, fatia fina)

- **Unidades:** U1.
- **Fatia fina:** sim. Prova, sobre o produto que já existe:
  - o componente novo PersonalIncome, com porta, tabelas e RLS;
  - a função restrita `app.month_split` lendo a renda do perfil;
  - a migração única que descarta a renda por vínculo e as entradas;
  - a `LedgerPortV2` só com gastos;
  - o congelamento ao sair, com a marca do `app.end_membership` (contrato 16);
  - a publicação pelo `deliver.yml` em homologação.
- **Pronto quando:** a Definição de Pronto comum, mais:
  - PR 1 só com U1, CI verde e merge em `develop`;
  - `entrega-homologacao` verde;
  - a conferência em homologação feita e aprovada por você antes de B2.
- **Risco tratado cedo (Q4 B):** antes do merge, um teste de integração aplica a migração sobre dados de demonstração, com rendas, receitas e lançamentos de entrada. Ele confere o que some e o que fica. Depois do merge, você confere a homologação.
- **O que prova:** a renda informada no perfil chega à Divisão de um organizador compartilhado em homologação. A migração roda sozinha no merge, e a primeira entrega continua funcionando: entrar, registrar um gasto e vê-lo na lista.
- **Demonstração:** em homologação, duas contas num organizador compartilhado.
  1. Cada uma informa uma fonte em Perfil > Rendimentos.
  2. A Divisão do mês mostra as proporções.
  3. Com uma das contas sem renda, a Divisão fica "esperando" e diz quem falta.
  4. O registro rápido só oferece gasto.
- **Histórias:** US1.1, US1.2, US1.5 e a parte de U1 em US7.1 e US7.2.

## B2 — Renda do mês (U2)

- **Unidades:** U2.
- **Pronto quando:** a Definição de Pronto comum. Fica na branch da fatia 1, sem pull request próprio.
- **O que prova:** ajustar um mês muda só aquele mês e a Divisão dele. Um mês congelado não muda. A entrada avulsa soma na renda da pessoa e fica fora da Divisão. Com isso a lacuna aceita da fatia fina deixa de existir.
- **Demonstração:**
  1. Ajustar março para zero: a Divisão de março muda, e a de abril continua com o valor padrão.
  2. Desfazer o ajuste.
  3. Lançar uma entrada avulsa no Perfil.
- **Histórias:** US1.3, US7.1, US7.2.

## B3 — De quem é (U3)

- **Unidades:** U3.
- **Pronto quando:** a Definição de Pronto comum, mais:
  - o teste de integração da confirmação por papel: quem lançou, o membro nomeado, outro membro, não membro e UPDATE direto na coluna;
  - a migração de `split_mode` para `ownership` conferida sobre dados existentes.
- **O que prova:**
  - um gasto "Só de [nome]" espera a confirmação de quem foi nomeado;
  - o banco recusa a confirmação por qualquer outro caminho;
  - a Divisão passa a somar só os gastos divididos.
- **Demonstração:**
  1. A lança um gasto "Só de B".
  2. B vê "aguardando sua confirmação" e confirma.
  3. Outro gasto é recusado, e A decide o que fazer com ele.
  4. A muda o valor, e o gasto volta a pedir confirmação.
- **Histórias:** US2.1, US2.2, US2.3, US7.1.

## B4 — Saldo e painel (U4)

- **Unidades:** U4.
- **Risco tratado cedo (Q4 A):** o teste de desempenho do ADR-012 vem logo depois da porta do PersonalBalance, antes das telas. Ele mede 36 meses e 3 organizadores, com o limite de 3 s no 4G ou 1 s de servidor. Se passar do critério, entra o resumo guardado por mês, que a porta já permite (pergunta em aberto do contrato 5), antes do painel ser construído.
- **Pronto quando:** a Definição de Pronto comum, mais:
  - o teste de desempenho dentro do critério;
  - PR 2 (U2 a U4) com CI verde e merge em `develop`;
  - `entrega-homologacao` verde;
  - a conferência da fatia 1 inteira em homologação.
- **O que prova:**
  - o saldo de cada mês fecha em centavos pela fórmula do ADR-012;
  - mudar um mês passado recalcula os seguintes;
  - o painel abre em até 3 s (NFR1);
  - o topo do organizador mostra as saídas e a minha parte.
- **Demonstração:** aceite e boas-vindas, com o patrimônio informado ou "Fazer depois". Depois:
  - o painel com o saldo, os gastos por organizador e por categoria;
  - a lista do mês com filtros;
  - as Pendências com confirmações e Divisões em espera;
  - um gasto antigo editado e o saldo dos meses seguintes atualizado.
- **Histórias:** US1.4, US3.1 a US3.5, US7.1, US7.2.

## B5 — Cartão compartilhado (U5)

- **Unidades:** U5.
- **Riscos tratados cedo (Q4 C e D):**
  - D: o desenho funcional fecha a regra da parte da convidada (FR13.4) e o mês da compra em organizador que a pessoa deixou. São as perguntas em aberto dos contratos 2, 6 e 13. Nenhum código de fatura é escrito antes disso.
  - C: o teste de integração da `app.card_invoice` vem logo depois da função, antes das telas. Ele confere o que ela nunca devolve, o invariante do total e os papéis: dono, convidada ativa, convite pendente, compartilhamento encerrado e não membro.
- **Pronto quando:** a Definição de Pronto comum, mais:
  - a `AccountPortV1` sem consumidores;
  - o `personId` em `MembershipEnded` conferido fora de qualquer log;
  - PR 3 com CI verde, merge em `develop`, `entrega-homologacao` verde e conferência em homologação.
- **O que prova:**
  - a convidada vê o total da fatura e os itens que pode ver, e nunca um detalhe do Pessoal do dono;
  - a compra conta no saldo pelo mês da fatura;
  - pagamento e repasse não mudam o saldo.
- **Demonstração:**
  1. O dono cria o cartão e convida; a convidada aceita em Pendências.
  2. As duas pessoas lançam compras.
  3. Cada uma abre a fatura e vê os seus itens e uma soma do que não pode ver.
  4. O dono registra o pagamento, e a convidada registra o repasse.
- **Histórias:** US4.1 a US4.6, US7.1, US7.2.

## B6 — Caixinhas (U6)

- **Unidades:** U6.
- **Pronto quando:** a Definição de Pronto comum, mais PR 4 com CI verde, merge em `develop`, `entrega-homologacao` verde e conferência em homologação.
- **Em paralelo, fora do código (Q3):** os preparativos de produção que não dependem dos textos novos:
  - o projeto Supabase de produção;
  - as variáveis e segredos;
  - o domínio;
  - o backup;
  - o DMARC.

  Ficam em `external-dependency-map.md`.
- **O que prova:** aplicar tira do saldo, e resgatar devolve. O patrimônio total é o saldo mais as caixinhas.
- **Demonstração:** criar uma caixinha, aplicar acima do saldo, resgatar parte, atualizar o valor e arquivar com zero.
- **Histórias:** US5.1, US7.1, US7.2.

## B7 — VR/VA e textos legais (U7)

- **Unidades:** U7.
- **Pronto quando:** a Definição de Pronto comum, mais:
  - os textos legais novos publicados em homologação;
  - a conta de teste de homologação aceitou a versão nova, senão a conferência para em "Antes de começar" (`operacao-e-entrega.md`);
  - PR 5 com CI verde, merge em `develop`, `entrega-homologacao` verde e conferência em homologação.
- **Em paralelo, fora do código (Q3):** assim que os textos ficarem prontos, começam a revisão jurídica, com o Brevo como operador, e a publicação da tela de consentimento do Google de produção.
- **O que prova:**
  - um gasto pago com VR ou VA não muda o saldo nem a Divisão;
  - o banco recusa pagar com o benefício de outra pessoa ou fora de Só minha;
  - toda conta aceita os textos novos antes de continuar.
- **Demonstração:**
  1. Criar o VR e lançar uma recarga.
  2. Lançar um gasto pago com VR num organizador compartilhado (fica travado em Só minha).
  3. O saldo não muda.
  4. "Onde gastei" mostra o organizador e a categoria.
- **Histórias:** US6.1, US6.2, US6.3, US7.1, US7.2.

## Promoção para produção

Depois de B7, com a lista de `docs/operacao/liberacao.md`:
- o backup de produção do dia, porque o pull request traz migração;
- os preparativos de produção prontos, incluindo a revisão jurídica e a tela de consentimento do Google;
- `entrega-homologacao` verde em `develop`.

Então o pull request de `develop` em `main` publica tudo de uma vez. A migração única de U1 roda na produção sem dados, porque a produção nunca foi publicada (`team.md`, exceção declarada).

## Cobertura

- **Histórias.** As 25 têm Bolt:
  - US1.1, US1.2, US1.5 → B1;
  - US1.3 → B2;
  - US2.1 a US2.3 → B3;
  - US1.4 e US3.1 a US3.5 → B4;
  - US4.1 a US4.6 → B5;
  - US5.1 → B6;
  - US6.1 a US6.3 → B7;
  - US7.1 e US7.2 → em todos os Bolts.
- **Telas.** R1 a R14 seguem a tabela de telas por unidade de `unit-of-work-story-map.md`.
- **NFR10.** Cada fatia entra por pull request com o CI verde e é publicada em homologação, e a fatia fina tem pull request próprio. Isso fica coberto pelos PRs 1 a 5.
