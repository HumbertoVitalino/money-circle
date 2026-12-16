# Especificação funcional — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U5, e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/user-stories/stories.md` (stories): US4.1, US4.2, US4.3, US4.4, US4.5 e US4.6, e a parte de U5 em US7.1 e US7.2;
- `inception/requirements-analysis/requirements.md` (requirements): FR6, FR7.3, FR8.6, FR8.8, FR10 a FR13 e FR17, com as premissas do Pessoal da convidada, do fim automático do compartilhamento e da compra aguardando confirmação;
- `inception/domain-design/components.md` (components) e `decisions.md`: ADR-013, ADR-014 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 2, 6, 10, 12 e 13;
- `inception/refined-mockups/mockups.md`: R1, R7, R9, R10, R11 e R12;
- `entities.md` e `rules.md` desta pasta, e as respostas Q1 a Q5 de `functional-design-questions.md`.

Este arquivo é a fonte da verdade dos fluxos e dos estados de U5. As entidades estão em `entities.md` e as regras em `rules.md`; as duas vistas no fim deste arquivo são derivadas delas.

## O que U5 entrega

- **Cartões no painel (US4.1).** Os cartões saem do Perfil e viram a seção "Cartões" do painel (R1, R10), com o mesmo cadastro de hoje: criar, renomear, mudar o fechamento, arquivar e restaurar.
- **Compartilhamento (US4.2).**
  - O dono convida quem divide com ele um organizador compartilhado ativo (R11).
  - A convidada aceita ou recusa em Pendências (R7).
  - O dono pode cancelar o convite ou parar de compartilhar, e a convidada pode sair.
  - O compartilhamento termina sozinho quando os dois deixam de dividir um organizador.
- **Compra no cartão (US4.3).**
  - O dono e a convidada lançam compras à vista ou parceladas no cartão, em qualquer organizador de que participam.
  - Cada compra conta no mês da fatura.
- **Fatura (US4.4).** Cada um vê em detalhe o que é dos organizadores compartilhados de que participa e o próprio Pessoal; o resto aparece numa linha só somada (R12).
- **Pagamento (US4.5).** O dono lança os pagamentos, e a fatura diz a situação em texto.
- **Repasse (US4.6).** A parte da convidada inclui as compras do Pessoal dela no cartão (Q1) e, inteiras, as compras que ela lança em organizadores de que o dono não participa (decisão de 2026-12-09). Qualquer um dos dois lança o repasse, e a fatura mostra o que falta.
- **Privacidade e exclusão (US7.1, US7.2).** RLS em toda tabela nova. A reação a `AccountDeleted` e a `MembershipEnded` está no ADR-018.

## Decisões deste desenho

