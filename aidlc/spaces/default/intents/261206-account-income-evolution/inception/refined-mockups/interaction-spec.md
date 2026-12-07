# Especificação de Interação — Dinheiro no nível da pessoa

**Entradas:** `mockups.md` (R1 a R14), `ideation/rough-mockups/wireframes.md` e `ideation/rough-mockups/user-flow.md`, `inception/user-stories/stories.md`, `inception/requirements-analysis/requirements.md`, `refined-mockups-questions.md` (Q1 a Q4) e os componentes de `src/ui-kit/`. Formato dos componentes: `.claude/knowledge/aidlc-design-agent/component-spec-template.md`.

## Padrões gerais de interação

- **Formulários curtos em diálogo** (`Dialog` no computador, `Drawer` no celular), como o `QuickAdd` da primeira entrega: entradas do mês, entrada avulsa, pagamento, repasse, recarga, aplicar, resgatar, atualizar valor, compartilhar cartão.
- **Validação no campo**, ao sair dele e ao salvar, com a mensagem abaixo do campo e o que foi digitado mantido.
- **Aviso antes de salvar** quando a ação tem efeito que a pessoa não vê na hora: Divisão recalculada (R4), reconfirmação (R9), saldo que vai ficar negativo (R13), patrimônio que recalcula todos os meses (R3). O aviso é texto no próprio formulário, não um segundo diálogo.
- **Confirmação destrutiva** com `ConfirmDialog` só para apagar, recusar, parar de compartilhar e sair do cartão.
- **Retorno de cada ação** em `Toast` e numa região `aria-live="polite"`: "Gasto confirmado.", "Entrada salva.", "Convite enviado para Ana."
- **Valores** com `AmountField` (centavos inteiros, máscara BRL, teclado numérico); nunca ponto flutuante na interface.
- **Recarregar ao voltar**: o painel e o organizador buscam os valores de novo ao abrir, para mostrar o saldo já recalculado depois de qualquer mudança (NFR9).

---

## PersonBalanceCard (saldo do mês da pessoa)

| Field | Value |
|---|---|
| Component | PersonBalanceCard (evolução do `BalanceCard`) |
| Description | Mostra o saldo do mês: saldo anterior, entradas, minha parte nas saídas, aplicações, resgates e saldo final |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | As cinco linhas e o saldo final; a linha de resgates só quando há resgate | dados do mês carregados |
| loading | Esqueleto com a altura final, sem pular | mudança de mês ou primeira carga |
| empty | "Informe seus rendimentos e seu patrimônio para ver o saldo do mês" e [Começar] | sem fontes nem patrimônio |
| before-start | "Seu saldo começa em dezembro de 2026." no lugar dos valores | mês anterior ao início do saldo |
| partial | Título "Saldo do mês (parcial)" e a linha com o organizador e o motivo | alguma Divisão do mês esperando |
| negative | Saldo final com "−", a palavra "negativo" e o token de destaque | saldo final < 0 |
| error | "Não foi possível carregar o saldo." e [Tentar de novo] | falha da consulta |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| month | string (AAAA-MM) | yes | — | Mês exibido |
| balance | object (centavos inteiros: opening, income, myShare, applied, redeemed, closing) | no | — | Valores do mês; ausente em empty e before-start |
| startMonth | string \| null | yes | — | Mês em que o saldo começa |
| pendingSplits | array (organizerName, missing) | no | [] | Divisões em espera que tornam o mês parcial |
| onOpenIncome | function | yes | — | Abre as entradas do mês (R4) |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Largura total da coluna; valores alinhados à direita |
| tablet (768–1024px) | Igual ao celular, dentro da coluna de 480 px |
| desktop (>1024px) | Igual ao celular, dentro da coluna de 480 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `section` com `aria-labelledby` no `h2` "Saldo do mês" |
| Keyboard interaction | Só o botão "Entradas do mês" recebe foco |
| Label / aria-label | Cada linha é texto ("Minha parte nas saídas: menos R$ 2.820,00"), com o sinal lido por extenso |
| Contrast ratio | WCAG AA (4,5:1 texto, 3:1 componentes) |
| Screen reader | O estado parcial e o negativo são lidos como texto, não só pela cor |
| Focus management | Ao fechar R4, o foco volta para "Entradas do mês" |

