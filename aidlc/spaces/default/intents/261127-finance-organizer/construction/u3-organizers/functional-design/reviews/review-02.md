## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-29T19:56:59Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/rules.md > BR10.1 (e entities.md > Membership) | BR10.1 manda recusar o convite quando o email "já for de um membro ativo", com a mensagem "ana@email.com já participa deste organizador". Mas Membership guarda só o nome de exibição, não o email, e a porta de Account devolve apenas os dados da própria pessoa (o email verificado do chamador). Nenhum componente que a U3 pode consultar sabe o email de outro membro, então a regra não pode ser implementada como escrita. Quem implementar vai ter de inventar uma cópia do email na participação (mais um dado pessoal, sem regra de apagamento) ou uma leitura privilegiada de perfis de outras pessoas. | Decidir de onde vem a comparação. Por exemplo: guardar nas participações ativas um resumo do email em minúsculas, apagado junto com personId e displayName em BR11.2, e listá-lo em entities.md. Ou retirar a recusa e deixar BR10.5 resolver (convite aceito sem criar participação duplicada), ajustando a mensagem de BR10.1. Registrar a escolha em rules.md e entities.md. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/entities.md > Invitation.invitedEmail; rules.md > BR12.2 e BR11.2 | O email do convidado fica gravado para sempre em convites aceitos, cancelados e vencidos. Quando Ana exclui a conta, BR12.2 encerra as participações dela, mas os convites aceitos que carregam ana@email.com continuam na Casa. O mesmo vale para emails de pessoas que nunca aceitaram. Isso contradiz FR9.2 e AC6.2.3 (a exclusão apaga os dados pessoais) e FR6.5 (ex-membro "sem dados pessoais"), e o teste de ponta a ponta da U7 só passará se algo apagar esses emails. A rastreabilidade marca AC6.2.2 e AC6.2.3 como OK sem cobrir isso. | Definir o que acontece com invitedEmail e com o resumo do código quando o convite sai de pending: apagar o email ao aceitar, cancelar ou vencer (guardando só o necessário para a lista), ou limpar os convites que apontam para o email da pessoa na reação a AccountDeleted. Acrescentar o passo a BR12.2 e a BR10.5 e o teste correspondente. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/rules.md > BR10.1, BR10.2, BR10.7; functional-design-questions.md > Q1 | Qualquer membro pode convidar qualquer email e reenviar sem limite, e a resposta Q1-A usa o mesmo provedor do email de confirmação de conta, cujo plano gratuito tem limite diário (a própria pergunta diz isso). Nada limita convites ou reenvios por pessoa, por organizador ou por destinatário. Dois efeitos: o produto vira um disparador de email para terceiros (qualquer conta nova manda email a um endereço qualquer, repetidamente), e uma cota esgotada por convites impede a confirmação de contas novas, que trava o cadastro de todo mundo. BR10.7 só cobre "o provedor recusou", não a cota nem o abuso. | Acrescentar uma regra de limite de envio (por exemplo, número de convites novos e de reenvios por organizador e por email por dia, e um teto por pessoa), com a mensagem de recusa. Dizer o que a tela mostra quando a cota do provedor acaba e que o email de confirmação de conta tem prioridade sobre o de convite, ou usar remetentes ou cotas separadas. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/functional-spec.md > Pontos para o NFR Design | O contrato (perguntas em aberto, `OrganizerDeleted`) atribui à U3 e à U4 conferir se apagar um organizador grande numa transação só cabe no tempo máximo da Vercel gratuita. A lista de pontos para o NFR Design não repete esse item. | Acrescentar o ponto, com a contagem de lançamentos como insumo (a leitura `countOrganizerTransactions` já existe para a confirmação). | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/rules.md > BR10.1 (código do convite) e functional-spec.md > Pontos 5 | O código é só "aleatório". Sem entropia mínima nem limite de tentativas na rota de aceite, o código pode ser adivinhado, e é ele que decide quem entra num organizador com dados financeiros. | Fixar a entropia mínima (por exemplo, 128 bits de fonte criptográfica) e um limite de tentativas por origem na rota do link. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/functional-spec.md > F10 e BR11.6 (`getMembershipLabels`) | A porta recebe uma lista de membershipIds junto com o organizerId, mas nenhuma regra diz que cada id precisa pertencer a esse organizador. Sem isso, um membro de qualquer organizador pode usar a porta para ler o nome de participações de outro. | Acrescentar a regra: ids que não pertencem ao organizador são ignorados ou recusados, e o teste de não membro de BR13.2 cobre o caso. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/rules.md > BR10.6 | O código do convite segue a pessoa num cookie de curta duração, mas o cadastro por email termina com a confirmação por link, que costuma abrir em outro navegador ou aparelho. Nesse caso o cookie não está lá e "o aceite acontece sem pedir o link de novo" falha em silêncio. | Dizer o comportamento de reserva: sem cookie, a pessoa abre o link do email do convite de novo, e a tela de confirmação do cadastro avisa isso. | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/rules.md > BR10.9 e BR9.1 | O limite de 10 envios por dia é por participação, e criar organizador não tem limite. Uma única pessoa pode criar vários organizadores e esgotar sozinha o teto de 100 convites por dia da aplicação, impedindo os convites de todos os outros. | Acrescentar um teto por pessoa (somando suas participações) ou um limite de organizadores criados por dia, e registrar a escolha em BR10.9. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u3-organizers/functional-design/rules.md > BR10.8 | Convites vencidos só são apagados quando os convites do próprio organizador são listados, criados ou abertos. Num organizador que ninguém mais abre, o email do convidado continua guardado depois do prazo, até a exclusão da conta de quem foi convidado, que nunca acontece se essa pessoa nunca se cadastrou. | Prever uma limpeza periódica dos convites vencidos, ou registrar nos Pontos para o NFR Design o prazo máximo aceito de retenção do email depois do vencimento. | New |