- **Q1:** a parte da convidada inclui as compras do Pessoal dela feitas no cartão do dono (BR6.1). Isso fecha o ponto deixado em aberto nos esboços refinados e amplia a letra de FR13.4, que somava só a cota nos Divididos e os "Só de [ela]" confirmados.
- **Compras da convidada em organizador sem o dono** (decisão da pessoa em 2026-12-09, na revisão 1 do desenho não funcional, opção "A. Inteira para Ana"). Uma compra que a convidada lança no cartão, num organizador de que o dono não é membro ativo, entra inteira na parte dela, qualquer que seja o "de quem é"; ela acerta com os outros membros pela Divisão daquele organizador (BR6.1). Antes, só a cota dela entrava, e o dono arcava com a cota dos outros membros sem participar do organizador; além disso, a parte deixava o dono deduzir a proporção da Divisão de um organizador que ele não vê. Nos organizadores de que o dono participa, a regra continua a de antes.
- **Q2:** só o dono lança pagamentos (BR5.1). Por isso, na visão da convidada, R12 não tem o botão [Registrar pagamento], só [Registrar repasse].
- **Q3:** pagamento e repasse não têm edição. Quem lançou apaga o próprio registro e lança de novo (BR5.3, BR6.6).
- **Q4:** arquivar não encerra o compartilhamento. O cartão sai das compras novas para os dois, e as faturas continuam visíveis (BR1.4).
- **Q5:** um repasse maior que o que falta é aceito, com aviso (BR6.5).
- **Quem saiu do organizador** (pergunta aberta 2 do contract-summary). A compra no cartão conta no mês da fatura, com a cota da Divisão do organizador nesse mês. Quem saiu responde só até o mês da saída, pela janela de U4. Uma compra cuja fatura cai depois da saída fica com quem ficou (BR3.4, BR3.5).
- **Troca de convidada.** A parte e os repasses da fatura são sempre os da convidada do compartilhamento ativo. Sem compartilhamento ativo, a parte é zero, e o dono vê os repasses antigos só como histórico (BR6.1, BR6.4).
- **Cartão apagado.** As compras perdem o cartão e continuam no mesmo mês da fatura, sem mudar saldo (BR3.6).
- **Compras à vista no cartão.** Hoje só a compra parcelada (de 2 a 24 parcelas) tem cartão. Como FR13.1 pede que a fatura reúna as compras à vista, o gasto avulso ganha o cartão, o fechamento usado e o mês da fatura (contrato 12). O registro rápido (R9) passa a oferecer o cartão também numa compra sem parcelas.

## Fluxos

### F1. Abrir a seção Cartões (BR1.1, BR1.3, BR4.5)

1. A pessoa abre o painel. O bloco "Cartões" lista os cartões dela e os cartões de que é convidada ativa, cada um com a fatura do mês atual e a situação em texto.
2. Ela abre "Cartões" (R10):
   - os cartões próprios mostram "(seu)" e, se compartilhados, "compartilhado com [nome]";
   - os cartões de outra pessoa mostram "(de [nome])";
   - os arquivados ficam numa seção recolhida.
3. Os convites recebidos aparecem no topo da tela e em Pendências.
4. Perfil > Cartões leva a esta tela.

### F2. Cadastrar e mudar um cartão (BR1.2, BR1.3, BR1.5)

1. O dono cria o cartão com nome e fechamento, ou, pelo menu [...], renomeia, muda o fechamento ou arquiva.
2. O servidor confere que quem pede é o dono e valida os campos.
3. Mudar o fechamento não toca nas compras já lançadas: elas guardam o fechamento usado.

### F3. Arquivar e restaurar (BR1.4)

1. O dono arquiva. O cartão some do registro rápido dos dois, e o servidor recusa compra nova nele.
2. Faturas, pagamentos e repasses continuam visíveis ao dono e à convidada. O compartilhamento continua ativo.
3. Restaurar volta a oferecer o cartão aos dois.

### F4. Convidar (BR2.1, BR2.2)

1. O dono abre [Compartilhar] (R11). A lista mostra só as pessoas que dividem com ele um organizador compartilhado ativo, com o nome do organizador.
2. Ele escolhe uma pessoa e envia. O servidor confere de novo a elegibilidade e que o cartão não tem convite pendente nem compartilhamento ativo.
3. O convite fica `invited` e aparece para a convidada em Pendências e no topo de R10. O diálogo do dono mostra "Convite enviado para [nome]" com [Cancelar convite].

### F5. Responder ao convite (BR2.3)

1. A convidada abre Pendências e vê "[dono] convidou você para o cartão [nome]", com [Aceitar] e [Recusar].
2. Aceitar leva a `active`: o cartão aparece para ela, e ela pode lançar compras nele.
3. Recusar leva a `refused`: ela não vê o cartão, e o dono pode convidar de novo.

### F6. Cancelar, parar de compartilhar ou sair (BR2.4, BR2.5)

1. O dono cancela um convite `invited`, que vai para `cancelled`.
2. O dono para de compartilhar, ou a convidada toca "Sair do cartão". Os dois pedem confirmação (`ConfirmDialog`), e o compartilhamento vai para `ended`.
3. Depois disso a convidada não vê o cartão, as faturas, os pagamentos nem os repasses. As compras continuam nos organizadores, com o cartão.

