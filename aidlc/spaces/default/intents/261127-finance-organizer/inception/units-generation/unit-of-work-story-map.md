# Mapa de Histórias por Unidade — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- As histórias US1.1–US6.3 de `inception/user-stories/stories.md`.
- As unidades de `unit-of-work.md`.
- Os requisitos de `inception/requirements-analysis/requirements.md`.
- As telas T1–T13 de `inception/refined-mockups/mockups.md` e os componentes de `inception/refined-mockups/interaction-spec.md`.
- A posse das entidades em `inception/domain-design/components.md` e as decisões de `inception/domain-design/decisions.md`.

**Como ler:**
- Cada linha é uma história.
- Uma unidade aparece numa linha só quando implementa parte da história. Cada unidade citada cobre, no seu Functional Design, todos os critérios de aceitação daquela história.
- Todas as unidades são `service` e constroem as próprias telas. Por isso nenhuma linha precisa da coluna "Reached through".

## Histórias e unidades

| Story | Units | Directories |
|---|---|---|
| US1.1 | U1 | u1-walking-skeleton |
| US1.2 | U7 | u7-account |
| US1.3 | U7 | u7-account |
| US1.4 | U7 | u7-account |
| US1.5 | U1 | u1-walking-skeleton |
| US1.6 | U7 | u7-account |
| US2.1 | U1 | u1-walking-skeleton |
| US2.2 | U4 | u4-ledger |
| US2.3 | U4 | u4-ledger |
| US2.4 | U4 | u4-ledger |
| US2.5 | U4 | u4-ledger |
| US2.6 | U4 | u4-ledger |
| US2.7 | U2 | u2-categories |
| US2.8 | U2 | u2-categories |
| US2.9 | U4 | u4-ledger |
| US2.10 | U4 | u4-ledger |
| US2.11 | U4 | u4-ledger |
| US2.12 | U4 | u4-ledger |
| US2.13 | U4 | u4-ledger |
| US3.1 | U5 | u5-monthly-overview |
| US3.2 | U5 | u5-monthly-overview |
| US3.3 | U5 | u5-monthly-overview |
| US3.4 | U1; U4; U6 | u1-walking-skeleton; u4-ledger; u6-income-split |
| US4.1 | U3 | u3-organizers |
| US4.2 | U3 | u3-organizers |
| US4.3 | U3 | u3-organizers |
| US4.4 | U3; U5 | u3-organizers; u5-monthly-overview |
| US4.5 | U3; U6 | u3-organizers; u6-income-split |
| US4.6 | U3; U6 | u3-organizers; u6-income-split |
| US4.7 | U3; U2; U4; U6 | u3-organizers; u2-categories; u4-ledger; u6-income-split |
| US4.8 | U1; U3 | u1-walking-skeleton; u3-organizers |
| US5.1 | U6 | u6-income-split |
| US5.2 | U6 | u6-income-split |
| US5.3 | U6 | u6-income-split |
| US5.4 | U6 | u6-income-split |
| US5.5 | U6 | u6-income-split |
| US5.6 | U6 | u6-income-split |
| US6.1 | U5 | u5-monthly-overview |
| US6.2 | U7; U2; U3; U4; U6 | u7-account; u2-categories; u3-organizers; u4-ledger; u6-income-split |
| US6.3 | U7 | u7-account |

## Histórias que cruzam unidades

| Story | O que cada unidade faz |
|---|---|
| US3.4 | U1: a lista do mês, do mais recente ao mais antigo, com data, categoria, valor e o erro "Não foi possível carregar. Tentar de novo."; U4: as marcas "recorrente" e "n/N"; U6: a marca "dividida/individual" (AC3.4.2). |
| US4.4 | U3: o seletor, a troca de organizador e o registro rápido no organizador escolhido; U5: o saldo do mês de cada organizador no seletor (AC4.4.1). |
| US4.5 | U3: sair, ex-membro e o seletor sem o organizador; U6: apagar a renda e a preferência da participação que terminou. |
| US4.6 | U3: remover, ex-membro e a recusa para quem não é dono; U6: apagar a renda e a preferência da participação removida. |
| US4.7 | U3: a confirmação com quantos lançamentos e membros e a publicação de `OrganizerDeleted`; U2, U4 e U6: a limpeza de categorias, lançamentos, séries, compras e rendas do organizador apagado. |
| US4.8 | U1: Row Level Security e testes de não membro nas tabelas da fatia fina, e o registro de erros sem dados pessoais; U3: "não encontrado" para quem não é membro de um organizador compartilhado. |
| US6.2 | U7: a confirmação com "EXCLUIR", apagar perfil e aceites, publicar `AccountDeleted` e o teste de ponta a ponta; U3: ex-membro, posse e espaço pessoal; U4: os cartões e os dados do espaço pessoal; U2: as categorias do espaço pessoal; U6: a renda. |

**Responsabilidades que valem para todas as unidades:**
- **Isolamento (NFR3, AC4.8.2):** toda unidade que cria uma tabela com dados de organizador cria as suas regras de Row Level Security e os testes de não membro.
- **Telas:** os estados de vazio, carregando e erro (FR10.3) e WCAG 2.1 AA (NFR8) valem para as telas de cada unidade.
- **Dados sensíveis:** nenhum dado pessoal ou financeiro vai para logs, URLs ou mensagens de erro (NFR7, NFR13).

## Telas e controles por unidade

Cada tela e cada controle de `mockups.md` e `interaction-spec.md` pertence a uma unidade que diz, em `unit-of-work.md`, que o constrói.

