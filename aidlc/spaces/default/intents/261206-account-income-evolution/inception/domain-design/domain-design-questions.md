# Desenho de Domínio — Perguntas

Entradas:
- `inception/requirements-analysis/requirements.md` (FR1 a FR17, NFR1 a NFR10);
- `inception/user-stories/stories.md` (US1.1 a US7.2);
- `inception/refined-mockups/mockups.md` e `interaction-spec.md`;
- a base de conhecimento do código: `codekb/money-circle/architecture.md` e `codekb/money-circle/component-inventory.md`;
- as decisões da primeira entrega (ADR-001 a ADR-010, intenção 261127-finance-organizer);
- `inception/practices-discovery/team-practices.md`.

## Já definido (não perguntado de novo)

- O estilo continua: monólito modular, com um módulo por contexto em `src/<modulo>/` (`domain/`, `application/`, `infrastructure/`, `contracts/`). Um módulo só lê e escreve as próprias tabelas e fala com os outros por portas versionadas e eventos na mesma transação (ADR-001, ADR-009; team-practices, Code Style).
- `app.month_split` continua sendo o único leitor da renda de outros membros, e a renda escondida nunca sai do banco (ADR-005; FR5.4).
- Toda tabela nova tem RLS ligada e forçada; os dados da pessoa ficam isolados por dono (`person_id = auth.uid()`), como `card` e `user_profile` hoje (FR17.1; NFR2; regra do projeto).
- A renda por vínculo (`monthly_income`) e os lançamentos de entrada saem numa migração só (FR4.2; team-practices, exceção declarada).
- Organizers e Categories mudam pouco: Categories só deixa de oferecer categorias de entrada (FR4.2).
- O formato de entrega (um app, uma publicação) é decidido na etapa seguinte, Geração de Unidades.

## Q1. [Arquitetura] Onde ficam os dados de dinheiro da pessoa (rendimentos, caixinhas e VR/VA)?

A revisão dos requisitos deixou isso para cá (raid-log R7). Hoje não existe nada no nível da pessoa além do perfil e dos cartões.

A. Um componente por área, na ordem das fatias: **PersonalIncome** (fontes, ajustes do mês e entradas avulsas, fatia 1), **Savings** (caixinhas, fatia 3) e **Benefits** (VR/VA, fatia 4), cada um com tabelas próprias isoladas por dono
B. Um componente só, **PersonalFinance**, dono de tudo isso, com tabelas isoladas por dono
C. Guardar tudo no organizador Pessoal, com a RLS por organizador que já existe
D. Ainda não definido
X. Other (please specify)

Prós e contras:
- A: cada fatia mexe num módulo só, e cada um muda no seu ritmo; custa três esqueletos de módulo.
- B: menos esqueleto; o módulo cresce a cada fatia e mistura regras que não mudam juntas.
- C: reaproveita a RLS existente; mas o Pessoal é um organizador, a renda ficaria presa a ele, e a exclusão e o compartilhamento do Pessoal teriam de tratar dados que não são de organizador.

[Answer]: A

## Q2. [Arquitetura] Quem calcula o saldo da pessoa e monta o painel geral?

O saldo soma a parte da pessoa em todos os organizadores, as entradas e as aplicações (FR7), e o painel mostra isso por organizador, por categoria e em lista (FR8).

A. Um componente novo, **PersonalBalance**, dono do patrimônio informado (o início do saldo), que calcula o saldo e monta o painel lendo os outros pelas portas; o MonthlyOverview continua só do organizador
B. Estender o MonthlyOverview para também ser da pessoa, com o patrimônio guardado nele
C. Dois componentes: **PersonalBalance** (patrimônio e saldo) e **Dashboard** (só monta o painel e as pendências)
D. Ainda não definido
X. Other (please specify)

Prós e contras:
- A: segue a oportunidade apontada no código ("leitura agregada por pessoa como porta própria"); um lugar só para a fórmula do saldo.
- B: menos módulos; mas mistura a visão do organizador com a da pessoa, que mudam por motivos diferentes.
- C: separa o cálculo da tela; mas o painel é quase todo o saldo, e o segundo módulo ficaria fino.

[Answer]: A

## Q3. [Arquitetura] Onde ficam os cartões compartilhados, a fatura, o pagamento e o repasse?

Hoje os cartões ficam no Account e só servem para encaixar parcelas (ADR-006 da primeira entrega).

A. Um componente novo, **Cards**, que recebe os cartões do Account e passa a ser dono do compartilhamento, dos pagamentos e dos repasses; a fatura é calculada a partir das compras do Ledger
B. Os cartões continuam no Account, e um componente novo, **CardInvoices**, cuida do compartilhamento, da fatura, do pagamento e do repasse
C. Tudo no Ledger, junto das compras
D. Ainda não definido
X. Other (please specify)

Prós e contras:
- A: um dono só para o cartão e tudo o que gira em volta dele; custa mover `card` e o `AccountPortV1.getCardClosingDay` (com a porta antiga mantida até a troca).
- B: não mexe no Account; mas o cartão e o compartilhamento dele ficariam em dois donos.
- C: menos portas; mas o Ledger já é o maior módulo, e pagamento e repasse não são lançamentos.

[Answer]: A

## Q4. [Arquitetura] Onde fica o "de quem é" do gasto e a confirmação de "Só de [nome]"?

A. No Ledger: o `split_mode` vira um "de quem é" com três valores (dividida, de quem lançou, de outro membro), mais a pessoa nomeada e a situação da confirmação, no próprio lançamento
B. Num componente novo, **ExpenseConfirmation**, dono dos pedidos de confirmação, que o Ledger consulta
C. Ainda não definido
X. Other (please specify)

Prós e contras:
- A: a confirmação nasce, muda e morre com o lançamento (editar pede de novo, apagar some); a base do código já recomenda tratar o `split_mode` como um domínio de valores único.
- B: deixa o Ledger menor; mas cada edição de gasto precisaria coordenar dois donos na mesma transação.

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Cinco componentes novos: **PersonalIncome** (fontes, ajustes e entradas avulsas), **Savings** (caixinhas), **Benefits** (VR/VA), **PersonalBalance** (patrimônio, saldo e painel) e **Cards** (cartões, compartilhamento, pagamento e repasse). Os dados da pessoa ficam em tabelas isoladas por dono (Q1, Q2, Q3).
- O Ledger passa a guardar só gastos e ganha o "de quem é" com três valores, a pessoa nomeada e a situação da confirmação (Q4).
- O IncomeSplit perde a renda por vínculo e passa a usar a renda do perfil só dentro do banco (`app.month_split` e o congelamento), mantendo o consentimento e a visibilidade por organizador.
- O MonthlyOverview continua só do organizador e sem renda; a "minha parte" do topo do organizador vem do PersonalBalance.
- Para não criar dependências circulares: o Ledger consulta o Cards (fechamento e permissão de usar o cartão), e o Cards monta a fatura por uma função restrita no banco, que também esconde o Pessoal do outro; o Benefits lê os gastos do Ledger, e o Ledger não chama o Benefits (o dono do benefício é conferido no banco).
- Account perde os cartões e continua com perfil, aceites e exclusão; a exclusão de conta avisa os componentes novos por evento.
- As decisões viram ADRs numerados a partir de ADR-011, continuando os da primeira entrega.

- Looks correct
- Request changes

[Answer]: Looks correct
