# Mapeamento para o Design System Orçabeto

**Entradas:** `design-system/Orçabeto/` (README, `tokens.json` e os componentes QuickAdd, BalanceCard, TransactionRow e Button), `mockups.md`, `interaction-spec.md`, `ideation/rough-mockups/wireframes.md`, `inception/requirements-analysis/requirements.md` e `inception/practices-discovery/team-practices.md` (Code Style: nomes PascalCase e kebab-case, formato BRL com `Intl.NumberFormat`).

O Orçabeto é o ponto de partida ajustável (`ideation/rough-mockups/rough-mockups-questions.md` Q1). O nome é provisório.

## Telas e componentes

| Tela (`mockups.md`) | Componentes do Orçabeto | Componentes shadcn/ui | Novos (desta etapa) |
|---|---|---|---|
| T1 Entrar e criar conta | Button (primary, outline), Logos | Input, Label, Checkbox, Form | — |
| T2 Recuperar senha | Button | Input, Label | — |
| T3 Início | BalanceCard, TransactionRow | Skeleton | — |
| T4 Registro rápido | QuickAdd, Button | Drawer, Dialog, ToggleGroup, Tabs, Select, Sonner | Prévia de parcelamento |
| T5 Lançamentos | TransactionRow | Skeleton | Cabeçalho de dia |
| T6 Editar lançamento | Button (primary, destructive) | Input, Select, RadioGroup, AlertDialog | — |
| T7 Resumo | BalanceCard | Tabs, Table | MonthNav, CategoryBars, MonthlyBars |
| T8 Divisão | Button | Avatar, Dialog, RadioGroup, Alert | IncomeDialog, linha de cota |
| T9 Cartões | Button | Input, Label | — |
| T10 Categorias | Button | DropdownMenu, Collapsible, Input | — |
| T11 Recorrentes | — | — | Item de recorrente |
| T12 Membros | Button (destructive) | Avatar, Input, AlertDialog | Item de convite pendente |
| T13 Perfil | Button | Separator, RadioGroup (tema) | ConfirmDialog com texto digitado |
| Todas | — | DropdownMenu ou Drawer | OrganizerSwitcher |

## Tokens usados

| Uso | Token | Claro | Escuro |
|---|---|---|---|
| Fundo da página | `background` | #F8F5EE | #0A1512 |
| Cartões, linhas, diálogos | `card` | #FFFFFF | #10201B |
| Texto principal | `foreground` | #0E1F1A | #EFEBE2 |
| Texto de apoio (data, autor, marcas) | `muted-foreground` | #56615C | #9AA8A1 |
| Ação principal | `primary` / `primary-foreground` | #0F5A47 / #F8F5EE | #4CC29A / #06110E |
| Entrada (+) | `income` | #1A7048 | #5BD19A |
| Saída (−) | `expense` | #0E1F1A | #EFEBE2 |
| Erro e exclusão | `destructive` | #B3261E | #F2867D |
| Borda de campos | `input` | #8F887A | #5E7469 |
| Anel de foco | `ring` | = `primary` | = `primary` |
| Faixas de aviso (renda pendente, convite) | `accent` / `accent-foreground` | #E4EEE8 / #0B4535 | #173328 / #BFE8D6 |
| Barras do resumo | `chart-1` a `chart-5` | — | — |
| Saldo | `amount-xl` (44/48, 600, tabular) | — | — |
| Valor em linha | `amount` (16/22, 600, tabular) | — | — |
| Nome do organizador | `display-lg` (Fraunces 40) | — | — |
| Mês | `display-md` (Fraunces 28) | — | — |
| Espaçamento | `space-1` a `space-12` | — | — |
| Raio | `radius-md` (controles), `radius-lg` (cartões), `radius-full` (avatar, +) | — | — |

## Lacunas e ajustes no design system

O Orçabeto é ajustável (Q1). Antes da construção, estes ajustes precisam ser feitos (`codekb/money-circle/code-quality-assessment.md`):

| Ajuste | Por quê | Decisão proposta |
|---|---|---|
| Tema escuro declarado de dois jeitos (`[data-theme="dark"]` em `tokens.css` e `.dark` no README) | O tema claro e escuro entra no MVP (Q2); são precisos um seletor só | Usar a classe `.dark` (padrão do shadcn) e ajustar `tokens.css` |
| Token `--gold` só no README | Evitar valores duplicados | Mantê-lo em `tokens.json` como fonte única |
| Variante `gold` do Button em sintaxe do Tailwind v3 | O projeto usa Tailwind v4 | Reescrever com `var(--...)`. A variante não é usada no MVP, porque não há premium |
| Fontes pelo CDN do Google Fonts | Enviam o IP de quem acessa a terceiros (LGPD, `requirements.md` NFR7) | Hospedar as fontes junto com a aplicação |
| Componente Cover fora do manifest | Fica inconsistente | Fora do MVP (é só para landing) |
| Componentes novos | Não existem no Orçabeto | OrganizerSwitcher, IncomeDialog, MonthNav, CategoryBars, MonthlyBars e ConfirmDialog com texto digitado, conforme `interaction-spec.md` |

## Regras do Orçabeto respeitadas

- Uma ação `primary` por tela.
- Despesa nunca em vermelho; `destructive` só para erro e exclusão.
- Entradas e saídas sempre com sinal + ou −, nunca só pela cor.
- No máximo um elemento dourado por tela (no MVP, só o símbolo).
- Fraunces só a partir de 24 px.
- Ícones lucide de traço, sem emoji.
- Voz em português do Brasil, segunda pessoa, frases curtas: "Gasto registrado.", "Convidar alguém".
