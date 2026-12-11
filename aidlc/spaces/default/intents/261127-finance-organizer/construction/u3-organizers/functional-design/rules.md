# Regras de Negócio — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** as mesmas de `entities.md`: `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements` (FR2.5, FR6.1–FR6.8, FR9.2, NFR3, NFR7, NFR13), `components`, `contract-summary` e as respostas Q1–Q3. A numeração continua a da U2, que vai até o grupo 8.

```yaml
rules:
  - id: BR9.1
    statement: Um organizador compartilhado é criado só com o nome, e quem cria é a dona.
    category: policy
    applies_to: Organizer, Membership
    trigger: criar organizador
    logic: o nome é aparado; SE ficar vazio ou passar de 60 caracteres ENTÃO recusa; SENÃO cria o Organizer shared, a Membership owner active com o nome copiado do perfil, publica OrganizerCreated e o torna o último usado
    violation: '"Dê um nome ao organizador" ou "Use até 60 caracteres"'
    source: FR6.1, AC4.1.1, AC4.1.2
  - id: BR9.2
    statement: O seletor lista os organizadores em que a pessoa é membro ativo.
    category: policy
    applies_to: seletor de organizadores
    trigger: abrir o seletor
    logic: o Pessoal primeiro, depois os compartilhados por nome; o atual fica marcado; há a opção de criar um novo; organizadores de que a pessoa saiu ou foi removida não aparecem
    violation: não se aplica
    source: FR6.7, AC4.4.1, AC4.5.2
  - id: BR9.3
    statement: Trocar de organizador muda o organizador do registro.
    category: policy
    applies_to: Membership
    trigger: escolher um organizador no seletor
    logic: grava o lastUsedAt da participação; o início e o registro rápido passam a usar esse organizador
    violation: não se aplica
    source: FR2.1, FR6.7, AC4.4.2
  - id: BR9.4
    statement: O Pessoal não é compartilhado.
    category: constraint
    applies_to: Organizer personal
    trigger: convidar, sair, remover, renomear ou apagar no Pessoal
    logic: SE o organizador for personal ENTÃO a ação não aparece na tela e é recusada no servidor
    violation: recusa sem efeito
    source: FR1.6 (Q2)
  - id: BR10.1
    statement: Qualquer membro ativo convida alguém por email para um organizador compartilhado.
    category: policy
    applies_to: Invitation
    trigger: convidar
    logic: 'o email é aparado, posto em minúsculas e validado; SE já for o email verificado de um membro ativo do organizador ENTÃO recusa (a conferência é uma consulta restrita que responde só sim ou não, sem expor o email de ninguém); SE já houver convite pending para ele ENTÃO trata como reenvio (BR10.2); SENÃO cria o convite com um código aleatório novo de 256 bits (só o resumo é guardado), sentAt agora e expiresAt em 7 dias, e envia o email; vale o limite de BR10.9'
    violation: '"Informe um email válido" ou "ana@email.com já participa deste organizador"; no sucesso, "Convite enviado para ana@email.com"'
    source: FR6.2, AC4.2.1
  - id: BR10.2
    statement: Reenviar gera um link novo e renova o prazo.
    category: policy
    applies_to: Invitation
    trigger: reenviar
    logic: qualquer membro ativo pode reenviar um convite pending; o código anterior deixa de valer, sentAt vira agora e expiresAt vira 7 dias depois; um novo email é enviado; vale o limite de BR10.9
    violation: não se aplica
    source: FR6.2, AC4.2.2 (Q3)
  - id: BR10.3
    statement: Cancelar invalida o link.
    category: policy
    applies_to: Invitation
    trigger: cancelar
    logic: qualquer membro ativo pode cancelar um convite pending; o convite é apagado, com o email (BR10.8)
    violation: não se aplica
    source: FR6.2, AC4.2.2 (Q3)
  - id: BR10.4
    statement: Um link só vale para um convite pendente e dentro do prazo.
    category: validation
    applies_to: Invitation
    trigger: abrir o link
    logic: SE o convite estiver pending e expiresAt no futuro ENTÃO segue; SE estiver pending e vencido ENTÃO mostra o aviso de expirado; SE o código não existir (cancelado, aceito, substituído ou inventado) ENTÃO mostra que o convite não vale mais; tentativas com códigos inexistentes contam no limitador de tentativas da U1, por endereço de origem
    violation: '"Este convite expirou. Peça um novo para quem convidou você." ou "Este convite não vale mais. Peça um novo para quem convidou você."'
    source: FR6.2, AC4.2.3
  - id: BR10.5
    statement: Só a pessoa com o email convidado aceita o convite.
    category: authorization
    applies_to: Invitation, Membership
    trigger: aceitar, depois de entrar ou criar conta
    logic: 'SE o email verificado de quem entrou for diferente do convidado ENTÃO mostra o aviso e o convite continua pending; SENÃO, numa transação, cria a Membership member active com o nome copiado do perfil, apaga o convite (BR10.8) e torna o organizador o último usado; SE a pessoa já for membro ativo ENTÃO só apaga o convite'
    violation: '"Este convite foi enviado para ana@email.com"'
    source: FR6.3, AC4.3.1, AC4.3.2
  - id: BR10.6
    statement: O link de convite acompanha a pessoa até ela entrar.
    category: policy
    applies_to: tela de entrada (T1)
    trigger: abrir o link sem estar com sessão
    logic: a tela de entrada mostra "Rafa convidou você para Casa"; o código vai num cookie de curta duração e também no endereço de volta do email de confirmação do cadastro, para valer quando a confirmação é aberta em outro aparelho; depois de entrar, ou de criar a conta e confirmar o email, o aceite de BR10.5 acontece sem pedir o link de novo; SE o código se perdeu ENTÃO abrir o link do convite de novo, já com a sessão, faz o aceite
    violation: não se aplica
    source: FR6.3, T1
  - id: BR10.7
    statement: Falha no envio do email não perde o convite.
    category: policy
    applies_to: Invitation
    trigger: o provedor de email recusa ou não responde
    logic: o convite fica gravado como pending e a tela mostra que o email não saiu, com "Reenviar"
    violation: '"O convite foi criado, mas o email não foi enviado. Tente reenviar."'
    source: NFR9, FR6.2
  - id: BR10.8
    statement: O email convidado só fica guardado enquanto o convite está pendente.
    category: policy
    applies_to: Invitation
    trigger: aceitar, cancelar, vencer ou AccountDeleted
    logic: 'aceitar e cancelar apagam o convite; convites vencidos de um organizador são apagados sempre que os convites dele são listados, criados ou abertos; na reação a AccountDeleted, os convites pending para o email verificado da pessoa são apagados em todos os organizadores'
    violation: não se aplica
    source: NFR7, FR9.2, AC6.2.3
  - id: BR10.9
    statement: Há limite de envios de convite, para não esgotar a cota do provedor de email nem enviar spam.
    category: constraint
    applies_to: Invitation
    trigger: convidar ou reenviar
    logic: 'cada participação envia no máximo 10 emails de convite (convites e reenvios) a cada 24 horas; cada convite é reenviado no máximo uma vez a cada 10 minutos; a aplicação inteira envia no máximo 100 emails de convite por dia, para deixar a maior parte da cota diária do provedor para os emails de conta; acima de qualquer limite o pedido é recusado e nada é enviado; SE o provedor recusar por cota ENTÃO vale BR10.7'
    violation: '"Você enviou muitos convites hoje. Tente de novo amanhã." ou "Espere alguns minutos para reenviar."'
    source: NFR7, NFR9, FR6.2
  - id: BR11.1
    statement: Só a dona remove membros e apaga o organizador.
    category: authorization
    applies_to: Membership, Organizer
    trigger: remover ou apagar
    logic: SE quem pede for membro ativo mas não dono ENTÃO a opção não aparece e a tentativa direta é recusada com FORBIDDEN, sem efeito; todos os membros registram, editam e excluem lançamentos
    violation: recusa sem efeito
    source: FR6.4, AC4.6.2
  - id: BR11.2
    statement: Sair, ser removido ou excluir a conta transforma a participação em ex-membro.
    category: policy
    applies_to: Membership
    trigger: sair, remover ou AccountDeleted
    logic: status vira ended, endedAt agora, personId, displayName e lastUsedAt são apagados; publica MembershipEnded com o motivo; os lançamentos continuam apontando para a participação e os totais não mudam
    violation: não se aplica
    source: FR6.5, FR9.2, AC4.5.1, AC4.6.1, AC6.2.2
  - id: BR11.3
    statement: Um membro sai de um organizador compartilhado; a dona não sai.
    category: constraint
    applies_to: Membership
    trigger: sair
    logic: depois da confirmação, aplica BR11.2 com o motivo left e o organizador some do seletor; o último usado passa a ser o Pessoal; SE quem pede for a dona ENTÃO recusa
    violation: '"Para sair, apague o organizador."'
    source: FR6.5, AC4.5.1, AC4.5.2
  - id: BR11.4
    statement: A dona remove outro membro ativo.
    category: policy
    applies_to: Membership
    trigger: remover, depois da confirmação
    logic: aplica BR11.2 com o motivo removed; a pessoa removida deixa de ver o organizador no pedido seguinte; a dona não remove a si mesma
    violation: não se aplica
    source: FR6.4, AC4.6.1
  - id: BR11.5
    statement: Um ex-membro pode ser convidado de novo.
    category: policy
    applies_to: Membership
    trigger: aceitar um convite novo
    logic: cria uma participação nova; os lançamentos antigos continuam com a participação encerrada, como "ex-membro"
    violation: não se aplica
    source: FR6.5
  - id: BR11.6
    statement: O autor aparece nos lançamentos de organizadores compartilhados.
    category: policy
    applies_to: lista do mês
    trigger: mostrar um lançamento
    logic: SE o organizador for shared ENTÃO mostra o nome da participação autora, ou "ex-membro" quando ela terminou; no Pessoal não mostra autor; a leitura dos nomes só devolve participações daquele organizador e ignora identificadores de outros
    violation: não se aplica
    source: FR2.5, AC4.5.1, AC6.2.2
  - id: BR12.1
    statement: A dona apaga o organizador compartilhado depois de ver o que será afetado.
    category: policy
    applies_to: Organizer
    trigger: apagar organizador
    logic: a confirmação diz quantos lançamentos serão apagados e quantos membros ativos perdem o acesso; confirmado, numa só transação e nesta ordem, publica OrganizerDeleted (os assinantes limpam os seus dados enquanto a dona ainda é membro ativo) e depois apaga os convites, as participações e o organizador
    violation: se qualquer parte falhar, nada é apagado
    source: FR6.6, AC4.7.1, AC4.7.2
  - id: BR12.2
    statement: A exclusão da conta encerra as participações da pessoa, na ordem do contrato.
    category: policy
    applies_to: Organizer, Membership
    trigger: AccountDeleted
    logic: 'para cada participação ativa da pessoa: SE ela for a única participante ativa (o Pessoal ou um compartilhado sem outros membros) ENTÃO apaga o organizador como em BR12.1, com o motivo account-deleted; SENÃO, SE ela for a dona, a posse passa ao membro ativo mais antigo; em seguida aplica BR11.2 com o motivo account-deleted; por fim apaga os convites pending para o email dela (BR10.8)'
    violation: se qualquer parte falhar, a exclusão da conta inteira é desfeita
    source: FR9.2, AC6.2.2, AC6.2.3
  - id: BR13.1
    statement: Quem não é membro ativo de um organizador não recebe nada dele.
    category: authorization
    applies_to: todo caso de uso e toda tabela de Organizers
    trigger: qualquer leitura ou escrita
    logic: SE quem pede não tiver participação ativa ENTÃO o resultado é NOT_FOUND, sem dado, inclusive para membros, convites e o autor
    violation: '"não encontrado"'
    source: FR6.8, NFR3, AC4.8.1
  - id: BR13.2
    statement: Toda tabela de Organizers tem testes que leem e escrevem como não membro.
    category: authorization
    applies_to: Organizer, Membership, Invitation
    trigger: suíte de testes
    logic: os testes tentam ler, inserir, alterar e apagar como não membro, e como membro sem o papel, e todas as tentativas falham
    violation: o teste falha
    source: NFR3, AC4.8.2
  - id: BR13.3
    statement: Registros de erro e de convite não carregam dados pessoais.
    category: policy
    applies_to: registro de erros e métricas
    trigger: qualquer registro
    logic: nunca nome, email, nome de organizador, código de convite ou valor; só tipo, rota e identificador de correlação
    violation: não se aplica
    source: NFR13, NFR7, AC4.8.3
```

