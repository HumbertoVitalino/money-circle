# Mapeamento para o Design System Orçabeto

**Entradas:** `mockups.md`, `interaction-spec.md`, o design system em `src/ui-kit/` (componentes e `tokens.css`), o mapeamento da primeira entrega (intenção 261127-finance-organizer, que fixou os tokens) e `inception/practices-discovery/team-practices.md` (team-practices, Code Style: pastas de componentes em PascalCase, assets e tokens em kebab-case, BRL com `Intl.NumberFormat`).

Esta frente não cria tokens novos. Ela reaproveita os componentes que existem e acrescenta só os que o design system não cobre.

## Telas e componentes

| Tela (`mockups.md`) | Reaproveitados de `src/ui-kit/` | Novos ou evoluídos | Fatia |
|---|---|---|---|
| R1 Painel geral | `AppShell`, `MonthNav`, `CategoryBars`, `TransactionRow`, `States` | `PersonBalanceCard` (do `BalanceCard`), bloco "Gastos por organizador" | 1 (blocos de 2 a 4 depois) |
| R2 Aceite e boas-vindas | `PolicyAcceptance`, `LegalDocumentDialog`, `Button` | — | 1 e 4 |
| R3 Rendimentos e patrimônio | `AmountField`, `TextField`, `Button`, `ConfirmDialog` | Lista de fontes com menu, editor de patrimônio | 1 |
| R4 Entradas do mês | `AmountField`, `Button` | `MonthIncomeDialog` (substitui `IncomeDialog`) | 1 |
| R5 Entrada avulsa | `AmountField`, `TextField` | — | 1 |
| R6 Gastos do mês | `TransactionRow`, `States` | Filtros por organizador e categoria | 1 |
| R7 Pendências | `Button`, `ConfirmDialog`, `Toast`, `States` | `PendingList` | 1 (convites na 2) |
| R8 Organizador | `OrganizerSwitcher`, `OrganizerTabs`, `MonthNav`, `TransactionRow`, `SplitPanel` | Topo novo (saídas e minha parte), estado "esperando" do `SplitPanel` | 1 |
| R9 Registro rápido | `QuickAdd`, `AmountField` | `OwnershipChoice` (substitui `SplitMode`), `PaidWithField` | 1 (Pago com na 4) |
| R10 Cartões | `CardDialog`, `Button` | Linha de cartão com situação da fatura | 2 |
| R11 Compartilhar | `ConfirmDialog` | `CardShareDialog` | 2 |
| R12 Fatura | `MonthNav`, `AmountField`, `Button` | `InvoiceView` | 2 |
| R13 Investimentos | `AmountField`, `Button`, `ConfirmDialog` | Linha de caixinha com ações | 3 |
| R14 VR/VA | `CategoryBars`, `MonthNav`, `AmountField` | Linha de benefício com saldo | 4 |
| Perfil > Privacidade e Conta | `DeleteAccountDialog` | — (só textos) | 1 a 4 |

## Tokens usados

Os mesmos da primeira entrega, em `src/ui-kit/tokens.css`:

| Uso | Token |
|---|---|
| Fundo, cartões e texto | `background`, `card`, `foreground`, `muted-foreground` |
| Ação principal (uma por tela) | `primary` / `primary-foreground` |
| Entrada (+) | `income` |
| Saída (−) | `expense` (nunca vermelho) |
| Erro e exclusão | `destructive` |
| Saldo negativo e benefício negativo | `destructive` no valor, sempre com "−" e a palavra "negativo" |
| Pendências, Divisão esperando, saldo parcial, convites | `accent` / `accent-foreground` (faixas de aviso) |
| Marcas "aguardando", "recusado", "pago com VR/VA" | `muted-foreground`, em texto |
| Barras por categoria e "Onde gastei" | `chart-1` a `chart-5` |
| Saldo final | `amount-xl` (tabular) |
| Valores em linha | `amount` (tabular) |
| Mês | `display-md` |
| Espaçamento e raio | `space-1` a `space-12`; `radius-md`, `radius-lg`, `radius-full` |

## Lacunas e ajustes no design system

| Ajuste | Por quê | Decisão proposta |
|---|---|---|
| `SplitMode` só tem dividida e individual | "De quem é" passa a ter três opções e a escolha de membro (FR6.1) | Substituir por `OwnershipChoice`, mantendo a mesma pasta de testes e o mesmo uso de `radiogroup` |
| `IncomeDialog` grava renda por organizador | A renda passa a ser da pessoa (FR1, FR4.2) | Substituir por `MonthIncomeDialog`; o `IncomeDialog` sai junto com a migração |
| `BalanceCard` mostra "entradas menos gastos" de um organizador | O saldo passa a ser da pessoa, com saldo anterior e aplicações (FR7, FR8.2) | Evoluir para `PersonBalanceCard`; o topo do organizador vira duas linhas simples (FR9) |
| `QuickAdd` tem a escolha entre entrada e saída | Organizadores só recebem gastos (FR4.1) | Tirar a escolha; acrescentar `OwnershipChoice` e, na fatia 4, `PaidWithField` |
| Não há componente de pendências nem de fatura | Novos fluxos (FR6.6, FR8.6, FR13) | Criar `PendingList`, `CardShareDialog` e `InvoiceView` em pastas PascalCase em `src/ui-kit/` |
| Faixa de aviso usada para estados diferentes | Pendência, espera e parcial precisam ser lidas como texto | Sempre com ícone lucide e frase; nunca só a cor de `accent` |

## Regras do Orçabeto respeitadas

- Uma ação `primary` por tela: "Lançar", "Salvar", "Enviar convite", "Continuar".
- Despesa nunca em vermelho; `destructive` só para erro, exclusão e saldo negativo, que também leva sinal e texto.
- Entradas e saídas com sinal + ou −; um gasto pago com VR/VA leva a marca do benefício, sem sinal de menos no saldo.
- Fraunces só a partir de 24 px (mês e nome do organizador).
- Ícones lucide de traço, sem emoji.
- Voz em português do Brasil, segunda pessoa, frases curtas: "Gasto confirmado.", "Convite enviado para Ana.", "Seu saldo começa em dezembro de 2026."