### F7. Fim automático (BR2.6)

1. Uma participação termina: a pessoa sai, é removida ou exclui a conta. O Organizers publica `MembershipEnded` na mesma transação.
2. O Cards confere cada compartilhamento `invited` ou `active` em que a pessoa é dona ou convidada.
3. Se os dois não dividem mais nenhum organizador compartilhado ativo, o `active` vai para `ended` (`no-shared-organizer`) e o `invited` vai para `cancelled`.

### F8. Lançar uma compra no cartão (BR3.1 a BR3.4)

1. No registro rápido (R9), a pessoa escolhe o organizador. A lista de cartões mostra os próprios não arquivados e os de compartilhamentos ativos não arquivados.
2. Ela escolhe o cartão, à vista ou "Parcelar no cartão". A prévia mostra o mês da fatura, ou o mês de cada parcela.
3. O Ledger pede ao Cards `canUseCard` e `getClosingDay`, calcula `invoiceMonth` (BR3.3) e grava a compra com `cardId`, `closingDayUsed` e `invoiceMonth`. "De quem é" e a confirmação seguem U3.
4. O banco confere de novo, na mesma transação, que quem grava pode usar o cartão.
5. A invalidação do saldo de U4 usa `invoiceMonth` (BR7.2).

### F9. Mudar uma compra no cartão (BR3.1, BR3.3, BR7.2)

1. A pessoa muda a data, o cartão ou o valor. O mês da fatura é recalculado com o fechamento atual do cartão escolhido.
2. O saldo é invalidado a partir do menor entre o mês da fatura antigo e o novo.
3. Tirar o cartão de uma compra limpa os três campos. Ela volta a contar pela data.

### F10. Abrir a fatura (BR4.1 a BR4.5, BR6.1, BR6.2, BR6.4)

1. A pessoa abre a fatura de um mês (R12), com `< fatura de [mês] >` para navegar entre os meses.
2. O Cards chama a função restrita `app.card_invoice(cardId, mês)`. A função:
   - confere que quem lê é o dono (sempre) ou a convidada de um compartilhamento `active` (BR4.4);
   - soma as compras do cartão com aquele mês da fatura em todos os organizadores;
   - separa as visíveis (os organizadores compartilhados em que quem lê é membro ativo, e o Pessoal de quem lê) de uma soma única do resto;
   - devolve cada compra visível com organizador, "de quem é" com o nome da pessoa nomeada e situação da confirmação (BR4.6);
   - calcula a parte da convidada ativa (BR6.1): o Pessoal dela inteiro; as compras que ela lançou em organizadores de que o dono não é membro ativo, inteiras; nos outros organizadores, a cota nos Divididos pela Divisão do organizador no mês da fatura, mais "Só de [ela]" confirmados;
   - marca a parte como parcial quando uma Divisão espera, e lista só os organizadores em espera que quem lê vê (BR6.2);
   - soma os pagamentos e os repasses da convidada ativa, e decide a situação.
3. A tela mostra:
   - total, situação, pago e falta pagar;
   - a parte da convidada, já repassado e falta repassar;
   - as compras visíveis, agrupadas por organizador, com "de quem é" e as marcas de confirmação;
   - a linha somada "Pessoal de [nome] (somado)" quando houver;
   - "Parte parcial: a Divisão de [nomes] ainda espera", ou "Parte parcial: uma Divisão ainda espera" quando o organizador em espera não é visível a quem lê;
   - sem compartilhamento ativo, o dono não vê o bloco da parte, e os repasses de convidadas anteriores aparecem como histórico.
4. A visão do dono tem [Registrar pagamento] e [Registrar repasse]. A da convidada tem só [Registrar repasse].

