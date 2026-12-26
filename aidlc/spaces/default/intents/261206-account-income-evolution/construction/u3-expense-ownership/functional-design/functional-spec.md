# Especificação funcional — U3 ("de quem é" e confirmação)

**Entradas:**
- `entities.md` e `rules.md` desta etapa;
- `inception/user-stories/stories.md`: US2.1, US2.2, US2.3 e a parte de U3 em US7.1;
- `inception/contract-design/contract-summary.md`: contratos 2, 10, 11 e 12;
- `inception/refined-mockups/mockups.md` (R9) e `interaction-spec.md` (`OwnershipChoice` e `TransactionRow`);
- o código de hoje: `split_mode`, `private.split_expense_total`, `app.ensure_series_month`, `app.write_installments`, `changeSplitMode`, `editTransaction` e a reação do IncomeSplit a `MembershipEnded`;
- respostas Q1 a Q3 de `functional-design-questions.md`.

## Visão geral

Num organizador compartilhado, cada gasto passa a dizer de quem é:
- **Dividida:** cada membro arca com a cota da Divisão do mês;
- **Só minha:** quem lançou arca com 100%;
- **Só de [nome]:** a pessoa nomeada arca com 100%, depois de confirmar.

Enquanto espera a confirmação, ou depois de recusado, o gasto não desconta de ninguém e fica fora dos totais e da Divisão. A pessoa nomeada confirma ou recusa na tela do gasto. Recusado, quem lançou decide entre Fica só minha, Dividir ou Apagar. Mudar o valor, a data ou de quem é pede confirmação de novo, salvo quando quem muda é a própria pessoa nomeada. Se ela sai do organizador, o que esperava por ela vira recusado.

Tudo fica no Ledger. O IncomeSplit só muda a soma interna que lê os gastos Divididos. A tela de Pendências e o saldo chegam em U4, que lê as listas e a parte de cada um pela porta do Ledger.

## Fluxos

### F1. Registrar um gasto com "de quem é" (R9)

1. A pessoa abre o registro rápido num organizador compartilhado. O grupo "De quem é" vem em Dividida (BR1.1). No Pessoal, o grupo não aparece (BR1.2).
2. Ela escolhe Só minha, ou Só de [nome]. Com três ou mais membros ativos, "Só de..." abre a lista dos outros membros ativos (BR1.3, BR9.1).
3. Com Só de [nome] marcada, o formulário mostra "[nome] precisa confirmar este gasto. Até lá ele não desconta de ninguém." (BR9.1)
4. Ao lançar, o gasto (ou a série, ou a compra) é gravado. Com Só de [nome], ele nasce esperando (BR2.1), e a linha da lista mostra "aguardando confirmação de [nome]" (BR7.3). Na série e na compra, o banco copia a escolha para as ocorrências e as parcelas (BR5.1).

### F2. Confirmar ou recusar (pessoa nomeada)

1. Na lista do organizador, a linha mostra "aguardando sua confirmação" (BR7.3).
2. Ao abrir o gasto, o topo da tela mostra [Confirmar] e [Recusar] (BR9.2).
3. Confirmar chama a resposta. O banco confere que quem chama é a pessoa ativa nomeada e que o gasto espera (BR2.3). Ele grava `confirmed` no gasto e em todo o grupo que espera a mesma pessoa (BR2.4, BR5.2). O Toast diz "Gasto confirmado.", e o gasto passa a descontar 100% dela.
4. Recusar pede confirmação ("Recusar este gasto? Quem lançou vai decidir o que fazer com ele."). Depois grava `refused` do mesmo jeito. O Toast diz "Gasto recusado.".
5. Um gasto que já foi respondido ou mudou recebe CONFLICT, e a tela recarrega (BR2.3).

### F3. Decidir um gasto recusado (quem lançou)

1. A linha mostra "recusado por [nome]", ou "recusado: ex-membro saiu do organizador" quando a pessoa saiu (BR7.3, BR6.3).
2. Ao abrir, quem lançou vê [Fica só minha], [Dividir] e [Apagar] (BR9.2).
3. Fica só minha e Dividir gravam a escolha e tiram o gasto dos recusados. Numa série ou compra, isso vale para o grupo recusado da mesma pessoa (BR4.1, BR5.4).
4. Apagar segue a exclusão que já existe para aquele tipo de lançamento: gasto avulso, ocorrência ("só este mês" ou "este e os próximos") ou compra inteira (BR4.1).
5. Os outros membros não veem essas ações. Eles editam e apagam como sempre (BR4.2, BR4.3).

### F4. Editar um gasto (reconfirmação)