### Usage Example

```
<PersonBalanceCard month="2026-12" balance={balance} startMonth="2026-12"
  pendingSplits={[]} onOpenIncome={openIncome} />
```

---

## OwnershipChoice (de quem é o gasto)

| Field | Value |
|---|---|
| Component | OwnershipChoice (substitui o `SplitMode`, que só tinha dividida e individual) |
| Description | Escolha entre Dividida, Só minha e Só de [nome] no registro rápido e na edição |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | Dividida marcada | abrir o registro rápido num organizador compartilhado |
| only-other | "Só de [nome]" marcada e a frase sobre a confirmação visível | escolher "Só de" |
| member-pick | Lista dos outros membros ativos | "Só de..." com 3 ou mais membros |
| locked | Só minha marcada e travada, com a frase do VR/VA | "Pago com" = VR ou VA |
| reconfirm | Aviso "Ana vai precisar confirmar este gasto de novo." | editar um "Só de" confirmado mudando valor, data ou dono |
| hidden | Não aparece | organizador Pessoal |
| disabled | Sem interação | salvando |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| members | array (id, name) | yes | — | Outros membros ativos do organizador |
| value | object (kind: split \| mine \| other, memberId?) | yes | split | Escolha atual |
| locked | boolean | no | false | Trava em Só minha (VR/VA) |
| confirmedBefore | boolean | no | false | O gasto já tinha sido confirmado (ativa o aviso de reconfirmação) |
| onChange | function | yes | — | Devolve a nova escolha |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Três opções em segmentos lado a lado; nomes longos são encurtados com o nome inteiro no rótulo acessível |
| tablet (768–1024px) | Igual ao celular |
| desktop (>1024px) | Igual ao celular |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `radiogroup` com legenda "De quem é"; cada opção `radio` |
| Keyboard interaction | Tab entra no grupo; setas mudam a opção; Espaço marca |
| Label / aria-label | "Só de Ana" por extenso; a lista de membros é um `listbox` |
| Contrast ratio | WCAG AA; a opção marcada tem marca e borda, não só cor |
| Screen reader | A frase da confirmação e a do VR/VA são ligadas ao grupo por `aria-describedby` |
| Focus management | Ao travar, o foco fica no campo "Pago com" que causou a trava |

### Usage Example

```
<OwnershipChoice members={[{ id: "ana", name: "Ana" }]} value={{ kind: "split" }}
  locked={paidWithBenefit} confirmedBefore={false} onChange={setOwnership} />
```

---

## PendingList (pendências)

| Field | Value |
|---|---|
| Component | PendingList |
| Description | Tela "Pendências" com as seções Para confirmar, Recusados, Divisão esperando e Convites de cartão |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | Só as seções com itens, cada item com as suas ações | há pendências |
| empty | "Nada esperando por você." e [Voltar ao painel] | sem pendências |
| loading | Esqueleto de dois itens | abrir a tela |
| acting | Botões do item desabilitados e "Salvando..." | ação em andamento |
| done | O item sai da lista com o anúncio do resultado | ação concluída |
| error | O item continua com "Não deu certo. [Tentar de novo]" | falha da ação |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| toConfirm | array (expenseId, organizer, amount, author, date, installments?) | yes | [] | Gastos "Só de [mim]" aguardando |
| refused | array (expenseId, organizer, amount, refusedBy, date) | yes | [] | Gastos que lancei e foram recusados |
| waitingSplits | array (organizerId, organizer, missing: income \| consent) | yes | [] | Divisões que esperam algo de mim |
| cardInvites | array (inviteId, owner, cardName) | no | [] | Convites recebidos (fatia 2) |
| onConfirm / onRefuse / onResolveRefused / onAnswerInvite | function | yes | — | Ações de cada seção |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Itens empilhados; botões ocupam a largura do item quando não cabem lado a lado |
| tablet (768–1024px) | Igual ao celular, na coluna de 480 px |
| desktop (>1024px) | Igual ao celular, na coluna de 480 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Cada seção é um `section` com `h2`; cada item um `article` com `h3` (descrição) |
| Keyboard interaction | Tab percorre as ações; Recusar e Apagar abrem `ConfirmDialog` |
| Label / aria-label | Botões com o nome do gasto: "Confirmar Conserto bicicleta" |
| Contrast ratio | WCAG AA |
| Screen reader | Resultado de cada ação em `aria-live="polite"` |
| Focus management | Depois que um item sai, o foco vai para o próximo item ou, sem itens, para o `h1` |

