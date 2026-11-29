# Especificação de Interação — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `mockups.md` (T1–T13), `ideation/rough-mockups/wireframes.md`, `ideation/rough-mockups/user-flow.md`, `inception/user-stories/stories.md`, `inception/requirements-analysis/requirements.md`, `inception/practices-discovery/team-practices.md` e os componentes do design system Orçabeto. Formato baseado no modelo de especificação de componente.

## Padrões gerais de interação

- **Validação:** ao sair do campo, nunca a cada tecla. A mensagem fica abaixo do campo, diz o que corrigir e mantém o que foi digitado.
- **Confirmação:** obrigatória para excluir e para ações destrutivas, sempre num diálogo que diz o que será afetado. Para registrar, prefira "Desfazer" no toast.
- **Feedback:** toast (`Sonner`) para sucesso, anunciado em `aria-live="polite"`. Erros de envio aparecem dentro do formulário, que não fecha.
- **Estados:** carregando usa blocos `muted` no formato do conteúdo. Vazio traz uma frase e uma ação. Erro traz "Não foi possível carregar. Tentar de novo."
- **Movimento:** transições de até 300 ms. Com `prefers-reduced-motion`, nada se anima.
- **Envio:** o botão de envio fica desabilitado e mostra "Salvando…" durante o envio. Cada envio leva um identificador único para não duplicar (AC2.6.2, AC2.6.3).

---

## QuickAdd (registro rápido)

| Field | Value |
|---|---|
| Component | QuickAdd |
| Description | Registrar despesa ou receita com valor e categoria em poucos toques |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | Valor R$ 0,00 em foco; Saída marcada; 5 categorias mais usadas | toque no botão (+) |
| focus | Campo de valor com teclado numérico | ao abrir |
| disabled | "Registrar" desabilitado com a dica "Digite um valor" | valor zero ou sem categoria |
| loading | "Registrar" mostra "Salvando…" | envio em andamento |
| error | "Não foi possível salvar. Seu lançamento continua aqui." com "Tentar de novo" | falha de rede ou servidor |
| empty | Sem histórico: as 5 primeiras categorias padrão | pessoa nova no organizador |
| success | Fecha e mostra o toast "Gasto registrado." ou "Receita registrada." com "Desfazer" (5 s) | gravação confirmada |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| organizerId | string | yes | último usado | Organizador onde o lançamento entra |
| kind | 'expense' \| 'income' | no | 'expense' | Saída ou Entrada |
| topCategories | object[] | yes | — | As 5 mais usadas pela pessoa naquele organizador |
| cards | object[] | no | [] | Cartões da pessoa, para parcelar |
| isShared | boolean | yes | — | Mostra a opção "Dividida / Individual" |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Abre de baixo (`Drawer`), com "Registrar" na largura toda |
| tablet (768–1024px) | Janela centrada (`Dialog`) de até 480 px |
| desktop (>1024px) | Igual ao tablet |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | dialog, com título "Novo lançamento" |
| Keyboard interaction | O foco fica dentro da janela; Esc fecha; Enter no valor vai para as categorias; setas movem entre os chips |
| Label / aria-label | Campo "Valor em reais"; os chips são botões alternáveis com o nome da categoria |
| Contrast ratio | WCAG AA: `primary-foreground` sobre `primary` 7,5:1 |
| Screen reader | Anuncia "Gasto registrado" e a ação "Desfazer" |
| Focus management | Ao abrir, o foco vai para o valor; ao fechar, volta para o botão (+) |

---

## TransactionRow (linha de lançamento)

