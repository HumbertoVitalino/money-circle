## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-30T03:02:15Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u4-ledger/nfr-requirements/security-requirements.md > NFR3.18 | NFR3.18 diz que outro membro "nunca recebe nome nem dia de fechamento de cartão alheio, nem pela parcela". Mas o desenho funcional guarda `closingDayUsed` e `cardId` na própria compra parcelada (`entities.md`, entidade InstallmentPurchase; BR17.6). A compra tem Row Level Security por organizador (NFR3.17), então todo membro ativo lê essas colunas. O requisito contradiz o desenho: ou o teste de NFR3.18 falha, ou ele é escrito de modo que nunca pega o vazamento. | Decidir o que vale. Ou NFR3.18 passa a dizer que `closingDayUsed` e `cardId` ficam visíveis aos membros do organizador, e o critério de teste confere só o nome e o cartão em si. Ou o requisito exige uma leitura que oculte essas colunas dos demais membros, e isso volta ao desenho funcional, porque BR17.6 precisa do dia de fechamento para qualquer membro editar a compra. Reescrever o critério de passa ou falha de acordo, citando as colunas. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u4-ledger/nfr-requirements/security-requirements.md > NFR3.20, NFR3.21 | Os dois requisitos criam caminhos restritos que contornam o Row Level Security, mas só dizem que "confere que quem chama é membro ativo". Falta o que torna o caminho seguro: dono da função, `search_path` fixo, quem pode executar (só usuário autenticado, nunca anônimo), conferência de que a participação autora pertence ao mesmo organizador da série ou da compra, e limite de linhas por chamada. Também não há requisito para a limpeza de `AccountDeleted` (BR18.2). Ela apaga cartões e deixa `cardId` vazio em compras de organizadores compartilhados, onde outras pessoas são autoras, e isso exige escrita fora do Row Level Security. NFR3.21 só cobre `OrganizerDeleted`. Sem esses requisitos, quem implementa decide sozinho a superfície de privilégio. NFR4.4 e NFR4.5 da U1 proíbem papel privilegiado e transação sem identidade, mas não resolvem funções com privilégio elevado. | Acrescentar a NFR3.20 e NFR3.21 os critérios do caminho restrito: o que ele pode gravar, a validação de que a autora é participação do mesmo organizador, a execução só para autenticados e o `search_path` fixo, com teste de integração que chama como não membro e como anônimo. Criar um requisito próprio para a limpeza de `AccountDeleted` (cartões e `cardId` vazio nas compras alheias), com critério de passa ou falha e teste. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u4-ledger/nfr-requirements/scalability-requirements.md > NFR10.10 (com NFR1.13) | NFR10.10 afirma que garantir o mês grava no máximo 25 ocorrências por série. A regra BR15.6 só chega a 25 porque o início é limitado a 12 meses atrás e o mês pedido a 12 à frente. A conta ignora o tempo parado: uma série que ninguém abre por 2 anos grava 25 mais 24 ocorrências na primeira abertura. O limite não vale, e o teste "série no limite" não pega isso. NFR1.13 (300 ms para 25 meses) e NFR9.17 dependem desse teto. | Trocar o teto por um limite que o desenho realmente garanta, ou exigir que a chamada grave no máximo 25 por série e continue nas chamadas seguintes (ou grave só até o mês pedido de forma incremental). Ajustar o critério de NFR10.10 e acrescentar um teste de série parada por mais de 25 meses, com a meta de NFR1.13 medida nele. Se o teto depender de mudança na regra BR15.6, registrar isso para o desenho funcional. | Unresolved |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u4-ledger/nfr-requirements/observability-requirements.md > NFR13.11 | O requisito pede "códigos próprios" para as ações novas, sem listá-los. Não diz que rótulos de métrica não podem carregar identificador de organizador, de série ou de compra. A exigência de teste é só "conferência das métricas". | Listar os códigos de ação e de resultado ou apontar onde ficam definidos. Proibir identificadores de alta cardinalidade e de dados pessoais como rótulo de métrica, com teste. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u4-ledger/nfr-requirements/security-requirements.md > NFR14.5 | NFR14.5 repete NFR14.2 da U1, que já vale para toda ação do servidor que altera dados. Como não lista as ações, não dá para ver se alguma ficou de fora. | Citar NFR14.2 como cobertura e listar no critério as ações novas que o teste de outra origem percorre, ou remover o requisito duplicado. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u4-ledger/nfr-requirements/scalability-requirements.md > NFR10.10 | O "até 5 anos parado" não vem do desenho funcional e o teste só cobre 60 meses. Série parada além disso não tem comportamento definido (recusa, grava em partes ou grava tudo). | Definir o comportamento acima do teto: gravar até um limite por chamada e continuar na seguinte, ou registrar o limite como mudança de BR15.6 para o desenho funcional. Acrescentar teste de série parada além de 60 meses. | New |

> R-01 Reviewer note: NFR3.18 agora diz que o dia de fechamento guardado e o identificador opaco do cartão ficam visíveis aos membros (BR17.6), e o critério confere só o nome e a tabela de cartões. Coerente com o desenho.

> R-02 Reviewer note: NFR3.20 traz `SECURITY DEFINER`, `search_path` vazio, execução só por `authenticated`, conferência de membro ativo e de mesmo organizador, autora copiada da série ou da compra e limite por chamada, com testes como não membro e sem sessão. NFR3.21 herda esses cuidados e NFR3.22 cobre a limpeza de `AccountDeleted`.

> R-03 Reviewer note: NFR10.10 e NFR1.13 deixaram de afirmar o teto de 25 e passaram a 72 ocorrências, com base em "o desenho admite uma série parada até 5 anos". Nenhum artefato do desenho funcional (`rules.md`, `functional-spec.md`) limita o tempo parado; BR15.6 só limita início (12 meses atrás) e mês pedido (12 à frente). Uma série parada por mais de 60 meses grava mais de 72, estoura os 500 ms de NFR1.13 e, pior, o limite por chamada de NFR3.20 ("no máximo as ocorrências de NFR10.10") recusaria a chamada. O ponto melhorou, mas o teto ainda não é garantido.

> R-04 Reviewer note: NFR13.11 lista os códigos de ação e proíbe nome, descrição, valor e identificadores como rótulo, com teste.

> R-05 Reviewer note: NFR14.5 cita NFR14.2 e lista as ações percorridas pelo teste de outra origem.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (nenhuma listada pela etapa) | n/a | Conferência manual contra `rules.md` (BR15.6, BR17.6, BR18.2) e os cinco documentos de requisitos. |

### Summary

Quatro dos cinco achados anteriores foram corrigidos de forma verificável. Resta um Major (o teto de ocorrências por chamada de NFR10.10 não é garantido pelo desenho para séries paradas por muito tempo), que fica dentro do limite de até dois Major, então a unidade está pronta, com a recomendação de fechar esse ponto.