1. Na edição, o grupo "De quem é" mostra as opções do ponto de vista de quem edita (BR1.4).
2. Num Só de [nome] confirmado, mudar o valor, a data ou de quem é mostra o aviso "[nome] vai precisar confirmar este gasto de novo." antes de salvar, quando quem edita não é a pessoa nomeada (BR3.4).
3. Ao salvar, um gatilho do banco decide a situação (BR3.6), a partir da linha anterior, da nova e de quem grava (BR3.1 a BR3.3, BR3.5):
   - volta a esperar quando outra pessoa mudou valor, data ou de quem é;
   - vira recusado, em vez de esperar, quando a pessoa nomeada já saiu do organizador;
   - continua confirmado quando a própria pessoa nomeada muda valor ou data de um gasto que ela já tinha confirmado, ou quando só mudaram a descrição ou a categoria;
   - nasce confirmado quando quem grava nomeia a si mesmo (por exemplo, "Só minha" num gasto lançado por outra pessoa);
   - um gasto que espera ou foi recusado continua assim quando a própria pessoa nomeada muda valor, data, descrição ou categoria: só a resposta o confirma ou recusa.
4. Numa ocorrência, a mudança vale para "só este mês" ou "este e os próximos". Numa parcela, vale para a compra inteira (BR5.3).

### F5. A pessoa nomeada sai do organizador

1. A pessoa sai, é removida ou exclui a conta. O Organizers encerra a participação e publica `MembershipEnded`.
2. Na mesma transação, a reação do Ledger chama a função restrita da saída. Ela aceita só uma participação encerrada nessa transação (BR6.1).
3. Todo gasto, série e compra que esperava por ela passa a recusado. O que ela já tinha confirmado continua dela (BR6.2).
4. Quem lançou passa a ver o gasto como recusado, com a marca da saída, e decide como em F3. Uma falha desfaz a saída inteira.

### F6. A Divisão e os totais

1. A Divisão do mês (`app.month_split`) e o congelamento passam a somar só os gastos com `ownership = split` (BR7.1).
2. Os totais do organizador (total do mês, por categoria, por mês e por organizador) deixam de fora os gastos que esperam ou foram recusados (BR7.2).
3. A lista do mês continua mostrando todos, com as marcas (BR7.3).

### F7. Leituras para U4

O Ledger passa a oferecer pela porta (contrato 2), com testes já em U3:
- `listMyPendingConfirmations`: os gastos que esperam a resposta da pessoa;
- `listMyRefusedExpenses`: os gastos recusados que a pessoa lançou;
- `getMyShareInputs(from, to)`: o que entra na parte da pessoa em cada gasto (BR7.4).

Até U4, as pendências aparecem só na lista do organizador (`unit-of-work.md`).

### F8. Migração

A migração acrescenta os quatro campos às três tabelas e converte `split` em `split` e `individual` em `author`. O Pessoal continua vazio (BR8.2). Os privilégios de UPDATE de `authenticated` nas duas colunas da confirmação são retirados (BR2.6).

O código de U3 não lê mais `split_mode`. Enquanto a coluna existir, o banco mantém `split_mode` e `ownership` iguais nos dois sentidos (BR8.4). Assim, se a publicação voltar ao código anterior, o que ele grava continua entrando na Divisão certa. A coluna e essa ponte saem juntas numa entrega posterior.

Num mês com a Divisão congelada, mudar de quem é um gasto é permitido e não recalcula a Divisão congelada (BR7.6).

## Mudanças por componente

| Componente | Mudança |
|---|---|
| Ledger (banco) | Quatro colunas em `app.transaction`, `app.recurring_series` e `app.installment_purchase`, com o check do domínio de valores. Sem UPDATE de `authenticated` em `confirmation_status` e `confirmation_answered_at`. Um gatilho BEFORE INSERT OR UPDATE nas três tabelas decide a situação numa gravação comum (BR2.1, BR3.1 a BR3.3, BR3.5); os caminhos restritos ligam uma marca local da transação, e então o gatilho mantém a situação que eles gravam (BR3.6). A ponte entre `split_mode` e `ownership` (BR8.4). `app.answer_expense_confirmation` (BR2.3, BR2.4, BR5.2) e a função restrita da saída (BR6.1) são novas. `app.ensure_series_month` e `app.write_installments` copiam os campos novos (BR5.1). |
| Ledger (domínio e casos de uso) | `Ownership` no lugar de `SplitMode`, num domínio de valores só. `changeSplitMode` vira `changeOwnership`. `recordTransaction`, `editTransaction` e `editPurchase` passam a receber a escolha. Entram `answerConfirmation`, `decideRefused` e a reação a `MembershipEnded`. |
| Ledger (porta) | `OwnershipV2` em `ExpenseViewV2`, os totais sem pendentes e recusados, `listMyPendingConfirmations`, `listMyRefusedExpenses` e `getMyShareInputs` (contrato 2). |
| IncomeSplit (banco) | `private.split_expense_total` passa a filtrar `ownership = 'split'`. `app.month_split` e `app.freeze_split_on_exit` não mudam de assinatura. |
| Eventos | O Ledger assina `MembershipEnded`, depois do IncomeSplit. O `x-subscribers` do catálogo e o teste do catálogo mudam juntos. |
| UiKit | `OwnershipChoice` no lugar de `SplitModeSection`, com os estados de `interaction-spec.md` (default, only-other, member-pick, reconfirm, hidden e disabled). O estado `locked` é de U7. `TransactionRow` ganha as marcas em texto. |
| WebApp | Registro rápido e edição com `OwnershipChoice`. A tela do gasto mostra as ações de BR9.2. As ações novas passam por `guarded` (mesma origem). Os códigos de registro são os de BR8.3. |
| Contratos | Os contratos 10 e 12 mudam como diz o fim de `rules.md`. |
| Dublês | `src/testing/in-memory.ts` com `Ownership`, a regra da gravação, a resposta, a saída e os totais sem pendentes e recusados. |