## Resumo

| Regra | Em uma frase |
|---|---|
| BR9.1 | Criar organizador só com o nome, com a dona |
| BR9.2 | Seletor com os organizadores ativos da pessoa |
| BR9.3 | Trocar muda o organizador do registro |
| BR9.4 | O Pessoal não é compartilhado |
| BR10.1 | Qualquer membro convida por email |
| BR10.2 | Reenviar gera link novo e renova o prazo |
| BR10.3 | Cancelar invalida o link |
| BR10.4 | Link só vale pendente e no prazo |
| BR10.5 | Só o email convidado aceita |
| BR10.6 | O convite acompanha a pessoa até entrar |
| BR10.7 | Falha no email não perde o convite |
| BR10.8 | Email convidado só enquanto pendente |
| BR10.9 | Limite de envios de convite |
| BR11.1 | Só a dona remove e apaga |
| BR11.2 | Fim da participação vira ex-membro |
| BR11.3 | Membro sai; a dona não |
| BR11.4 | A dona remove outro membro |
| BR11.5 | Ex-membro pode voltar por novo convite |
| BR11.6 | Autor nos compartilhados |
| BR12.1 | Apagar com contagem e ordem definida |
| BR12.2 | Exclusão da conta na ordem do contrato |
| BR13.1 | Não membro recebe "não encontrado" |
| BR13.2 | Testes de não membro em toda tabela |
| BR13.3 | Nada pessoal nos registros |