### F11. Registrar e apagar um pagamento (BR5.1 a BR5.4)

1. O dono abre [Registrar pagamento], informa valor e data e envia. O formulário mostra "Juros não são calculados. Se houver, lance como um gasto."
2. Se o pagamento passa do que falta, a tela mostra "O pagamento passa do total em R$ X" e grava.
3. A lista de pagamentos mostra data e valor. O dono pode apagar um pagamento com confirmação.
4. O saldo não muda.

### F12. Registrar e apagar um repasse (BR6.3 a BR6.6)

1. O dono ou a convidada abre [Registrar repasse], informa valor e data e envia.
2. Se o repasse passa do que falta, a tela mostra "O repasse passa do que falta em R$ X" e grava.
3. A lista "Repasses" mostra data, valor e quem registrou. Quem registrou pode apagar o próprio repasse, com confirmação.
4. O saldo não muda.

### F13. Excluir a conta (BR8.2)

Na ordem fixa do ADR-018, depois do Organizers:
1. os compartilhamentos em que a pessoa é convidada vão para `ended` (`account-deleted`) e perdem a referência a ela;
2. os repasses lançados por ela perdem a referência a quem lançou;
3. os cartões dela são apagados, com os compartilhamentos, os pagamentos e os repasses desses cartões;
4. as compras nos organizadores ficam sem cartão, como hoje nas parcelas, e continuam no mesmo mês da fatura (BR3.6).

Uma falha em qualquer passo desfaz a exclusão inteira.

## Estados

### Compartilhamento (`CardShare.status`)

```mermaid
stateDiagram-v2
  [*] --> invited: dono convida (BR2.1, BR2.2)
  invited --> active: convidada aceita (BR2.3)
  invited --> refused: convidada recusa (BR2.3)
  invited --> cancelled: dono cancela (BR2.4) ou fim automático (BR2.6)
  active --> ended: dono para, convidada sai, fim automático ou exclusão de conta (BR2.5, BR2.6, BR8.2)
  refused --> [*]
  cancelled --> [*]
  ended --> [*]
```

Em texto: um convite começa `invited`. Ele vira `active` quando a convidada aceita, `refused` quando ela recusa, e `cancelled` quando o dono cancela ou quando os dois deixam de dividir um organizador. Um `active` vira `ended` pelo dono, pela convidada, pelo fim automático ou pela exclusão de conta. `refused`, `cancelled` e `ended` não mudam mais; um convite novo cria outro registro.

### Situação da fatura (`Invoice.status`)

| Situação | Quando | Texto |
|---|---|---|
| `open` | nenhum pagamento | "Situação: em aberto" |
| `partially-paid` | pagamentos somam menos que o total | "Situação: paga em parte" |
| `paid` | pagamentos somam o total ou mais | "Situação: paga" |

### Bloco de fatura em R10 e R12

| Estado | O que aparece |
|---|---|
| carregando | esqueleto |
| vazio | "Nenhuma compra nesta fatura" |
| com compras | total, situação, parte, compras e registros |
| erro ao ler | aviso com [Tentar de novo] |
| erro ao registrar | o formulário fica com o que foi digitado e mostra [Tentar de novo] |

## Mudanças nos contratos (todas acrescentam; nenhuma quebra)

- **Contrato 6 (`CardsPortV1`):**
  - `cancelInvite(cardId)` (BR2.4);
  - `deletePayment(paymentId)` e `deleteTransfer(transferId)` (BR5.3, BR6.6);
  - `InvoiceV1` ganha `payments[]` (data e valor), `transfers[]` (data, valor e quem registrou: "você" ou o nome do outro; só os da convidada ativa, mais o histórico para o dono), `guestSharePartial: boolean` e `waitingOrganizers[]` (BR6.2), e `canRecordPayment: boolean` (BR5.1);
  - cada item de `visibleItems` ganha `organizerId`, `organizerName`, `organizerKind`, `ownership`, `ownerDisplayName` (só em `member`) e `confirmationStatus` (BR4.6);
  - `CardV1.share.status` continua `invited | active | ended` para quem lê: `refused` e `cancelled` não aparecem.
