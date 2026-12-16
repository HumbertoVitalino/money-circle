# Regras de Negócio — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Histórias: US1.1, US1.5, US2.1, US3.4 e US4.8 de `inception/user-stories/stories.md`, atribuídas à U1 em `inception/units-generation/unit-of-work-story-map.md`.
- Requisitos: `inception/requirements-analysis/requirements.md`.
- Componentes e contratos: `inception/domain-design/components.md` e `inception/contract-design/contract-summary.md`.
- Respostas: Q1–Q4 de `functional-design-questions.md` e as premissas confirmadas no resumo.

```yaml
rules:
  # BR1 — Account: cadastro e entrada
  - id: BR1.1
    statement: O email do cadastro e da entrada precisa ter formato válido.
    category: validation
    applies_to: cadastro, entrada
    trigger: a pessoa sai do campo de email ou envia o formulário
    logic: SE o email não tiver um "@" com texto antes e um domínio com ponto depois ENTÃO o envio é recusado
    violation: '"Digite um email válido" abaixo do campo, mantendo o que foi digitado'
    source: FR1.1
  - id: BR1.2
    statement: A senha tem pelo menos 8 caracteres, com ao menos uma letra e um número.
    category: validation
    applies_to: cadastro
    trigger: a pessoa sai do campo de senha ou envia o formulário
    logic: SE a senha tiver menos de 8 caracteres, OU não tiver letra, OU não tiver número ENTÃO o envio é recusado
    violation: '"A senha precisa ter pelo menos 8 caracteres, com letras e números" abaixo do campo'
    source: FR1.1 (Q4)
  - id: BR1.3
    statement: O nome de exibição é pedido no cadastro e tem de 1 a 60 caracteres visíveis.
    category: validation
    applies_to: cadastro
    trigger: a pessoa sai do campo "Como você quer ser chamado?" ou envia o formulário
    logic: o nome é aparado nas pontas; SE ficar vazio OU passar de 60 caracteres ENTÃO o envio é recusado
    violation: '"Diga como você quer ser chamado" ou "Use até 60 caracteres" abaixo do campo'
    source: FR1.1 (Q2)
  - id: BR1.4
    statement: O cadastro nunca revela se um email já tem conta.
    category: policy
    applies_to: cadastro
    trigger: envio do cadastro com um email já cadastrado
    logic: a resposta é a mesma de um cadastro novo, "Enviamos um link de confirmação para o seu email", e a tela sugere entrar ou recuperar a senha
    violation: nenhuma mensagem diferente para email existente
    source: FR1.1, AC1.1.3
  - id: BR1.5
    statement: Quem não confirmou o email não entra.
    category: authorization
    applies_to: entrada
    trigger: entrada com email e senha corretos de uma conta não confirmada
    logic: SE o email não estiver confirmado ENTÃO a entrada é recusada e a tela oferece "Reenviar link"
    violation: '"Confirme seu email para entrar."'
    source: FR1.1, AC1.1.2
  - id: BR1.6
    statement: Criar a conta envia um email com o link de confirmação.
    category: policy
    applies_to: cadastro
    trigger: cadastro aceito
    logic: o provedor de autenticação envia o link; o prazo de validade do link segue o padrão do provedor
    violation: se o envio falhar, a tela mostra "Não foi possível enviar o email agora. Tente reenviar em alguns minutos."
    source: FR1.1, AC1.1.1
  - id: BR1.7
    statement: Uma entrada com credenciais erradas não diz qual delas errou.
    category: policy
    applies_to: entrada
    trigger: email inexistente ou senha errada
    logic: a resposta é sempre a mesma mensagem
    violation: '"Email ou senha incorretos."'
    source: FR1.1
  - id: BR1.8
    statement: A primeira entrada depois da confirmação ativa a pessoa uma única vez.
    category: policy
    applies_to: UserProfile
    trigger: entrada com sucesso
    logic: SE activatedAt estiver vazio ENTÃO grava activatedAt e publica AccountActivated, na mesma transação; SE já estiver preenchido ENTÃO não publica nada
    violation: nenhuma; uma segunda entrada não publica o evento de novo
    source: FR1.6, AC1.5.2

  # BR2 — Organizers: espaço pessoal e pertencimento
  - id: BR2.1
    statement: Ao ativar a pessoa, o espaço "Pessoal" é criado, com ela como dona, uma única vez.
    category: policy
    applies_to: Organizer, Membership
    trigger: AccountActivated
    logic: SE a pessoa ainda não tiver organizador personal ENTÃO cria o Organizer "Pessoal" (personal), a Membership owner active e publica OrganizerCreated; SENÃO não faz nada
    violation: um segundo organizador personal é recusado pela restrição de unicidade
    source: FR1.6, AC1.5.1, AC1.5.2
  - id: BR2.2
    statement: Só um membro ativo lê, lista ou altera dados de um organizador; para os outros o organizador não existe.
    category: authorization
    applies_to: todo caso de uso que recebe um organizerId
    trigger: qualquer leitura ou escrita
    logic: SE quem chama não tiver Membership active no organizador ENTÃO o resultado é NOT_FOUND, sem nenhum dado
    violation: '"não encontrado" na tela; nenhum dado retornado'
    source: FR6.8, NFR3, AC4.8.1
  - id: BR2.3
    statement: Na U1, o espaço pessoal não é renomeado nem apagado.
    category: constraint
    applies_to: Organizer personal
    trigger: qualquer pedido de renomear ou apagar
    logic: não há caso de uso para isso na U1
    violation: não se aplica
    source: FR1.6
  - id: BR2.4
    statement: O organizador padrão do registro é o último usado, e no início é o espaço pessoal.
    category: policy
    applies_to: registro rápido
    trigger: abrir o registro
    logic: usa a Membership active com o lastUsedAt mais recente; SE nenhuma tiver lastUsedAt ENTÃO usa o organizador personal; registrar atualiza o lastUsedAt da participação autora
    violation: não se aplica
    source: FR2.1, FR2.2

  # BR3 — Categories
  - id: BR3.1
    statement: Todo organizador nasce com a lista padrão de categorias, nesta ordem.
    category: policy
    applies_to: Category
    trigger: OrganizerCreated
    logic: 'cria, com isDefault e sortOrder na ordem: despesa Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer, Educação, Contas, Compras, Outras; receita Salário, Freelance, Rendimentos, Presentes, Outras'
    violation: se falhar, a transação inteira desfaz, inclusive o organizador
    source: FR3.1 (Q1)
  - id: BR3.2
    statement: A categoria de um lançamento é ativa, do mesmo organizador e do mesmo tipo.
    category: validation
    applies_to: Transaction
    trigger: registrar
    logic: SE a categoria estiver arquivada, OU for de outro organizador, OU de outro tipo ENTÃO o registro é recusado com VALIDATION
    violation: '"Escolha uma categoria" no formulário'
    source: FR2.1, FR3.3

  # BR4 — Ledger: registrar e listar
  - id: BR4.1
    statement: O valor de um lançamento é de R$ 0,01 a R$ 9.999.999,99, em centavos inteiros.
    category: constraint
    applies_to: Transaction.amountCents
    trigger: registrar
    logic: SE amountCents for menor que 1 OU maior que 999999999 ENTÃO VALIDATION
    violation: '"Digite um valor" (zero) ou "O valor máximo é R$ 9.999.999,99"'
    source: FR2.1, NFR5
  - id: BR4.2
    statement: O valor digitado vira centavos exatos, com no máximo duas casas.
    category: calculation
    applies_to: campo de valor
    trigger: cada tecla no campo
    logic: dígitos antes da vírgula são reais; a vírgula separa os centavos; um terceiro dígito depois da vírgula é ignorado (12,345 vira R$ 12,34); o valor guardado é o mostrado
    violation: o campo nunca mostra três casas decimais
    source: FR2.1, AC2.1.3
  - id: BR4.3
    statement: Com valor zero ou sem categoria, Registrar fica desabilitado.
    category: validation
    applies_to: registro rápido
    trigger: valor ou categoria mudam
    logic: SE o valor for R$ 0,00 OU nenhuma categoria estiver escolhida ENTÃO Registrar fica desabilitado
    violation: '"Digite um valor" junto ao botão quando o valor é zero'
    source: FR2.1, AC2.1.2
  - id: BR4.4
    statement: A data de um lançamento e o mês dele seguem o fuso de Brasília.
    category: calculation
    applies_to: Transaction.occurredOn
    trigger: registrar
    logic: occurredOn é a data de hoje em America/Sao_Paulo no momento do registro; o mês de um lançamento é o mês de occurredOn
    violation: não se aplica
    source: FR2.1, FR7.6
  - id: BR4.5
    statement: O autor de um lançamento é a participação ativa de quem registra.
    category: policy
    applies_to: Transaction.authorMembershipId
    trigger: registrar
    logic: authorMembershipId é a Membership active de quem chama naquele organizador
    violation: sem participação ativa, NOT_FOUND (BR2.2)
    source: FR2.5, ADR-004
  - id: BR4.6
    statement: Repetir o mesmo envio não cria um segundo lançamento.
    category: constraint
    applies_to: Transaction.idempotencyKey
    trigger: registrar
    logic: SE já existir lançamento com a mesma idempotencyKey da mesma participação E os mesmos dados ENTÃO devolve esse lançamento; SE os dados forem diferentes ENTÃO CONFLICT; durante o envio o botão mostra "Salvando…" e fica desabilitado
    violation: um lançamento só
    source: FR2.7 (Q3)
  - id: BR4.7
    statement: Na U1 o registro rápido grava uma saída.
    category: constraint
    applies_to: registro rápido
    trigger: registrar
    logic: kind é sempre expense; as categorias mostradas são as de despesa, as 5 primeiras da ordem padrão e "Mais" com as outras
    violation: não se aplica
    source: FR2.2
  - id: BR4.8
    statement: A lista mostra os lançamentos do mês atual, do mais recente ao mais antigo, agrupados por dia, 50 por vez.
    category: policy
    applies_to: lista do mês
    trigger: abrir o início ou rolar até o fim da lista
    logic: mês atual de Brasília; ordem por occurredOn decrescente, depois createdAt decrescente, depois transactionId; grupos "Hoje", "Ontem" e "dd/mm"; carrega mais 50 ao chegar ao fim
    violation: não se aplica
    source: FR7.5, AC2.1.1, AC3.4.1
  - id: BR4.9
    statement: Uma falha ao carregar a lista mostra o erro no lugar da lista.
    category: policy
    applies_to: lista do mês
    trigger: a leitura falha
    logic: a lista vira "Não foi possível carregar. Tentar de novo.", e tocar em "Tentar de novo" lê outra vez
    violation: nunca mostra uma lista vazia no lugar de um erro
    source: FR10.3, AC3.4.3
  - id: BR4.10
    statement: Um mês sem lançamentos mostra o convite para registrar.
    category: policy
    applies_to: início
    trigger: a lista do mês está vazia
    logic: mostra "Nenhum lançamento ainda. Toque em + para registrar o primeiro."
    violation: não se aplica
    source: FR10.3, AC1.5.1
  - id: BR4.11
    statement: Cada linha da lista traz data, categoria, valor com sinal e o autor; o autor só aparece na tela em organizadores compartilhados.
    category: policy
    applies_to: lista do mês
    trigger: mostrar uma linha
    logic: a linha traz o nome da categoria, o valor com "−" para saída, a data do grupo e o rótulo do autor; no espaço pessoal o autor é sempre a própria pessoa e não é mostrado (mockups T3)
    violation: não se aplica
    source: FR7.5, FR2.5, AC3.4.1

  # BR5 — Isolamento e registros de erro
  - id: BR5.1
    statement: Toda tabela tem regras de acesso por linha no banco, e tentativas de ler ou escrever como não membro falham.
    category: authorization
    applies_to: UserProfile, Organizer, Membership, Category, Transaction
    trigger: qualquer acesso ao banco
    logic: UserProfile só pela própria pessoa; Organizer, Membership, Category e Transaction só por quem tem Membership active no organizador; testes automatizados tentam ler e escrever como não membro em cada tabela
    violation: a operação é recusada pelo banco
    source: NFR3, AC4.8.2
  - id: BR5.2
    statement: Erros do servidor são registrados sem dados pessoais nem valores.
    category: policy
    applies_to: registro de erros
    trigger: falha inesperada
    logic: o registro tem hora, tipo do erro e um identificador de correlação; nunca nome, email, valor ou descrição
    violation: não se aplica
    source: NFR13, AC4.8.3
```

## Resumo das regras

| Grupo | Regras | Do que tratam |
|---|---|---|
| BR1 Account | BR1.1–BR1.8 | Email, senha (8 com letra e número), nome no cadastro, mensagens que não revelam contas, confirmação e ativação única |
| BR2 Organizers | BR2.1–BR2.4 | Espaço "Pessoal" único, pertencimento como única porta de acesso, último organizador usado |
| BR3 Categories | BR3.1–BR3.2 | Lista padrão de 15 categorias e validação da categoria do lançamento |
| BR4 Ledger | BR4.1–BR4.11 | Valor em centavos, digitação, data de Brasília, autor, chave contra duplicados, lista do mês e os seus estados |
| BR5 Isolamento | BR5.1–BR5.2 | Regras de acesso por linha em toda tabela e erros sem dados pessoais |