> R-01 Reviewer note: BR10.1 e o ponto 7 do NFR Design definem uma consulta restrita no banco que compara o email convidado com o email verificado dos membros ativos e responde só sim ou não. Nenhum email de outro membro é guardado ou exposto.

> R-02 Reviewer note: BR10.8 foi criada e a entidade Invitation foi ajustada. Aceitar e cancelar apagam o convite, e os vencidos são apagados no próximo acesso. BR12.2 apaga os convites pending para o email da pessoa na reação a AccountDeleted. A rastreabilidade de AC6.2.3 aponta para BR12.2 e BR10.8.

> R-03 Reviewer note: BR10.9 limita cada participação a 10 envios por 24 h, um reenvio por convite a cada 10 min e 100 envios por dia na aplicação, e reserva o resto da cota para os emails de conta. As mensagens de recusa estão definidas e BR10.7 cobre a cota esgotada no provedor.

> R-04 Reviewer note: O ponto 8 do NFR Design cobre o tempo de execução da transação de apagar e de excluir a conta.

> R-05 Reviewer note: BR10.1 fixa o código em 256 bits aleatórios, guardado só como resumo. BR10.4 faz códigos inexistentes contarem no limitador da U1 por origem.

> R-06 Reviewer note: BR11.6 diz que a leitura dos nomes só devolve participações daquele organizador e ignora identificadores de outros.

> R-07 Reviewer note: BR10.6 põe o código também no endereço de volta do email de confirmação e define o comportamento de reserva: abrir o link de novo, já com a sessão, faz o aceite.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Nenhuma ferramenta de validação listada pela etapa | Não se aplica | Verificação feita por leitura e cruzamento das regras, entidades, especificação e rastreabilidade. |

### Summary

As sete observações da iteração 1 estão resolvidas nas regras, nas entidades e nos pontos de NFR, e as duas observações novas são Minor e não bloqueiam. Um desenvolvedor consegue implementar a unidade sem decisões arquiteturais adicionais.