- **Contrato 2 (`LedgerPortV2`):** `card` passa a valer também nas compras à vista. `ShareInputV2.month` é `invoiceMonth` nas compras com cartão.
- **Contrato 12 (campos do gasto):** `card_id`, `closing_day_used` e `invoice_month` também em `app.transaction`. `closing_day_used` e `invoice_month` existem juntos; `card_id` exige os dois; `card_id` vazio com os dois só depois de o cartão ser apagado (BR3.6). A migração preenche as parcelas já lançadas com o cartão e o fechamento da compra e com `invoice_month` = mês de `occurred_on`.
- **Contrato 13 (`app.card_invoice`):**
  - quem lê: o dono sempre; a convidada só com compartilhamento ativo (BR4.4);
  - `guestShareCents` segue BR6.1, com o Pessoal da convidada (Q1);
  - `visibleItems` ganha os campos de BR4.6;
  - acrescenta `payments`, `transfers`, `guestSharePartial` e `waitingOrganizers`, este só com organizadores visíveis a quem lê;
  - `transferredCents` soma só os repasses da convidada ativa.
- **Contrato 10 (eventos):** os assinantes do Cards em `AccountDeleted` e `MembershipEnded`, como o contrato já prevê.

## Modelo (vista derivada de `entities.md`)

```mermaid
erDiagram
  PERSON ||--o{ CARD : "é dona de"
  CARD ||--o{ CARD_SHARE : "é compartilhado em"
  PERSON ||--o{ CARD_SHARE : "é convidada em"
  CARD ||--o{ EXPENSE : "paga"
  CARD ||--o{ INVOICE_PAYMENT : "recebe pagamento"
  CARD ||--o{ INVOICE_TRANSFER : "tem repasse"
  ORGANIZER ||--o{ EXPENSE : "guarda"
```

Em texto: uma pessoa é dona de vários cartões. Um cartão tem vários compartilhamentos ao longo do tempo, no máximo um pendente ou ativo por vez. As compras do cartão ficam nos organizadores. Pagamentos e repasses ficam ligados ao cartão e ao mês da fatura. A fatura não é guardada.

## Regras (vista derivada de `rules.md`)

| Grupo | Regras |
|---|---|
| Cartões | BR1.1 seção no painel; BR1.2 cadastro; BR1.3 só o dono muda; BR1.4 arquivar sem encerrar; BR1.5 fechamento só para compras novas |
| Compartilhamento | BR2.1 só quem divide um organizador; BR2.2 um por cartão; BR2.3 aceitar ou recusar; BR2.4 cancelar convite; BR2.5 parar ou sair; BR2.6 fim automático |
| Compra no cartão | BR3.1 quem usa; BR3.2 "de quem é" do organizador; BR3.3 mês da fatura; BR3.4 conta no mês da fatura; BR3.5 quem saiu do organizador; BR3.6 cartão apagado |
| Fatura | BR4.1 o que entra; BR4.2 o que cada um vê; BR4.3 nada do somado vaza; BR4.4 quem lê; BR4.5 situação; BR4.6 campos da compra visível |
| Pagamento | BR5.1 só o dono; BR5.2 acima do total; BR5.3 apagar e lançar; BR5.4 juros |
| Parte e repasse | BR6.1 parte com o Pessoal dela; BR6.2 Divisão em espera; BR6.3 os dois lançam; BR6.4 falta; BR6.5 acima do que falta; BR6.6 apagar o próprio |
| Saldo | BR7.1 pagamento e repasse fora; BR7.2 invalidação pelo mês da fatura |
| Privacidade | BR8.1 RLS; BR8.2 exclusão de conta; BR8.3 registros sem valores |

## Casos de borda

