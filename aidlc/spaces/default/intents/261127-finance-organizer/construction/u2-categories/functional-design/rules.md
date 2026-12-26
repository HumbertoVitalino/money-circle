# Regras de Negócio — U2 Categorias (`u2-categories`)

**Entradas:** as mesmas de `entities.md`: `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements` (FR3.2–FR3.4, FR6.6, FR6.8, NFR3), `components`, `contract-summary` e as respostas Q1–Q3. A numeração continua a da U1, que vai até o grupo 5. A regra da U1 que confere a categoria de um lançamento (ativa, do organizador e do tipo certo) continua valendo sem mudança.

```yaml
rules:
  - id: BR6.1
    statement: O nome de uma categoria tem de 1 a 40 caracteres visíveis.
    category: validation
    applies_to: Category
    trigger: criar ou renomear
    logic: o nome é aparado nas pontas e os espaços internos repetidos viram um; SE ficar vazio OU passar de 40 caracteres ENTÃO o pedido é recusado com VALIDATION
    violation: '"Informe um nome" ou "Use até 40 caracteres", com o que foi digitado mantido'
    source: FR3.2
  - id: BR6.2
    statement: Não há dois nomes iguais no mesmo organizador e tipo, sem diferença de maiúsculas e acentos.
    category: constraint
    applies_to: Category
    trigger: criar ou renomear
    logic: SE outra categoria do mesmo organizador e tipo, ativa ou arquivada, tiver o mesmo nome normalizado ENTÃO o pedido é recusado com CONFLICT; a própria categoria não conta, então mudar só a grafia ("pet" para "Pet") é aceito
    violation: '"Essa categoria já existe"; vale também para dois pedidos ao mesmo tempo, em que um grava e o outro recebe a recusa'
    source: FR3.2, AC2.8.3
  - id: BR6.3
    statement: Quando o nome repetido é de uma categoria arquivada, a mensagem diz isso.
    category: policy
    applies_to: Category
    trigger: recusa por BR6.2
    logic: SE a categoria que já tem o nome estiver arquivada ENTÃO a mensagem é "Essa categoria já existe. Ela está arquivada: restaure-a."; nada é restaurado sozinho
    violation: não se aplica
    source: FR3.2 (Q1)
  - id: BR6.4
    statement: Uma categoria criada entra ativa, no fim da ordem do seu tipo, só no organizador em que foi criada.
    category: policy
    applies_to: Category
    trigger: criar
    logic: grava com o tipo escolhido, isDefault falso e sortOrder igual ao maior do tipo no organizador mais 1; aparece para todos os membros ativos desse organizador e em nenhum outro
    violation: não se aplica
    source: FR3.2, AC2.8.1
  - id: BR6.5
    statement: Renomear muda só o nome.
    category: policy
    applies_to: Category
    trigger: renomear
    logic: tipo, organizador e ordem não mudam; lançamentos e resumos antigos passam a mostrar o nome novo
    violation: não se aplica
    source: FR3.2
  - id: BR6.6
    statement: Arquivar tira a categoria do registro sem apagar nada.
    category: policy
    applies_to: Category
    trigger: arquivar
    logic: preenche archivedAt; a categoria sai das opções de registro e continua nos lançamentos e resumos antigos; arquivar uma categoria já arquivada não faz nada e responde com sucesso
    violation: não se aplica
    source: FR3.3, AC2.8.2
  - id: BR6.7
    statement: Uma categoria arquivada pode ser restaurada.
    category: policy
    applies_to: Category
    trigger: restaurar
    logic: limpa archivedAt; ela volta às opções de registro na mesma posição da ordem; restaurar uma categoria ativa não faz nada e responde com sucesso
    violation: não se aplica
    source: FR3.2 (T10)
  - id: BR6.8
    statement: A categoria padrão "Outras" de cada tipo é fixa.
    category: constraint
    applies_to: Category
    trigger: renomear ou arquivar
    logic: SE a categoria for padrão E se chamar "Outras" ENTÃO o pedido é recusado com VALIDATION; assim sempre há ao menos uma categoria ativa de cada tipo
    violation: '"A categoria Outras não pode ser alterada"; a tela não mostra o menu de ações nela'
    source: FR7.2 (Q2)
  - id: BR7.1
    statement: O registro rápido mostra primeiro as categorias que a pessoa mais usa naquele organizador.
    category: calculation
    applies_to: ordem do registro rápido
    trigger: abrir o registro ou trocar o tipo ou o organizador
    logic: 'entre as ativas do tipo, as primeiras são até 5 com uso, da mais usada para a menos usada, com empate pela ordem padrão; SE forem menos de 5 ENTÃO completa com as demais na ordem padrão; as restantes seguem na ordem padrão'
    violation: não se aplica
    source: FR3.4, AC2.7.2
  - id: BR7.2
    statement: O uso conta todo o histórico da própria pessoa no organizador.
    category: calculation
    applies_to: CategoryUsage
    trigger: calcular a ordem
    logic: conta os lançamentos do organizador e do tipo cuja autora é a participação de quem chama, sem limite de período; os lançamentos de outros membros não contam e categorias arquivadas não ocupam vaga
    violation: não se aplica
    source: FR3.4 (Q3), AC2.7.2
  - id: BR7.3
    statement: Sem uso, vale a ordem padrão.
    category: policy
    applies_to: ordem do registro rápido
    trigger: abrir o registro num organizador em que a pessoa ainda não registrou nada
    logic: mostra as 5 primeiras da ordem padrão (em despesa, Alimentação, Mercado, Transporte, Moradia e Saúde, se não foram arquivadas nem renomeadas)
    violation: não se aplica
    source: FR3.1, AC2.7.1, AC2.7.3
  - id: BR7.4
    statement: A falta da contagem de uso não impede o registro.
    category: policy
    applies_to: ordem do registro rápido
    trigger: falha ao ler a contagem de uso
    logic: SE a leitura falhar ENTÃO o registro abre na ordem padrão e a falha é registrada sem dados pessoais nem valores
    violation: não se aplica
    source: NFR9
  - id: BR7.5
    statement: '"Mais" dá acesso a todas as outras categorias ativas.'
    category: policy
    applies_to: registro rápido
    trigger: abrir o registro
    logic: SE houver mais de 5 categorias ativas do tipo ENTÃO mostra as 5 primeiras e "Mais", que abre a lista completa; SENÃO mostra todas, sem "Mais"
    violation: não se aplica
    source: FR3.4, AC2.7.1
  - id: BR8.1
    statement: Só um membro ativo vê ou altera as categorias de um organizador.
    category: authorization
    applies_to: listar, criar, renomear, arquivar, restaurar e ordenar
    trigger: qualquer pedido
    logic: SE quem chama não tiver participação ativa no organizador ENTÃO o resultado é NOT_FOUND, sem nenhum dado; dono e membro têm os mesmos direitos sobre categorias
    violation: a operação é recusada pela aplicação e pelo banco
    source: FR3.2, FR6.8, NFR3, AC2.8.1
  - id: BR8.2
    statement: No banco, um membro só muda o nome e o arquivamento.
    category: authorization
    applies_to: Category
    trigger: qualquer escrita
    logic: as regras de acesso do banco não deixam mudar organizador, tipo, marca de padrão ou ordem de uma categoria existente, nem apagar categoria fora da reação de BR8.3; testes automatizados tentam cada escrita como não membro
    violation: a operação é recusada pelo banco
    source: NFR3, FR3.3
  - id: BR8.3
    statement: Apagar um organizador apaga as categorias dele.
    category: policy
    applies_to: Category
    trigger: OrganizerDeleted
    logic: apaga todas as categorias do organizador, na mesma transação de quem publicou; repetir não faz nada; SE falhar ENTÃO a transação inteira é desfeita
    violation: o organizador não é apagado
    source: FR6.6, FR9.2, AC4.7.2, AC6.2.3
```

## Resumo

| Regra | Em uma frase |
|---|---|
| BR6.1 | Nome de 1 a 40 caracteres, sem espaços sobrando |
| BR6.2 | Sem nome repetido por organizador e tipo |
| BR6.3 | A recusa avisa quando a repetida está arquivada |
| BR6.4 | Categoria nova entra no fim, só naquele organizador |
| BR6.5 | Renomear muda só o nome |
| BR6.6 | Arquivar esconde do registro e mantém o histórico |
| BR6.7 | Restaurar devolve a categoria ao registro |
| BR6.8 | "Outras" é fixa |
| BR7.1 | As até 5 mais usadas primeiro |
| BR7.2 | Uso da própria pessoa, em todo o histórico |
| BR7.3 | Sem uso, ordem padrão |
| BR7.4 | Falha na contagem não bloqueia o registro |
| BR7.5 | "Mais" quando há mais de 5 |
| BR8.1 | Só membro ativo |
| BR8.2 | O banco limita o que pode mudar |
| BR8.3 | Organizador apagado leva as categorias |