### Usage Example

```
<PendingList toConfirm={toConfirm} refused={refused} waitingSplits={waiting}
  cardInvites={invites} onConfirm={confirm} onRefuse={refuse}
  onResolveRefused={resolve} onAnswerInvite={answer} />
```

---

## MonthIncomeDialog (entradas do mês)

| Field | Value |
|---|---|
| Component | MonthIncomeDialog (substitui o `IncomeDialog`, que guardava a renda por organizador) |
| Description | Ajuste do valor de cada fonte no mês e lista das entradas avulsas do mês |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | Uma linha por fonte vigente, com padrão e "neste mês" | abrir pelo painel |
| adjusted | A linha mostra "ajustado" e "Voltar ao padrão" | valor do mês diferente do padrão |
| recalc-warning | "A Divisão de dezembro da Casa será recalculada." | há Divisão calculada e não congelada no mês |
| frozen-note | "A Divisão de dezembro da Casa está congelada e não muda." | mês congelado num organizador |
| empty | "Configure seus rendimentos primeiro" com link para R3 | sem fontes |
| loading | Esqueleto das linhas | abrir |
| error | Campos mantidos e [Tentar de novo] | falha ao salvar |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| month | string (AAAA-MM) | yes | — | Mês do diálogo |
| sources | array (id, name, defaultCents, monthCents) | yes | — | Fontes vigentes no mês |
| oneOffs | array (id, description, amountCents, date) | yes | [] | Entradas avulsas do mês |
| affectedSplits | array (organizer, frozen: boolean) | no | [] | Divisões afetadas pelo ajuste |
| onSave | function | yes | — | Salva os ajustes |
| onAddOneOff | function | yes | — | Abre R5 com a data no mês |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | `Drawer` de baixo para cima, até 90% da altura, com o botão Salvar fixo |
| tablet (768–1024px) | `Dialog` centralizado, 480 px |
| desktop (>1024px) | `Dialog` centralizado, 480 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog` com `aria-labelledby` no `h2` "Entradas de dezembro" |
| Keyboard interaction | Foco preso no diálogo; Esc fecha sem salvar |
| Label / aria-label | Cada campo: "Salário dia 20 neste mês" |
| Contrast ratio | WCAG AA |
| Screen reader | Os avisos de recálculo e de congelamento ligados ao botão Salvar por `aria-describedby` |
| Focus management | Abre no primeiro campo; fecha devolvendo o foco a "Entradas do mês" |

### Usage Example

```
<MonthIncomeDialog month="2026-12" sources={sources} oneOffs={[]}
  affectedSplits={[{ organizer: "Casa", frozen: false }]} onSave={save} onAddOneOff={openOneOff} />
```

---

## CardShareDialog (compartilhar cartão)

| Field | Value |
|---|---|
| Component | CardShareDialog |
| Description | Convida, para um cartão, alguém que divide um organizador com o dono; mostra e encerra o compartilhamento |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | Lista das pessoas elegíveis, com o organizador em comum | cartão não compartilhado |
| invited | "Convite enviado para Ana" e [Cancelar convite] | convite sem resposta |
| shared | "Compartilhado com Ana" e [Parar de compartilhar] | convite aceito |
| empty | "Para compartilhar, divida um organizador com a pessoa primeiro." | ninguém elegível |
| loading | Botão "Enviando..." desabilitado | enviando |
| error | "Não foi possível enviar o convite." e [Tentar de novo] | falha, inclusive pessoa não elegível |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| card | object (id, name) | yes | — | Cartão do dono |
| eligible | array (personId, name, sharedOrganizer) | yes | [] | Pessoas que dividem um organizador ativo com o dono |
| share | object (personName, status: invited \| accepted) \| null | no | null | Compartilhamento atual |
| onInvite / onCancel / onStop | function | yes | — | Ações |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | `Drawer` |
| tablet (768–1024px) | `Dialog`, 480 px |
| desktop (>1024px) | `Dialog`, 480 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog`; a lista de pessoas é um `radiogroup` |
| Keyboard interaction | Setas escolhem a pessoa; Enter envia; Esc fecha |
| Label / aria-label | "Ana, divide a Casa com você" |
| Contrast ratio | WCAG AA |
| Screen reader | O texto sobre o que a pessoa vê é lido antes do botão (`aria-describedby`) |
| Focus management | Abre na primeira pessoa; ao fechar, volta para [Compartilhar] |

