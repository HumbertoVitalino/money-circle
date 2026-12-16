# Perguntas — Desenho de Contratos

**Entradas:**
- `inception/units-generation/unit-of-work.md`: U1 a U7, todas `service`, publicadas juntas;
- `inception/units-generation/unit-of-work-dependency.md`: o grafo e os pontos de integração;
- `inception/domain-design/components.md` e `decisions.md`: ADR-011 a ADR-018;
- `inception/requirements-analysis/requirements.md`;
- os contratos que já existem no código: as portas em `src/*/contracts/*.v1.ts`, os eventos em `src/platform/events/catalog.asyncapi.yaml` e as regras de mudança do contrato da primeira entrega.

## Já definido (não perguntado de novo)

- **Sem API externa.** O único cliente continua sendo o navegador da própria aplicação, servido pelo mesmo deploy, por Server Actions.
- **Mecanismos.** Continuam os mesmos da primeira entrega:
  - portas TypeScript no mesmo processo (`*PortV1`), com a sessão da pessoa;
  - eventos no mesmo processo e na mesma transação, descritos no catálogo AsyncAPI;
  - erros tipados por `Result`;
  - funções restritas do banco para as leituras que cruzam donos (ADR-017).
- **Dono.** O componente provedor é dono da porta e dos eventos que publica. O contrato fica em `src/<componente>/contracts/`.
- **Mudança que acrescenta.** Um campo opcional, uma operação nova ou um assinante novo não mudam a versão.
- **Falhas.**
  - Quem não é membro, ou não é dono, recebe `NOT_FOUND`.
  - Erro de entrada é `VALIDATION`.
  - Corrida é `CONFLICT`.
  - Qualquer falha de assinante desfaz a transação inteira.
  - Não há nova tentativa automática nem tempo limite entre componentes, porque tudo roda no mesmo processo e na mesma transação.
- **Ordem de `AccountDeleted`.** Segue o ADR-018, e o `x-subscribers` do catálogo é atualizado em cada unidade.
- **Portas novas.** São `PersonalIncomePortV1` (U1, com acréscimos em U2), `PersonalBalancePortV1` (U4), `CardsPortV1` (U5), `SavingsPortV1` (U6) e `BenefitsPortV1` (U7), mais uma porta pública do IncomeSplit (U4).

---

## Q1. [Arquitetura] Como tratar as mudanças que quebram contratos existentes?

Esta mudança quebra contratos que já existem:
- `TransactionViewV1.kind` deixa de ter entrada;
- `splitMode` vira `ownership`;
- `MonthTotalsV1.incomeCents` some do topo do organizador;
- `AccountPortV1.getCardClosingDay` sai do Account.

A regra da primeira entrega manda criar uma versão nova ao lado da atual.

A. Seguir a regra: criar `LedgerPortV2`, `MonthlyOverviewPortV2` e `AccountPortV2`, trocar os consumidores na mesma unidade que muda o contrato e apagar a V1 num pull request próprio, quando nada mais a usar (recomendado: é a regra combinada, e o TypeScript estrito mostra o que falta trocar)
B. Mudar a V1 no lugar, como exceção declarada, porque todas as unidades são publicadas juntas e não há consumidor de fora
C. Seguir a regra só no Ledger, que tem mais consumidores, e mudar no lugar as outras duas
X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Onde fixar a assinatura das funções restritas do banco?

São três novas (fatura, confirmação e gatilho do benefício) e seis que mudam (`app.month_split`, `app.freeze_split_on_exit`, `app.ensure_series_month`, `app.write_installments` e as de exclusão de conta). Algumas são usadas por mais de uma unidade: U3 muda o `app.month_split` que U1 reescreve, e U4, U5 e U7 leem os campos que U3 cria.

A. Aqui, como contratos de esquema compartilhado, com parâmetros, colunas devolvidas, quem pode chamar e o que nunca devolvem (recomendado: são fronteiras entre unidades, e a privacidade depende do que elas devolvem)
B. Só listar aqui e deixar a assinatura para o desenho funcional de cada unidade
X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Como o Cards sabe que o compartilhamento de um cartão acabou porque as duas pessoas deixaram de dividir um organizador?

Hoje o evento `MembershipEnded` leva o organizador, o vínculo e o motivo, mas não a pessoa, porque o vínculo encerrado perde a pessoa.

A. Acrescentar `personId` ao `MembershipEnded` (mudança que acrescenta, só no mesmo processo e nunca em log). O Cards reage, confere se dono e convidada ainda dividem algum organizador ativo e encerra o compartilhamento (recomendado: o compartilhamento muda de estado no mesmo momento, e a tela de cartões mostra "encerrado")
B. Não reagir ao evento: `canUseCard` e a função da fatura conferem a cada uso se os dois ainda dividem um organizador, e o compartilhamento é marcado encerrado na próxima leitura
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Sem API externa.** Os contratos são portas TypeScript no mesmo processo, eventos na mesma transação (AsyncAPI), erros tipados por `Result` e funções restritas do banco.
- **Versões (Q1).** Os contratos que quebram ganham uma V2 ao lado da V1:
  - `LedgerPortV2` (U1, com `kind` só de gasto; U3 acrescenta `ownership`, U5 o cartão e U7 o benefício);
  - `MonthlyOverviewPortV2` (U4, sem entradas no topo);
  - `AccountPortV2` (U5, sem cartões).

  Cada unidade troca os consumidores da sua V2, e a V1 sai num pull request próprio quando nada mais a usar.
- **Portas novas:**
  - `PersonalIncomePortV1` (U1, com acréscimos em U2);
  - `IncomeSplitPortV1` (U4: cotas da pessoa e Divisões em espera, sem renda);
  - `PersonalBalancePortV1` (U4);
  - `CardsPortV1` (U5);
  - `SavingsPortV1` (U6);
  - `BenefitsPortV1` (U7).
- **Funções restritas como contrato (Q2).** Cada função tem os parâmetros, o que devolve, quem pode chamar e o que nunca devolve:
  - novas: fatura, `app.answer_expense_confirmation` e o gatilho do benefício;
  - mudadas: `app.month_split`, `app.freeze_split_on_exit`, `app.ensure_series_month`, `app.write_installments` e exclusão de conta.
- **Eventos (Q3).**
  - Nenhum evento novo.
  - `MembershipEnded` ganha `personId` (só no mesmo processo, nunca em log), e o Cards reage encerrando o compartilhamento.
  - `AccountDeleted` ganha os assinantes novos na ordem do ADR-018.
- **Regras de mudança.** São as da primeira entrega, mais a lista de V1 a apagar e as perguntas em aberto que cada unidade fecha (por exemplo, o FR13.4 em U5).

- Looks correct
- Request changes

[Answer]: Looks correct