| Field | Value |
|---|---|
| Component | TransactionRow |
| Description | Mostrar um lançamento com categoria, metadados e valor com sinal |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | Ícone, descrição, metadados e valor | lista carregada |
| hover | Fundo `accent` | mouse sobre a linha |
| focus | Anel `ring` de 2 px | Tab |
| disabled | — (não se aplica) | — |
| loading | Bloco `muted` no formato da linha | lista carregando |
| error | — (o erro fica na lista) | — |
| empty | — (o vazio fica na lista) | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| category | object | yes | — | Ícone e nome |
| description | string | no | nome da categoria | Texto principal |
| amountCents | number | yes | — | Valor em centavos inteiros |
| kind | 'expense' \| 'income' | yes | — | Define o sinal e a cor |
| author | string | no | — | Mostrado só em organizadores compartilhados; "ex-membro" quando aplicável |
| marks | string[] | no | [] | "recorrente", "3/10", "dividida", "individual" |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Descrição em uma linha, cortada com reticências; o valor nunca é cortado |
| tablet (768–1024px) | Igual, dentro da coluna de 480 px |
| desktop (>1024px) | Igual |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | link (abre a Tela de edição) dentro de uma lista |
| Keyboard interaction | Tab chega à linha; Enter abre a edição |
| Label / aria-label | "Mercado, menos 312 reais e 40 centavos, Alimentação, Ana, dividida" |
| Contrast ratio | Texto 15,7:1; metadados `muted-foreground` 5,9:1 |
| Screen reader | Lê "menos" ou "mais", nunca depende da cor |
| Focus management | Ao voltar da edição, o foco retorna à mesma linha |

---

## BalanceCard (saldo do mês)

| Field | Value |
|---|---|
| Component | BalanceCard |
| Description | Mostrar o nome do organizador, os membros, o saldo, as entradas e as saídas do mês |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | Saldo, entradas e saídas | dados do mês |
| loading | Blocos `muted` | carregando |
| empty | Saldo R$ 0,00 com "Nenhum lançamento neste mês" | mês sem lançamentos |
| error | "Não foi possível carregar o saldo. Tentar de novo." | falha |
| hover / focus / disabled | — (não interativo) | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| organizerName | string | yes | — | Em Fraunces `display-lg` |
| members | object[] | no | [] | Até 3 avatares e "+N" |
| balanceCents / incomeCents / expenseCents | number | yes | — | Totais do mês em centavos |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Saldo em `amount-xl`; entradas e saídas lado a lado |
| tablet / desktop | Igual, dentro da coluna de 480 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | region, com o rótulo "Resumo de novembro" |
| Keyboard interaction | Não interativo |
| Label / aria-label | Saldo negativo é lido como "saldo negativo de…" |
| Contrast ratio | `income` 5,9:1 no claro |
| Screen reader | Lê saldo, entradas e saídas nessa ordem |
| Focus management | — |

---

## OrganizerSwitcher (seletor de organizador)

| Field | Value |
|---|---|
| Component | OrganizerSwitcher |
| Description | Trocar de organizador e criar um novo |
| Category | navigation |

### States

| State | Description | Trigger |
|---|---|---|
| default | Nome do organizador atual com seta | sempre |
| focus | Anel `ring` | Tab |
| loading | Lista com blocos `muted` | ao abrir |
| empty | Só o "Pessoal", com o convite "Crie um organizador para organizar o dinheiro com outras pessoas." | sem organizadores compartilhados |
| error | "Não foi possível carregar seus organizadores." | falha |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| organizers | object[] | yes | — | Nome, membros e saldo do mês |
| currentId | string | yes | — | Organizador marcado |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Abre de baixo, como lista de opções |
| tablet / desktop | Menu suspenso ancorado no topo |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | listbox |
| Keyboard interaction | Setas movem; Enter escolhe; Esc fecha |
| Label / aria-label | "Organizador atual: Casa" |
| Contrast ratio | WCAG AA |
| Screen reader | Anuncia o nome e o saldo de cada opção |
| Focus management | Ao fechar, o foco volta ao seletor |

---

## IncomeDialog (informar renda do mês)