- **Compra da convidada num organizador de que o dono não participa.** Ana usa o cartão de Rafa no organizador "Viagem", que ela divide com Caio e em que Rafa não está, numa compra Dividida de R$ 300,00. Na visão de Rafa, a compra entra na linha somada, sem detalhe (BR4.2). A parte de Ana leva os R$ 300,00 inteiros, e ela acerta a cota de Caio com ele pela Divisão da "Viagem" (BR6.1, revisto em 2026-12-09). O mesmo vale para uma compra "Só de Caio" que Ana lança ali, aguardando ou confirmada. Se Rafa entrar na "Viagem", a compra volta a contar pela cota de Ana.
- **Compra no cartão depois do fim do compartilhamento.** A convidada não pode mais lançar (BR3.1). As compras antigas continuam nas faturas do dono, e a parte dela continua calculada, mas ela não vê mais a fatura.
- **Mudar o cartão de uma compra lançada pela convidada depois do fim.** Quem edita precisa poder usar o novo cartão (BR3.1). Quem não pode usar o antigo pode tirá-lo da compra, mas não pode pô-lo de volta.
- **Compra recusada no cartão.** Ela continua no total da fatura até quem lançou decidir (BR4.1) e conta zero na parte de cada um.
- **Fatura sem compras e com pagamento.** A situação é "paga", e o aviso de pagamento acima do total aparece ao lançar.
- **Troca de convidada.** Rafa compartilhou com Ana, parou, e compartilhou com Caio. A fatura mostra a parte de Caio e só os repasses de Caio. Os repasses de Ana ficam no histórico do dono. Uma compra Dividida lançada por Ana num organizador que Caio também divide entra na parte de Caio pela cota dele, porque, fora da regra do organizador sem o dono, a parte segue o "de quem é", não quem lançou; a regra das compras inteiras vale só para as que a convidada ativa lançou.
- **Saída do organizador antes do mês da fatura.** Ana compra em 28/12 no cartão de fechamento 25, na "Casa": a fatura é de janeiro. Ana sai da "Casa" em dezembro. A compra conta zero para Ana e entra na Divisão de janeiro de quem ficou (BR3.5).
- **Saída e volta ao mesmo organizador.** Se o compartilhamento já terminou pelo fim automático, ele não volta sozinho: o dono convida de novo.
- **Dono e convidada em dois organizadores.** Sair de um não termina o compartilhamento enquanto houver outro organizador compartilhado ativo em comum.

## Testes que este desenho pede

- Equivalência do mês da fatura em TypeScript e SQL (BR3.3), com fechamento 31 em fevereiro, último dia do mês e virada do ano (`unit-of-work.md`).
- Integração da fatura (BR4.2, BR4.3) para o dono, a convidada, o convite pendente, o compartilhamento encerrado e o não membro, conferindo que nenhum campo do Pessoal do outro sai na resposta.
- A parte da convidada com Dividido, "Só de [ela]" confirmado e aguardando, "Só de [dono]", Pessoal dela e Divisão em espera (BR6.1, BR6.2).
- A compra da convidada em organizador sem o dono: Dividida, "Só de [outro membro]" aguardando e confirmada, todas inteiras; a mesma compra pela cota depois que o dono entra no organizador; e uma Divisão em espera desse organizador que não deixa a parte parcial (BR6.1, BR6.2).
- O fim automático numa saída e numa exclusão de conta (BR2.6, BR8.2), dentro da ordem do ADR-018.
- A saída do organizador antes do mês da fatura (BR3.5), a troca de convidada (BR6.1, BR6.4) e o cartão apagado que mantém o mês (BR3.6).
- A migração das parcelas já lançadas: nenhum saldo muda de mês.
- Nenhum campo da fatura nomeia organizador oculto, inclusive `waitingOrganizers` (BR4.3, BR6.2).
- O saldo que não muda com pagamento e repasse (BR7.1), e a invalidação pelo mês da fatura (BR7.2).