| Tela ou controle | Unidades |
|---|---|
| T1 Entrar e criar conta | U1 (email, validação, email não confirmado); U3 (faixa de convite); U7 (Entrar com Google, caixa de aceite e leitura da política e dos termos) |
| T2 Recuperar senha | U7 |
| T3 Início | U1 (lista, vazio e carregando); U5 (BalanceCard com saldo, entradas e saídas) |
| T4 Registro rápido (QuickAdd) | U1 (caminho mínimo e toast "Gasto registrado."); U2 (as 5 mais usadas e "Mais"); U4 (Entrada, "Hoje · Casa", "Mais opções", recorrente, parcelamento, prévia, cadastro de cartão por cima, "Desfazer", "Salvando…", "Tentar de novo"); U6 ("Dividida / Individual") |
| T5 Lançamentos e barra de abas | U1 (lista por dia, TransactionRow, 50 por vez, aba Lançamentos, botão (+)); U3 (autor e "ex-membro", aba Membros); U4 (marcas "recorrente" e "n/N"); U5 (MonthNav, aba Resumo); U6 (marca "dividida/individual", aba Divisão) |
| T6 Editar lançamento | U4 (tela, Salvar, Excluir, "Descartar alterações?", recorrente e parcelada); U6 (Individual ou Dividida) |
| T7 Resumo (BalanceCard, CategoryBars, MonthlyBars, MonthNav) | U5 |
| T8 Divisão e IncomeDialog | U6 |
| T9 Cartões | U4 |
| T10 Categorias | U2 |
| T11 Recorrentes | U4 |
| T12 Membros | U3 |
| T13 Perfil | U1 (tela com nome e email); U2 (Categorias); U4 (Cartões, Lançamentos recorrentes); U5 (Exportar meus dados); U7 (Tema, Privacidade e dados, Sair, Excluir minha conta) |
| Topo e OrganizerSwitcher | U1 (nome do organizador atual e acesso ao Perfil); U3 (OrganizerSwitcher, criar e trocar); U5 (saldo de cada organizador) |
| ConfirmDialog | U4 (excluir lançamento e compra); U3 (sair, remover, apagar organizador); U7 (excluir conta com "EXCLUIR") |
| Tema claro e escuro | U1 (tokens dos dois temas, seguindo o aparelho); U7 (fixar Claro ou Escuro no Perfil) |

## Ordem de implementação dentro de cada unidade

Esta ordem vale só dentro de cada unidade. A ordem entre as unidades é decidida no Delivery Planning.

- **U1:**
  1. Projeto, publicação na Vercel, bancos e SharedKernel.
  2. Account e SignInArea com email (US1.1).
  3. Organizers e Categories mínimos, com o espaço pessoal e a lista padrão (US1.5).
  4. Ledger e o registro pelo caminho mínimo (US2.1).
  5. A lista do mês (US3.4).
  6. Testes de não membro (US4.8, parte pessoal).
- **U2:**
  1. A gestão das categorias (US2.8).
  2. As 5 mais usadas no registro rápido (US2.7).
  3. A reação a `OrganizerDeleted` (US4.7, US6.2).
- **U3:**
  1. Criar organizador (US4.1).
  2. Seletor e troca (US4.4).
  3. Convidar (US4.2).
  4. Aceitar (US4.3).
  5. Sair (US4.5).
  6. Remover (US4.6).
  7. Apagar (US4.7).
  8. Isolamento entre membros (US4.8).
  9. A reação a `AccountDeleted` (US6.2).
- **U4:**
  1. Receita (US2.2).
  2. Data, descrição e organizador (US2.3).
  3. Não duplicar e não perder (US2.6).
  4. Desfazer (US2.4).
  5. Editar e excluir (US2.5).
  6. Recorrentes e "garantir o mês" (US2.9).
  7. Alterar e encerrar recorrentes (US2.10).
  8. Cartões (US2.11).
  9. Parcelados (US2.12).
  10. Editar e excluir parcelados (US2.13).
  11. As marcas na lista (US3.4).
  12. As reações (US4.7, US6.2).
- **U5:**
  1. Saldo do mês e navegação (US3.1).
  2. Por categoria (US3.2).
  3. 6 meses (US3.3).
  4. Saldo no seletor (US4.4).
  5. Exportação CSV (US6.1).
- **U6:**
  1. Renda e visibilidade (US5.1).
  2. Sugestão e renda pendente (US5.2).
  3. Dividida ou individual (US5.3).
  4. Cotas (US5.4).
  5. Mês com renda faltando (US5.5).
  6. Mês passado (US5.6).
  7. Marca na lista (US3.4).
  8. As reações (US4.5, US4.6, US4.7, US6.2).
- **U7:**
  1. Política e termos (US1.6).
  2. Google (US1.2).
  3. Recuperar a senha (US1.3).
  4. Sessão e sair (US1.4).
  5. Perfil e privacidade (US6.3).
  6. Exclusão da conta e o teste de ponta a ponta (US6.2).

## Conferência da cobertura

- **Histórias:** as 40 histórias (US1.1–US6.3) têm ao menos uma unidade.
- **Unidades:** todas as 7 unidades aparecem em pelo menos uma linha.
  - U1: 5 histórias.
  - U2: 4 histórias.
  - U3: 9 histórias.
  - U4: 13 histórias.
  - U5: 5 histórias.
  - U6: 11 histórias.
  - U7: 6 histórias.
- **Fora das histórias:** NFR10, NFR11 e NFR12 ficam fora das histórias, como registrado em `stories.md`, e são tratados nas etapas de requisitos não funcionais, de CI e de operação.
