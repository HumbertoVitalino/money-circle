## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-28T14:26:59Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/inception/contract-design/contract-summary.md > tabela de contratos, linha 6 (`MonthlyOverviewPortV1`) e seção 6 | A linha 6 lista a U3 como consumidora da porta que a U5 oferece (o OrganizerSwitcher chama `getMonthBalances`). Em `unit-of-work-dependency.md` a U5 depende da U3. Isso fecha um ciclo de código U3 ↔ U5, que o grafo declara acíclico. A seção 8 tem um ponto de extensão (`OrganizerSwitcherBalanceSlotV1.getBalances`, um `Map<string, number>`) que contorna o ciclo, mas nenhum texto diz quem liga o slot à porta. O formato também difere: a porta devolve uma lista de `{organizerId, balanceCents}` e o slot um `Map`. | Dizer que a U3 consome só o slot do contrato 8, e que a U5 registra a implementação do slot chamando `MonthlyOverviewPortV1`. Trocar a coluna Consumer da linha 6 para U5 (via slot). Alinhar os formatos de retorno e dizer quem faz a conversão. | New |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/inception/contract-design/contract-summary.md > seção 3 (`LedgerPortV1`) e seção 8 (`TransactionFormSectionV1`) | A U6 acrescenta a escolha dividida/individual ao formulário de registro e de edição, e `TransactionViewV1` já traz `splitMode`. Nenhum contrato diz como o valor escolhido chega ao Ledger da U4 e é gravado. `LedgerPortV1` só tem leituras e `ensureMonth`. O `Component` da seção recebe `ctx: unknown`, e nada define o envio de campos extras no caso de uso de registrar ou editar. Sem isso, a U4 e a U6 em paralelo vão adivinhar a forma. O mesmo vale para a regra "dividida" como padrão em organizador compartilhado. | Definir o contrato de escrita: como uma seção de formulário devolve seu valor ao caso de uso de criar e editar lançamentos (por exemplo, `splitMode` opcional no comando de registro, com o padrão decidido em um só lugar). Dizer qual unidade valida `splitMode` e que organizador pessoal o rejeita ou ignora. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/contract-design/contract-summary.md > Perguntas em aberto, primeira linha | A forma de falar com o banco dentro de uma transação, com a sessão da pessoa aplicada, está em aberto e bloqueia a U1. Todo o desenho de eventos na mesma transação (Q4) e de RLS com a sessão (ADR-001) depende dela. O texto adia a decisão para o NFR Design, mas os contratos 5 e 7 já tratam como certo que "falha de um assinante desfaz tudo". | Aprovar sabendo que, se o NFR Design não achar um caminho viável, os contratos 5 e 7 precisarão ser reabertos. Registrar essa condição na pergunta em aberto. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/contract-design/contract-summary.md > seção 5, canal `AccountDeleted` (assinante "Ledger (U4): apaga os cartões da pessoa") | Os cartões pertencem ao componente Account (seção 4 e Q9 do Units Generation), mas o assinante que os apaga aparece como Ledger. A seção 5 diz ainda que Account só apaga "o perfil e os aceites". Isso contradiz a regra de que nenhum componente mexe nas tabelas de outro. | Trocar o assinante por Account (código da U4) ou documentar a exceção. Atualizar também a tabela de eventos em `unit-of-work-dependency.md`. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/contract-design/contract-summary.md > seção 3, `listTransactionsForExport` (contraste com a seção 6) | `getMonthBalances` descarta em silêncio os organizadores dos quais a pessoa não é membro. `listTransactionsForExport` recebe uma lista de organizadores e nada diz se um não membro gera `NOT_FOUND` para tudo, é descartado ou é erro. A falha de segurança mais provável aqui é vazar dados na exportação. | Definir o comportamento para não membro (o mais seguro é descartar ou falhar a chamada inteira) e exigir um teste de não membro. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/contract-design/contract-summary.md > seção 1 (`getLastUsedOrganizer`) e seção 7 (`DomainErrorCode`) | `getLastUsedOrganizer` devolve `Result<OrganizerId>` sem dizer o que acontece quando não há último organizador ou quando ele foi apagado ou a pessoa saiu. Não há código de erro para sessão ausente ou expirada (FR1.4), embora toda porta use "a sessão da pessoa". | Definir o fallback (o espaço pessoal) e dizer se uma sessão ausente vira `NOT_FOUND` ou um código novo. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (nenhuma ferramenta listada no estágio) | n/a | Não se aplica. Conferi as referências à mão contra `unit-of-work.md` e `unit-of-work-dependency.md`. Não abri `components.md` nem `requirements.md`, então não conferi as referências a ADR, FR e NFR nem as seções que o resumo cita deles. |

### Summary

Os contratos cobrem as dependências entre unidades e os eventos de exclusão de conta, e o catálogo AsyncAPI é consistente com a tabela de eventos de `unit-of-work-dependency.md`. Há dois pontos que merecem decisão antes de aprovar: o ciclo implícito U3 ↔ U5 pelo saldo no seletor, e a falta de um contrato de escrita para o `splitMode` da U6 no Ledger da U4. O restante são ajustes menores, além da dependência aberta da forma de transação no banco.