| Field | Value |
|---|---|
| Component | IncomeDialog |
| Description | Informar a renda do mês e escolher quem vê o valor |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | Valor sugerido do mês anterior; "Só a proporção" marcado | abrir em mês novo |
| disabled | "Salvar" desabilitado | valor zero ou vazio |
| loading | "Salvando…" | envio |
| error | "Não foi possível salvar sua renda. Tentar de novo." | falha |
| empty | Campo vazio | primeiro mês, sem sugestão |
| warning | "As cotas de outubro vão mudar" | edição de mês já calculado |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| month | string | yes | — | Mês da renda |
| suggestedCents | number | no | — | Renda do mês anterior |
| visibility | 'ratio' \| 'amount' | no | 'ratio' | O que os outros veem |
| memberCount | number | yes | — | Com 2, mostra o aviso de dedução |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Abre de baixo |
| tablet / desktop | Janela centrada |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | dialog |
| Keyboard interaction | Rádios mudam com as setas; Esc fecha |
| Label / aria-label | Grupo "O que os outros membros veem?" com legenda |
| Contrast ratio | WCAG AA |
| Screen reader | O aviso de dedução fica ligado ao grupo por `aria-describedby` |
| Focus management | Ao abrir, o foco vai para o valor; ao fechar, volta ao botão "Informar" |

---

## ConfirmDialog (confirmação destrutiva)

| Field | Value |
|---|---|
| Component | ConfirmDialog |
| Description | Confirmar exclusão, saída, remoção de membro, apagar organizador e excluir conta |
| Category | feedback |

### States

| State | Description | Trigger |
|---|---|---|
| default | Título, o que é afetado, "Cancelar" e a ação destrutiva | ação destrutiva |
| disabled | A ação destrutiva fica desabilitada até digitar "EXCLUIR" (só na exclusão de conta) | exclusão de conta |
| loading | "Excluindo…" | envio |
| error | Mensagem de falha dentro do diálogo | falha |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| title | string | yes | — | Ex.: "Excluir este lançamento?" |
| impact | string | yes | — | O que será afetado (quantidades, quem deixa de ver) |
| typedConfirmation | string | no | — | Texto a digitar ("EXCLUIR") |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Janela centrada; botões empilhados com "Cancelar" por cima |
| tablet / desktop | Botões lado a lado |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | alertdialog |
| Keyboard interaction | O foco começa em "Cancelar"; Esc cancela |
| Label / aria-label | O título é o nome acessível |
| Contrast ratio | `destructive` 6,1:1 no claro |
| Screen reader | Lê o título e o impacto ao abrir |
| Focus management | Ao fechar, o foco volta a quem abriu |

---

## MonthNav e CategoryBars (resumo)

- **MonthNav:** botões "Mês anterior" e "Próximo mês", cada um com rótulo acessível. O nome do mês fica numa região `aria-live` que anuncia a troca. "Próximo mês" fica desabilitado no mês atual.
- **CategoryBars:** uma lista em que cada item tem nome, barra, valor e percentual escritos. A barra é decorativa (`aria-hidden`), porque o texto já diz tudo. Os percentuais somam 100%, e a diferença vai para "Outras" (FR7.2).
- **MonthlyBars:** gráfico de entradas e saídas dos 6 meses com uma tabela equivalente ("Ver tabela"). Entradas e saídas se distinguem pela cor e também pelo padrão, liso ou listrado.

## Fluxos de interação críticos

| Fluxo | Passos | Origem |
|---|---|---|
| Registrar | (+) → valor → categoria → Registrar → toast com Desfazer | F1, US2.1 |
| Parcelar sem cartão | Mais opções → Parcelar → "Cadastrar cartão" (T9 por cima) → volta com o cartão escolhido | US2.12 |
| Editar recorrente | Linha → T6 → Salvar → "Só este mês / Este e os próximos" → confirma | US2.10 |
| Convite | Membros → Convidar → email → toast "Convite enviado" | F3, US4.2 |
| Divisão | Divisão → Informar → valor sugerido → visibilidade → Salvar → cotas | F4, US5.1–US5.4 |
| Excluir conta | Perfil → Excluir minha conta → lista do que será apagado → digitar EXCLUIR → confirmar | F5, US6.2 |
