# Regras de Negócio — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** a U7 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`); US1.2, US1.3, US1.4, US1.6, US6.2 e US6.3 de `inception/user-stories/stories.md` (`stories`); FR1.2–FR1.5, FR9.2–FR9.4, NFR7, NFR13 e NFR14 de `inception/requirements-analysis/requirements.md` (`requirements`); o Account e o ProfileArea em `inception/domain-design/components.md` (`components`); `AccountPortV1` e `AccountDeleted` em `inception/contract-design/contract-summary.md` (`contract-summary`); as respostas Q1–Q7 de `functional-design-questions.md`. A numeração continua a da U6, que usou o grupo 20.

```yaml
rules:
  # --- Política, termos e aceite (US1.6, FR9.3) ---
  - id: BR21.1
    statement: A política e os termos podem ser lidos antes de criar a conta, sem perder o que foi digitado.
    category: policy
    applies_to: SignUpForm, LegalDocumentVersion
    trigger: tocar em "Política de privacidade" ou "Termos de uso" na T1
    logic: 'o texto da versão atual abre por cima da T1 (diálogo de leitura com "Fechar"); ao fechar, nome, email e senha continuam preenchidos e o foco volta ao link tocado; os mesmos textos ficam em páginas públicas, sem exigir conta'
    violation: não se aplica
    source: FR9.3, AC1.6.1
  - id: BR21.2
    statement: Sem o aceite, a conta não é criada.
    category: validation
    applies_to: SignUpForm, SignupAcceptance
    trigger: tocar em "Criar conta"
    logic: 'SE a caixa "Li e aceito a política de privacidade e os termos de uso" não está marcada ENTÃO nenhum cadastro é feito no provedor, nenhum email é enviado e a caixa mostra "Para criar a conta, aceite a política de privacidade e os termos de uso."; o servidor confere o aceite de novo, sem confiar só na tela; SENÃO o cadastro guarda o SignupAcceptance com as versões atuais e o momento do aceite'
    violation: '"Para criar a conta, aceite a política de privacidade e os termos de uso." ao lado da caixa, com o foco nela'
    source: FR9.3, AC1.6.2
  - id: BR21.3
    statement: O aceite fica registrado com data e versões, na mesma operação que ativa a pessoa.
    category: constraint
    applies_to: PolicyAcceptance, UserProfile
    trigger: ativação da pessoa (primeira entrada válida)
    logic: 'a ativação grava, numa única operação, o UserProfile, o PolicyAcceptance e o evento AccountActivated; no cadastro por email o aceite vem do SignupAcceptance, com o acceptedAt do formulário e channel signup-form; na tela "Antes de começar" o aceite é o daquele momento, com channel before-you-start; se qualquer parte falhar, nada é gravado e a pessoa vê "Não foi possível concluir sua entrada. Tente de novo."'
    violation: nada é gravado; a pessoa continua fora do produto
    source: FR9.3, AC1.6.3
  - id: BR21.4
    statement: Só entra no produto quem aceitou as versões atuais da política e dos termos.
    category: authorization
    applies_to: PolicyAcceptance, LegalDocumentVersion
    trigger: qualquer página ou ação protegida
    logic: 'SE a pessoa não tem aceite, OU o aceite mais recente não cita a versão atual da política, OU não cita a versão atual dos termos, ENTÃO a página leva a "Antes de começar", que mostra o que mudou, os links dos textos, a caixa de aceite, "Continuar", "Sair" e, para quem já tem perfil, "Excluir minha conta"; as ações protegidas recusam sem efeito; só "Antes de começar", os textos públicos, "Sair", "Não quero criar a conta" (BR21.24) e a exclusão da conta funcionam sem o aceite atual; a versão atual de cada texto é a de vigência mais recente já alcançada, e uma versão com vigência futura só passa a valer na sua data; "Continuar" grava as versões mostradas na tela, e SE a versão atual mudou com a tela aberta ENTÃO o servidor recusa sem gravar e a tela mostra o texto novo para aceitar'
    violation: a página vai para "Antes de começar"; a ação é recusada e nada muda
    source: FR9.3, NFR7 (Q2)
  - id: BR21.5
    statement: No primeiro acesso pelo Google, a pessoa aceita antes de qualquer coisa ser criada no produto.
    category: policy
    applies_to: UserProfile, PolicyAcceptance
    trigger: voltar do Google autorizado sem perfil ativado
    logic: 'a pessoa vê "Antes de começar"; só ao marcar a caixa e tocar em "Continuar" a ativação de BR21.3 acontece e ela chega ao espaço pessoal; se fechar ou tocar em "Sair" sem aceitar, nenhum perfil, aceite ou espaço pessoal é criado, e a mesma tela aparece na próxima entrada'
    violation: não se aplica
    source: FR1.2, FR9.3 (Q1)

  # --- Entrar com Google (US1.2, FR1.2) ---
  - id: BR21.6
    statement: Entrar com Google leva ao espaço pessoal da pessoa.
    category: policy
    applies_to: UserProfile
    trigger: autorizar no Google
    logic: 'com a autorização, a pessoa entra com o email verificado da conta Google; no primeiro acesso passa por BR21.5 e o nome de exibição vem do nome da conta Google, com o recurso de BR1.3 quando ele falta ou é inválido; nas entradas seguintes chega direto ao Início'
    violation: não se aplica
    source: FR1.2, AC1.2.1
  - id: BR21.7
    statement: O mesmo email é a mesma pessoa, seja por Google ou por email e senha.
    category: constraint
    applies_to: UserProfile
    trigger: entrar com Google usando um email que já tem conta por email e senha
    logic: 'a pessoa chega à mesma conta, com o mesmo personId e os mesmos dados; a senha continua valendo; SE o cadastro por email nunca foi confirmado ENTÃO a senha definida nele deixa de valer, porque ninguém provou ser dono daquele email antes do Google, e a pessoa pode criar outra pela recuperação (BR21.9)'
    violation: não se aplica
    source: FR1.2, AC1.2.2
  - id: BR21.8
    statement: Cancelar ou falhar no Google volta para a tela de entrada sem erro técnico.
    category: policy
    applies_to: SignInArea
    trigger: voltar do Google sem autorização
    logic: 'SE a pessoa cancelou ENTÃO volta à T1 sem mensagem; SE o Google ou o provedor falhou ENTÃO volta à T1 com "Não foi possível entrar com o Google. Tente de novo."; nenhum código, detalhe técnico ou parâmetro do provedor aparece na tela ou na URL final'
    violation: não se aplica
    source: FR1.2, AC1.2.3, NFR7

  # --- Recuperar a senha (US1.3, FR1.3) ---
  - id: BR21.9
    statement: O pedido de recuperação nunca revela se o email tem conta.
    category: policy
    applies_to: PasswordRecoveryLink
    trigger: tocar em "Enviar link" na T2
    logic: 'o email passa por BR1.1; com email válido, a resposta é sempre "Se houver uma conta com este email, enviamos um link para criar uma nova senha."; o link só é enviado quando a conta existe; vale também para quem só entra pelo Google, que passa a ter senha; pedidos repetidos para o mesmo email seguem o limite de envio do provedor de autenticação, e o produto não guarda o email para contar pedidos (BR21.20); a resposta tem a mesma forma e o mesmo tempo aproximado exista ou não a conta'
    violation: '"Digite um email válido" para email mal formado'
    source: FR1.3, AC1.3.1, NFR7
  - id: BR21.10
    statement: O link de recuperação vale uma vez, por até 1 hora, e só o mais recente vale.
    category: constraint
    applies_to: PasswordRecoveryLink
    trigger: abrir o link
    logic: 'SE o link é o mais recente, não foi usado e tem menos de 1 hora ENTÃO abre "Criar nova senha", com a senha seguindo BR1.2; SE já foi usado ENTÃO mostra "Este link já foi usado" e "Pedir outro link"; SE expirou ou foi trocado por um mais novo ENTÃO mostra "Este link expirou" e "Pedir outro link"; o link abre uma página com "Continuar", e é esse toque que gasta o link e abre "Criar nova senha", para que um leitor automático de emails não o gaste; a partir dali o link deixa de valer'
    violation: '"Este link já foi usado" ou "Este link expirou", sempre com "Pedir outro link"'
    source: FR1.3, AC1.3.1, AC1.3.2
  - id: BR21.11
    statement: Salvar a nova senha troca a senha e encerra os outros aparelhos.
    category: policy
    applies_to: DeviceSession, PasswordRecoveryLink
    trigger: salvar em "Criar nova senha"
    logic: 'a senha antiga deixa de funcionar; as sessões de todos os outros aparelhos terminam (ended-by-password-change); o aparelho em que a senha foi salva fica conectado e vai ao Início com "Senha alterada."'
    violation: '"A senha precisa ter pelo menos 8 caracteres, com letras e números" (BR1.2)'
    source: FR1.3, NFR14 (Q6)

  # --- Sessão e sair (US1.4, FR1.4, FR1.5, NFR14) ---
  - id: BR21.12
    statement: A sessão dura até 30 dias sem uso.
    category: policy
    applies_to: DeviceSession
    trigger: abrir qualquer página ou fazer qualquer ação com a sessão
    logic: 'uso é qualquer página ou ação do produto com a sessão daquele aparelho; SE passaram até 30 dias desde o último uso ENTÃO a pessoa continua conectada e o último uso passa a ser agora; SE passaram mais de 30 dias ENTÃO a sessão expira e a pessoa vai à T1, sem perder nenhum dado guardado'
    violation: a página vai à T1; uma ação é recusada sem efeito e a tela leva à T1
    source: FR1.4, NFR14, AC1.4.1, AC1.4.2
  - id: BR21.13
    statement: Sair encerra a sessão deste aparelho.
    category: policy
    applies_to: DeviceSession
    trigger: tocar em "Sair" no Perfil
    logic: 'a sessão do aparelho termina no provedor e os cookies dela são apagados; a pessoa vai à T1; abrir o produto de novo naquele aparelho exige entrar; voltar com o botão do navegador não mostra dados; as sessões de outros aparelhos continuam'
    violation: não se aplica
    source: FR1.5, NFR14, AC1.4.3

  # --- Perfil e privacidade (US6.3, FR9.4) ---
  - id: BR21.14
    statement: "Privacidade e dados" mostra os textos, o canal para pedidos e o prazo de resposta.
    category: policy
    applies_to: ProfileArea, LegalDocumentVersion, PolicyAcceptance
    trigger: abrir "Privacidade e dados" no Perfil
    logic: 'mostra os links da política e dos termos atuais; "Você aceitou em DD/MM/AAAA" com as versões do aceite mais recente; os direitos de titular (acesso, correção, exclusão, além de "Exportar meus dados" e "Excluir minha conta" no próprio Perfil); o email de contato para pedidos, que vem da configuração do ambiente e não do texto versionado (Q4); e "Respondemos em até 15 dias", o mesmo prazo escrito na política'
    violation: não se aplica
    source: FR9.4, AC6.3.1, NFR7
  - id: BR21.15
    statement: O Tema é Automático, Claro ou Escuro, e fica guardado no aparelho.
    category: policy
    applies_to: ThemePreference
    trigger: escolher o Tema no Perfil
    logic: 'Automático (padrão) segue o tema do aparelho; Claro e Escuro fixam o tema; a escolha vale imediatamente e nas próximas visitas daquele navegador; o produto não guarda o tema no servidor; outro aparelho começa em Automático'
    violation: não se aplica
    source: unit-of-work U7 (T13), NFR7 (Q3)

  # --- Exclusão da conta (US6.2, FR9.2) ---
  - id: BR21.16
    statement: A exclusão só é confirmada depois de digitar "EXCLUIR".
    category: validation
    applies_to: AccountDeletion
    trigger: tocar em "Excluir minha conta" e confirmar
    logic: 'o diálogo lista o que será apagado (perfil, aceites, cartões, a renda informada em todos os organizadores, o espaço pessoal com tudo o que há nele e os organizadores em que a pessoa é a única participante) e o que fica (os lançamentos em organizadores compartilhados, como "ex-membro", sem nome nem email); "Excluir conta" fica desabilitado até o campo conter exatamente EXCLUIR, ignorando espaços nas pontas; o servidor confere o texto de novo; não se pede a senha de novo (Q7)'
    violation: '"Excluir conta" desabilitado; o servidor recusa sem efeito um pedido sem EXCLUIR'
    source: FR9.2, AC6.2.1 (Q7)
  - id: BR21.17
    statement: A exclusão é uma única operação, na ordem do contrato, e só termina quando todas as reações terminaram.
    category: constraint
    applies_to: AccountDeletion, UserProfile, PolicyAcceptance, DeviceSession
    trigger: confirmar a exclusão
    logic: 'numa operação tudo ou nada: (1) publica AccountDeleted, e as reações rodam na ordem do catálogo: Organizers (U3) apaga os organizadores em que a pessoa é a única participante (publicando OrganizerDeleted, com as limpezas da U2, da U4 e da U6), passa a posse quando ela era dona e transforma as outras participações em ex-membro (publicando MembershipEnded, com o congelamento e a limpeza da U6); depois a reação do Account registrada no catálogo como "Ledger (U4)" apaga os cartões; (2) apaga os PolicyAcceptance e o UserProfile; (3) remove o acesso: a pessoa no provedor de autenticação e todas as sessões de todos os aparelhos; os três passos ficam na mesma transação do banco, inclusive a remoção da pessoa no provedor, cujos registros moram no mesmo banco; SE qualquer passo falhar ENTÃO nada é apagado, inclusive o acesso, e a pessoa vê "Não foi possível excluir sua conta. Nada foi apagado. Tente de novo."; nunca existe o estado "dados apagados com acesso" nem "acesso removido com dados"; SE o NFR Design concluir que a remoção no provedor não cabe na mesma transação ENTÃO esta regra volta ao Desenho Funcional antes do código, em vez de aceitar um estado intermediário; a sessão expirada no meio do diálogo faz o pedido ser recusado sem efeito (BR21.22); uma ação de outro aparelho feita antes da exclusão é apagada com ela, e uma feita depois é recusada porque a sessão não existe mais'
    violation: nada é apagado; a mensagem de erro aparece no diálogo, que continua aberto
    source: FR9.2, AC6.2.2, AC6.2.3, contract-summary contrato 5 (responde à pergunta em aberto do contrato: a remoção no provedor entra na transação)
  - id: BR21.18
    statement: Depois da exclusão, o acesso não existe mais.
    category: policy
    applies_to: AccountDeletion, DeviceSession
    trigger: exclusão concluída
    logic: 'o aparelho que excluiu vai à T1 com "Sua conta foi excluída."; os outros aparelhos vão à T1 no próximo uso; entrar com o email e a senha antigos mostra a mesma mensagem de credenciais inválidas de uma conta que nunca existiu; entrar com o Google pelo mesmo email começa uma conta nova, do zero, com novo aceite; um segundo pedido de exclusão da mesma pessoa (clique duplo, dois aparelhos) não apaga nada a mais e leva à T1'
    violation: não se aplica
    source: FR9.2, AC6.2.3
  - id: BR21.19
    statement: Depois da exclusão, nada da pessoa sobra, e os organizadores compartilhados mantêm os totais.
    category: constraint
    applies_to: AccountDeletion
    trigger: exclusão concluída
    logic: 'não sobra perfil, aceite, cartão, renda, preferência de visibilidade, convite pendente para o email dela, espaço pessoal nem dado do espaço pessoal; nos organizadores compartilhados que continuam, os lançamentos dela aparecem como "ex-membro", sem nome nem email, e os totais do mês e as cotas congeladas são iguais aos de antes; a U7 verifica tudo isso num teste de ponta a ponta com as reações da U2, da U3, da U4 e da U6'
    violation: o teste de ponta a ponta falha e bloqueia o merge
    source: FR9.2, AC6.2.2, AC6.2.3, NFR7

  # --- Fonte do email, privacidade e catálogo dos textos ---
  - id: BR21.20
    statement: Nenhuma tela, URL, log ou evento da U7 carrega email, nome, senha ou link de recuperação.
    category: policy
    applies_to: AccountDeletion, PasswordRecoveryLink, DeviceSession
    trigger: qualquer fluxo da U7
    logic: 'os eventos levam só identificadores (AccountDeleted leva personId); os logs da U7 registram só hora, tipo de erro, código e duração; a T2 não repete o email na URL; as mensagens de erro nunca dizem se um email tem conta'
    violation: o teste de logs da U7 falha e bloqueia o merge
    source: NFR7, NFR13
  - id: BR21.21
    statement: O email vem do provedor de autenticação, e o nome vem do perfil.
    category: constraint
    applies_to: UserProfile
    trigger: entrar no produto
    logic: 'o email verificado do provedor é a fonte da verdade; SE o email do perfil difere dele ENTÃO o perfil é atualizado na entrada, sem outra ação da pessoa; o nome de exibição é do perfil e não muda quando o nome da conta Google muda; AccountPortV1.getCurrentPerson devolve esses dois valores'
    violation: não se aplica
    source: FR1.2, R-06 (unit-of-work)
  - id: BR21.22
    statement: A recusa por sessão expirada ou por falta de aceite nunca perde o que a pessoa digitou.
    category: policy
    applies_to: DeviceSession, PolicyAcceptance
    trigger: uma ação recusada por BR21.4 ou BR21.12
    logic: 'a tela mantém o que estava digitado e mostra "Sua sessão terminou. Entre de novo para continuar." ou leva a "Antes de começar"; nada é gravado pela metade'
    violation: não se aplica
    source: NFR9, FR10.3
  - id: BR21.23
    statement: Cada texto legal tem versão e data de vigência, e a versão atual é a de vigência mais recente.
    category: policy
    applies_to: LegalDocumentVersion
    trigger: publicar uma nova versão da política ou dos termos
    logic: 'uma versão publicada nunca muda; um texto novo é uma versão nova com a sua data de vigência; a partir dela, todos passam por BR21.4 na próxima entrada; a versão 1 é escrita a partir do que o produto faz e revisada pelo dono do produto antes de o cadastro em produção abrir para pessoas de fora (Q5)'
    violation: não se aplica
    source: FR9.3 (Q2, Q5)
  - id: BR21.24
    statement: Quem entrou e não ativou pode desistir, e o registro que sobra no provedor não fica para sempre.
    category: policy
    applies_to: SignupAcceptance, AccountDeletion
    trigger: tocar em "Não quero criar a conta" em "Antes de começar", ou cadastro sem ativação por muito tempo
    logic: 'a tela "Antes de começar" de quem ainda não tem perfil mostra "Não quero criar a conta", que remove a pessoa do provedor de autenticação (email, nome e identidade Google) e leva à T1 com "Nada foi guardado."; um cadastro por email nunca confirmado e qualquer pessoa no provedor sem perfil ativado são removidos automaticamente 7 dias depois do cadastro; o pedido pelo canal de titulares (BR21.14) também cobre esse caso'
    violation: não se aplica
    source: FR9.2, NFR7 (revisão U7, achado 2)
  - id: BR21.25
    statement: O aceite do formulário só vale quando a ativação vem da confirmação daquele cadastro.
    category: constraint
    applies_to: SignupAcceptance
    trigger: ativação de um cadastro por email ainda não confirmado
    logic: 'SE a pessoa ativa confirmando o email pelo link daquele cadastro ENTÃO o SignupAcceptance vira o PolicyAcceptance (BR21.3); SE o cadastro nunca confirmado é assumido pelo Google (BR21.7) ou por um link de recuperação ENTÃO o SignupAcceptance é descartado, porque quem marcou a caixa pode não ser quem provou ser dono do email, e a pessoa passa por "Antes de começar"; o link de recuperação confirma o email, porque prova que a pessoa recebe mensagens nele'
    violation: não se aplica
    source: FR1.2, FR1.3, FR9.3 (revisão U7, achados menores)
```

## Resumo

| Grupo | Regras | O que garantem |
|---|---|---|
| Política e aceite | BR21.1–BR21.5, BR21.23–BR21.25 | Ler antes de criar a conta, conta só com aceite, aceite com data e versões, novo aceite a cada versão nova, Google aceita antes de qualquer coisa ser criada, desistir remove o registro do provedor, aceite do formulário só com a confirmação daquele cadastro. |
| Google | BR21.6–BR21.8 | Espaço pessoal pelo Google, mesmo email é a mesma pessoa, cancelar sem erro técnico. |
| Recuperação | BR21.9–BR21.11 | Resposta que não revela contas, link de uso único por 1 hora, troca de senha que encerra os outros aparelhos. |
| Sessão | BR21.12, BR21.13, BR21.22 | 30 dias sem uso, sair só neste aparelho, nada perdido numa recusa. |
| Perfil | BR21.14, BR21.15, BR21.21 | Privacidade e dados com canal e prazo, tema no aparelho, email do provedor e nome do perfil. |
| Exclusão | BR21.16–BR21.20 | "EXCLUIR", operação tudo ou nada na ordem do contrato, acesso removido, nada sobra, nada pessoal em logs. |