### Usage Example

```
<CardShareDialog card={{ id: "c1", name: "Nubank Casa" }} eligible={eligible}
  share={null} onInvite={invite} onCancel={cancel} onStop={stop} />
```

---

## InvoiceView (fatura do mês)

| Field | Value |
|---|---|
| Component | InvoiceView |
| Description | Total, situação, pagamentos, parte da pessoa convidada, repasses e compras de uma fatura |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| open | "Situação: em aberto" | sem pagamento |
| partly-paid | "Situação: paga em parte", com "Falta pagar" | pagamentos < total |
| paid | "Situação: paga" | pagamentos ≥ total |
| overpaid-warning | "O pagamento passa do total em R$ 50,00" no formulário, sem bloquear | pagamento digitado > falta pagar |
| empty | "Nenhuma compra nesta fatura" | fatura sem compras |
| loading | Esqueleto | abrir ou mudar de mês |
| error | Formulário mantido e [Tentar de novo] | falha ao registrar |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| viewer | owner \| guest | yes | — | Quem vê; define o que vem em detalhe |
| totalCents, paidCents | integer | yes | — | Total e soma dos pagamentos |
| guestShare | object (shareCents, transferredCents) \| null | no | null | Parte da pessoa convidada e repasses |
| groups | array (label, detailed: boolean, items?, sumCents) | yes | — | Compras por organizador; o Pessoal do outro vem só com sumCents |
| onPay / onTransfer | function | yes | — | Abrem os formulários |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Blocos empilhados; os botões ficam fixos no rodapé |
| tablet (768–1024px) | Igual ao celular, na coluna de 480 px |
| desktop (>1024px) | Igual ao celular, na coluna de 480 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `main` com `h1` (cartão) e `h2` por bloco; compras em `table` com cabeçalhos |
| Keyboard interaction | O seletor de fatura usa o `MonthNav`; Tab percorre os botões |
| Label / aria-label | A linha somada diz "Pessoal de Rafa, somado, R$ 200,00" |
| Contrast ratio | WCAG AA; a situação é texto |
| Screen reader | Mudança de situação depois de um pagamento é anunciada |
| Focus management | Depois de registrar, o foco volta ao botão que abriu o formulário |

### Usage Example

```
<InvoiceView viewer="guest" totalCents={180000} paidCents={150000}
  guestShare={{ shareCents: 70000, transferredCents: 50000 }} groups={groups}
  onPay={pay} onTransfer={transfer} />
```

---

## PaidWithField (pago com)

| Field | Value |
|---|---|
| Component | PaidWithField |
| Description | Escolha entre Conta ou cartão, VR e VA no registro rápido (fatia 4) |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | "Conta ou cartão" marcada; campo Cartão visível | abrir o registro rápido |
| benefit | VR ou VA marcada; campo Cartão escondido; em organizador compartilhado, trava o `OwnershipChoice` | escolher um benefício |
| hidden | Não aparece | pessoa sem benefício cadastrado, ou antes da fatia 4 |
| preset | Benefício já escolhido | aberto pelo "Lançar gasto" de R14 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| benefits | array (id, kind: VR \| VA) | yes | [] | Benefícios da pessoa |
| value | account \| benefitId | yes | account | Escolha atual |
| onChange | function | yes | — | Devolve a escolha |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Segmentos lado a lado |
| tablet (768–1024px) | Igual ao celular |
| desktop (>1024px) | Igual ao celular |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `radiogroup` com legenda "Pago com" |
| Keyboard interaction | Setas mudam a opção |
| Label / aria-label | "VR, saldo R$ 320,00" |
| Contrast ratio | WCAG AA |
| Screen reader | Ao travar o "De quem é", a frase do VR/VA é anunciada (`aria-live="polite"`) |
| Focus management | O foco fica no próprio campo |

