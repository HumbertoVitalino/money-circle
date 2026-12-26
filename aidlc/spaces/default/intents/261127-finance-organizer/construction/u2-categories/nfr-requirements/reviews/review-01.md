## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-29T02:15:32Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u2-categories/nfr-requirements/security-requirements.md > NFR3.9 e NFR9.10 (e traceability.json) | NFR3.9 exige que o banco recuse apagar categoria "diretamente" mas aceite a limpeza de `OrganizerDeleted`. As duas rodam com a mesma identidade e sob Row Level Security (a U1 proíbe credencial privilegiada em NFR3.5 e a chave de serviço em NFR4.2), então uma política de apagar não distingue uma da outra, e o critério "a reação apaga com sucesso" não tem como ser cumprido como está escrito. Os pontos 1 e 2 de "Pontos para o NFR Design" do `functional-spec.md` ficaram sem requisito e sem registro em `traceability.json`: a limpeza roda quando quem pediu pode já não ser membro ativo, e o contrato põe Categories antes do Ledger, mas cada lançamento aponta para uma categoria, então a ordem pode quebrar a transação inteira de NFR9.10. | Acrescentar requisitos que fixem o que a limpeza precisa garantir: o caminho que apaga sem chave de serviço nem credencial privilegiada, o funcionamento mesmo depois de a participação do chamador ter sido encerrada, e o resultado correto qualquer que seja a ordem das reações (conferência da ligação só no fim da transação, ou ordem do contrato invertida). Dar a cada um um critério de teste e registrá-los em `traceability.json`. | New |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u2-categories/nfr-requirements/performance-requirements.md > NFR1.5, NFR1.6; reliability-requirements.md > NFR9.8 | A contagem de uso (até 300 ms, NFR1.5) entra no carregamento da página do registro (NFR1.6: "os chips chegam com a página"), mas não há orçamento de tempo que a some às metas já existentes de NFR1.1 e NFR1.3 da U1. O recuo de NFR9.8 espera até 1 s, que passa de 3 vezes a meta de 300 ms de NFR1.6, sem dizer que a meta cai nesse caso. BR7.1 manda recalcular a ordem ao trocar o tipo ou o organizador, mas NFR1.6 só cobre a abertura: não fica dito se as duas ordens (despesa e receita) chegam com a página ou se a troca faz nova leitura, nem quanto isso pode demorar. | Dizer onde a contagem roda (na página ou sob demanda), somar seu custo ao orçamento da U1, declarar a meta quando vale o recuo de 1 s e acrescentar um critério de tempo para a troca de tipo e de organizador. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u2-categories/nfr-requirements/security-requirements.md > NFR3.9 (escritas de inserção) | NFR3.9 só limita alterações de categoria já existente. A U1 permite que a reação grave categorias padrão (`isDefault` verdadeiro) com a política de inserção de membro; nada exige que a criação feita pela pessoa (BR6.4) grave `isDefault` falso. A U2 também aperta as políticas de alterar e apagar da U1 (NFR3.2), mas não diz que passa a substituí-las. | Acrescentar o critério de que a inserção por membro fora da reação não pode marcar categoria como padrão, e declarar que NFR3.9 e NFR3.10 substituem o que NFR3.2 da U1 permitia para alterar e apagar categorias. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u2-categories/nfr-requirements/scalability-requirements.md > NFR10.5 | O índice de contagem fica numa tabela de lançamentos que não pertence à U2, e o requisito não diz de qual unidade é a migração. O critério "não lê lançamentos de outros membros" não se prova por plano de consulta, e com 10.000 linhas o Postgres pode escolher varredura completa, o que torna o teste frágil. | Nomear quem cria e mantém o índice, separar a garantia de não ler outros membros (isolamento por NFR3) da garantia de desempenho e definir como o teste força ou aceita o plano com índice. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u2-categories/nfr-requirements/reliability-requirements.md > NFR9.9 | O resultado definido só cobre duas criações simultâneas do mesmo nome. Uma criação junto de uma renomeação para o mesmo nome, ou duas renomeações para o mesmo nome, também caem em BR6.2 e ficam sem critério. | Estender o critério às combinações de criar e renomear, ou dizer que a mesma restrição do banco vale para todas e testar uma delas. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (nenhuma ferramenta listada pelo estágio) | não se aplica | Verificação feita à mão: os IDs novos (NFR1.5-1.7, NFR2.2, NFR3.8-3.11, NFR7.6, NFR8.2, NFR9.7-9.10, NFR10.5-10.6, NFR11.5, NFR13.7, NFR14.3) continuam a numeração da U1 sem colisão, e todos os NFR1 a NFR14 aparecem em `traceability.json`. |

### Summary

Os requisitos continuam a numeração da U1 e cobrem todos os NFR de origem, mas a regra de apagar do banco (NFR3.9) não é implementável como escrita e os riscos de limpeza apontados pelo desenho funcional ficaram sem requisito, e a contagem de uso não tem orçamento de tempo. São dois Majors, no limite da regra de READY, para serem revistos antes do NFR Design.