## Modelo de dados

```mermaid
erDiagram
  MEMBERSHIP ||--o{ TRANSACTION : "lança (author)"
  MEMBERSHIP ||--o{ TRANSACTION : "é nomeada (owner)"
  RECURRING_SERIES ||--o{ TRANSACTION : "ocorrências"
  INSTALLMENT_PURCHASE ||--|{ TRANSACTION : "parcelas"
  TRANSACTION {
    uuid id
    uuid author_membership_id
    text ownership
    uuid owner_membership_id
    text confirmation_status
    timestamptz confirmation_answered_at
  }
  RECURRING_SERIES {
    text ownership
    uuid owner_membership_id
    text confirmation_status
  }
  INSTALLMENT_PURCHASE {
    text ownership
    uuid owner_membership_id
    text confirmation_status
  }
```

Em texto: cada gasto é lançado por uma participação e pode nomear outra. A série e a compra guardam a mesma escolha, que o banco copia para as ocorrências e as parcelas.

## Estados da confirmação de um gasto Só de [nome]

```mermaid
stateDiagram-v2
  [*] --> Esperando: gravado por outra pessoa (BR2.1)
  [*] --> Confirmado: gravado pela própria pessoa nomeada (BR3.3)
  Esperando --> Confirmado: a pessoa nomeada confirma (BR2.4)
  Esperando --> Recusado: a pessoa nomeada recusa (BR2.4)
  Esperando --> Recusado: a pessoa nomeada sai (BR6.1)
  Confirmado --> Esperando: outra pessoa muda valor, data ou dono (BR3.1)
  Confirmado --> Recusado: outra pessoa muda valor ou data depois que a pessoa nomeada saiu (BR3.5)
  Recusado --> Esperando: alguém escolhe Só de [nome] de novo (BR4.2)
  Recusado --> [*]: quem lançou escolhe Fica só minha, Dividir ou Apagar (BR4.1)
  Esperando --> [*]: alguém muda para Dividida ou Só de quem lançou, ou apaga
  Confirmado --> [*]: alguém muda para Dividida ou Só de quem lançou, ou apaga
```

Em texto:
- Um gasto Só de [nome] gravado por outra pessoa começa esperando. Gravado pela própria pessoa nomeada, já começa confirmado.
- Esperando, ele passa a confirmado ou a recusado pela resposta da pessoa nomeada, e a recusado quando ela sai.
- Confirmado, volta a esperar quando outra pessoa muda valor, data ou dono. Se a pessoa nomeada já saiu, passa direto a recusado, porque ninguém mais pode responder.
- Recusado, quem lançou decide. Escolher de novo Só de [nome] volta a esperar.
- Mudar para Dividida ou Só de quem lançou, ou apagar, tira o gasto desses estados.

## Testes previstos

| Camada | O que prova |
|---|---|
| Unidade (domínio) | Domínio de valores de `Ownership` (BR1.1 a BR1.3), opções do ponto de vista de quem grava (BR1.4), a situação depois da gravação (BR2.1, BR3.1 a BR3.3), `rule` de `ShareInput` (BR7.4) e as marcas (BR7.3, BR6.3) |
| Unidade (casos de uso, com dublês) | Registrar com cada escolha; editar com e sem reconfirmação; responder como a pessoa nomeada, quem lançou e outro membro; decidir um recusado; série "só este mês" e "este e os próximos"; compra; saída da pessoa nomeada |
| Integração (Supabase local) | Migração sobre os dados de hoje (`split` e `individual`); RLS e privilégios: confirmar como quem lançou, outro membro, UPDATE direto e não membro (AC2.2.3; US7.1); `app.answer_expense_confirmation` (42501, 22023, 40001, grupo da mesma pessoa); regra da gravação no banco (BR2.1, BR3.1 a BR3.3); `ensure_series_month` e `write_installments` copiando os campos; saída recusando o que esperava e mantendo o confirmado, e uma falha desfazendo a saída; Divisão só com Dividida (AC2.1.2); totais sem pendentes e recusados (AC2.2.1); `getMyShareInputs` e as duas listas; equivalência da `rule` entre TypeScript e SQL; logs sem valores |
| Componentes | `OwnershipChoice` (cada estado e o teclado), marcas de `TransactionRow`, ações da tela do gasto |
| Ponta a ponta (axe) | Lançar Só da Ana e Ana confirmar (AC2.2.1, AC2.2.2); Ana recusar e quem lançou escolher Dividir (AC2.2.5, AC2.2.6); reconfirmação ao mudar o valor (AC2.3.1); três membros escolhendo o nome (AC2.1.5); tudo só com o teclado |