### Usage Example

```
<PaidWithField benefits={[{ id: "vr1", kind: "VR" }]} value="account" onChange={setPaidWith} />
```

---

## Componentes da primeira entrega que mudam pouco

| Componente | Mudança |
|---|---|
| `QuickAdd` | Perde a escolha entre entrada e saída; recebe `OwnershipChoice` e `PaidWithField`; lista cartões compartilhados (FR4.1, FR11.4) |
| `TransactionRow` | Mostra organizador e categoria no painel e em R6; marcas "aguardando sua confirmação", "aguardando confirmação de [nome]", "recusado por [nome]" e "pago com VR/VA" em texto |
| `SplitPanel` | Estado "esperando" com a lista do que falta; texto do consentimento falando da renda do perfil; mostra cotas congeladas |
| `PendingIncomeBanner` | Passa a apontar para os rendimentos do Perfil, não para a renda do organizador |
| `CardDialog` | Sai do Perfil e abre pela seção Cartões; ganha o menu com Compartilhar |
| `CategoryBars` | Reaproveitado em "Gastos por categoria" (minha parte) e em "Onde gastei" do VR/VA |
| `MonthNav` | Reaproveitado no painel, no organizador, na fatura e no VR/VA |
| `PolicyAcceptance`, `LegalDocumentDialog` | Reaproveitados para a versão nova dos textos legais, antes das boas-vindas |
| `DeleteAccountDialog` | Lista também os dados da pessoa desta frente |

## Fluxos de interação críticos

**Fatia fina: renda do perfil chegando à Divisão** (US1.1, US1.2)
1. Ana abre Perfil > Rendimentos e patrimônio e adiciona a fonte "Salário" de R$ 4.000,00.
2. Ana abre a Casa > Divisão; o `SplitPanel` pede o consentimento com o texto novo; ela aceita e escolhe "proporção".
3. Rafa abre a Casa > Divisão: vê 60% e 40% e as cotas; a resposta não traz o valor da renda de Ana.
Erro: sem a fonte de Ana, a Divisão mostra "espera: a renda de Ana em dezembro", e o registro rápido continua funcionando.

**Gasto para outra pessoa** (US2.1, US2.2)
1. Rafa lança R$ 210,00 em Casa com "Só da Ana"; a frase da confirmação aparece; ao salvar, a linha mostra "aguardando confirmação de Ana".
2. Ana vê a pendência no painel e abre R7: confirma, e o toast diz "Gasto confirmado."; ou recusa, confirma a recusa, e o item sai.
3. Na recusa, Rafa vê "1 gasto recusado espera sua decisão" no painel e, em R7, escolhe Fica só minha, Dividir ou Apagar.

**Ajuste do mês com Divisão calculada** (US1.3)
1. Ana abre "Entradas do mês" no painel e muda o Salário de dezembro para R$ 6.000,00.
2. O diálogo mostra "A Divisão de dezembro da Casa será recalculada." antes de salvar.
3. Ao salvar, a Divisão de dezembro passa a 50% e 50%; o painel de Rafa mostra o novo saldo na próxima abertura.

**Fatura e repasse** (US4.5, US4.6)
1. Rafa abre a fatura de dezembro e registra um pagamento de R$ 1.500,00: a situação passa a "paga em parte".
2. Ana registra um repasse de R$ 500,00: os dois veem "Já repassado R$ 500,00" e "Falta repassar R$ 200,00".
3. O saldo de nenhum dos dois muda por causa do pagamento ou do repasse.

**Gasto com VR num organizador compartilhado** (US6.2)
1. Ana abre o registro rápido na Casa e escolhe "Pago com: VR".
2. "De quem é" trava em Só minha e mostra a frase; o campo Cartão some.
3. Ao salvar, o gasto aparece em Casa com "pago com VR/VA", fora da Divisão; o VR de Ana diminui, e o saldo dela não muda.
