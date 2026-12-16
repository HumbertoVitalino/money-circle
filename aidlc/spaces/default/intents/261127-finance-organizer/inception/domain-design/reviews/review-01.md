## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-27T18:13:36Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/inception/domain-design/components.md > componentes Ledger, MonthlyOverview, IncomeSplit; decisions.md > ADR-003 | A gravação das ocorrências recorrentes "na primeira vez que o mês é aberto" não tem um dono nem um ponto de disparo claros. MonthlyOverview e IncomeSplit apenas "leem lançamentos já com recorrentes gravados", e a exportação CSV cobre meses que ninguém abriu (o ADR-003 admite que ela precisa garantir a gravação). Isso faz uma leitura (resumo, divisão, CSV) escrever no banco, em vários organizadores, e nada diz que o total de despesas divididas que IncomeSplit pede ao Ledger também grava. Sem isso, a cota da Divisão pode sair sem as recorrentes de um mês ainda não aberto. | Definir em Ledger um caso de uso explícito "garantir o mês" (idempotente e seguro contra dois membros abrindo o mesmo mês ao mesmo tempo), listar quem o chama (TrackArea, MonthlyOverview, IncomeSplit, exportação) e dizer qual intervalo de meses a exportação cobre. | New |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/inception/domain-design/components.md > dependências de Ledger e IncomeSplit com Organizers; Component Diagram | Reações a eventos aparecem como `style: sync`: Ledger e IncomeSplit "reagem a OrganizerDeleted / MembershipEnded", e Organizers "consulta o nome e o email" de Account, mas só Categories e Organizers têm seta tracejada no diagrama. O texto de ADR-009 diz que a exclusão de conta e de organizador se propaga por esses eventos (a renda só é apagada em duas etapas: AccountDeleted, depois MembershipEnded). A lista de assinantes, e portanto a garantia de LGPD de que tudo foi apagado, não é verificável a partir do catálogo. | Registrar cada evento com quem publica e todos os que assinam (incluindo Ledger e IncomeSplit), corrigir o `style` das dependências e redesenhar o diagrama. Registrar ainda a ordem da exclusão de conta (posse, MembershipEnded, renda, cartões, perfil) para o NFR Design tratar a entrega confiável. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/domain-design/decisions.md > Pontos para as etapas seguintes (renda de mês passado) | Ao virar ex-membro, a renda da participação é apagada. Com isso a cota dos meses passados dos membros que ficam não pode ser recalculada, e FR8.7 ("alterar a renda passada recalcula") perde sentido para aquele mês. O próprio documento deixa isso em aberto. | Decidir antes do Functional Design se a divisão de meses encerrados é guardada como resultado (proporções e cotas, sem a renda) e, se for, qual componente é dono dessa entidade. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/domain-design/components.md > "Como ler este documento" e External Dependencies (última linha) | O texto diz que cada componente "só lê e escreve as suas próprias tabelas", mas as políticas de Row Level Security de todas as tabelas consultam a participação ativa (tabela de Organizers), e o acesso restrito de IncomeSplit usa privilégio de servidor, fora da "sessão da própria pessoa" do ADR-001. | Reescrever a frase assumindo que o RLS depende da tabela de participações e apontar o acesso restrito de IncomeSplit como a única exceção ao uso da sessão da pessoa, com a chave de serviço isolada (NFR4). | New |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/domain-design/components.md > entidade InstallmentPurchase e ADR-006 | Editar uma compra parcelada atua em todas as parcelas (FR5.7) e muda mês e valor a partir do dia de fechamento do cartão, mas o cartão pode ter sido apagado e Account nada diz sobre apagar cartão. Falta a regra para essa edição. | Definir se um cartão em uso pode ser apagado (ou arquivado) e como a edição da compra se comporta sem o cartão (por exemplo, guardar o dia de fechamento na compra). | New |
| R-06 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/inception/domain-design/components.md > Organizers (Serviço de envio de email); entidades UserProfile e Membership | O serviço de envio de convites não é nomeado e o plano gratuito limita emails (já aberto em requirements.md). `displayName` e `email` também são guardados em UserProfile e (nome) em Membership, além do Supabase Auth, sem dizer qual é a fonte da verdade. | Nomear o provedor de email de convite (ou registrar como pendente com dono) e dizer qual cópia do nome é a fonte da verdade, para o apagamento do ex-membro limpar todas. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Nenhuma ferramenta listada pela etapa | N/A | Conferência manual: as 40 histórias (US1.1 a US6.3) de stories.md estão em traceability.json; os FR1 a FR10 aparecem no catálogo; o grafo de chamadas diretas não tem ciclos. |

### Summary

O desenho é implementável e sem ciclos, com cobertura completa das histórias. Os dois pontos principais são de definição (quem dispara a gravação das recorrentes e a lista completa de eventos e assinantes na exclusão), não de estrutura. Vale resolver os dois no Functional Design ou NFR Design; os demais são ajustes menores.
