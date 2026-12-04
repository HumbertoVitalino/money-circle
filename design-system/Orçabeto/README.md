# Orçabeto

**Seu dinheiro, em ordem. Sozinho ou junto.**

O Orçabeto é um organizador financeiro pessoal e compartilhado: registrar um gasto leva dois toques, e um organizador ("Casa", "Viagem", "Reforma") pode ser dividido com quem você convidar. Esta é a identidade visual do produto, pensada para ser usada com os componentes do **shadcn/ui** (Tailwind v4, variáveis CSS).

## A ideia

**Excelência sem ostentação.** A referência é a de um banco privado: esmeralda profunda, ouro usado com parcimônia, papel marfim e tipografia serifada nos títulos. A diferença é que tudo isso fica a serviço de uma tarefa cotidiana, que é anotar quanto custou o mercado. O resultado deve parecer caro e ser fácil.

Três princípios guiam as decisões:

1. **O número é o herói.** Valores aparecem grandes, em `amount-xl`, com algarismos tabulares e muito espaço ao redor. Todo o resto recua.
2. **Ouro é recompensa, não decoração.** `gold-500` aparece no aro do símbolo, em metas atingidas e no que for premium. Se tudo brilha, nada brilha. Na prática, no máximo um elemento dourado por tela.
3. **Despesa não é alarme.** Gastar faz parte da vida, então a saída usa a tinta normal (`expense`) com o sinal −. O vermelho (`destructive`) é só para erro e exclusão. Entradas usam `income`, sempre com o sinal +, nunca só a cor.

## Voz

Português do Brasil, segunda pessoa ("você"), frases curtas e calmas. Fale como um amigo organizado, não como um banco.

| Use | Evite |
|---|---|
| "Gasto registrado." | "Transação efetuada com sucesso!" |
| "Você e a Ana organizam este espaço." | "Membros com permissão de edição: 2" |
| "Faltam R$ 320 para a meta." | "Meta não atingida." |
| "Convidar alguém" | "Adicionar usuário" |

Valores em reais sempre como `R$ 1.234,56`: espaço depois do símbolo, ponto de milhar e vírgula decimal. Use `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.

## Cor

A paleta tem dois níveis:

- **Marca** (`emerald-900`, `emerald-700`, `emerald-400`, `emerald-100`, `gold-500`, `gold-300`, `ivory-100`, `ink-900`): valores fixos para o símbolo, ilustrações, landing e materiais.
- **Semântica shadcn** (`background`, `foreground`, `card`, `primary`, `muted`, `accent`, `border`, `input`, `ring`, `destructive`, `chart-1` a `chart-5`), com valores para o tema claro e o escuro. É isso que vai no `globals.css`.

Mais três tokens próprios do produto: `income` (entradas), `expense` (saídas) e `gold-ink` (ouro legível como texto).

Contrastes verificados nos dois temas: texto principal acima de 15:1, `muted-foreground` acima de 5,9:1, `primary-foreground` sobre `primary` acima de 7,5:1 e a borda de controles (`input`) acima de 3:1. `border` é só um filete decorativo: campos e controles usam `input`.

**Ouro como texto:** no tema claro, `gold-500` sobre marfim dá apenas 4:1. Para texto use sempre `gold-ink` (5,1:1). `gold-500` fica para formas, ícones grandes e o aro do símbolo.

## Tipografia

| Família | Fonte | Para quê |
|---|---|---|
| `display` | **Fraunces** (Google Fonts), 500–600 | Títulos, nomes de organizador, hero. Dá o tom "majestoso". |
| `sans` | **Inter** (Google Fonts), 400–600 | Toda a interface e **todos os valores**. |
| `mono` | JetBrains Mono | Só código e IDs técnicos; nunca valores em reais. |

Regras:
- Valores sempre com `font-variant-numeric: tabular-nums` (no Tailwind, `tabular-nums`), alinhados à direita em listas.
- Fraunces nunca abaixo de 24px nem em botões ou rótulos. Abaixo disso, use Inter.
- Títulos com tracking levemente negativo (`-0.015em` a `-0.02em`), como já está nos estilos.

## Espaço, raio e sombra

- Espaçamento em base 4: `space-1` (4) até `space-12` (48). Cartões usam `space-6` de padding, e as telas respiram com `space-8` entre seções.
- Raio: `radius-md` (10px) é o `--radius` do shadcn. Cartões usam `radius-lg` e avatares usam `radius-full`.
- Sombra: só `shadow-card`, e só em cartões que pedem toque (saldo, registro rápido). No tema escuro, a separação vem da superfície `card`, não da sombra.

## Logo

O símbolo é **uma moeda com um "ç"**: a cedilha dourada é a assinatura, a letra do meio de "orçamento" e de "Orçabeto". Há três versões em **Assets → Logos** (claro, escuro e uma cor), com regras de uso no README do grupo. O nome é composto em Fraunces 600 ao lado do símbolo, sem arquivo próprio.

## shadcn/ui: como aplicar

Ao iniciar o projeto, use `npx shadcn@latest init` com a base color **neutral** e depois substitua as variáveis do `globals.css` por estas:

```css
@import url("https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap");

:root {
  --radius: 0.625rem;
  --background: #F8F5EE;  --foreground: #0E1F1A;
  --card: #FFFFFF;        --card-foreground: #0E1F1A;
  --popover: #FFFFFF;     --popover-foreground: #0E1F1A;
  --primary: #0F5A47;     --primary-foreground: #F8F5EE;
  --secondary: #EFEBE2;   --secondary-foreground: #0E1F1A;
  --muted: #EFEBE2;       --muted-foreground: #56615C;
  --accent: #E4EEE8;      --accent-foreground: #0B4535;
  --destructive: #B3261E;
  --border: #DDD6C8;      --input: #8F887A;  --ring: #0F5A47;
  --chart-1: #0F5A47; --chart-2: #B08A35; --chart-3: #3E6F9E; --chart-4: #A85A3F; --chart-5: #7C8A84;
  --income: #1A7048; --expense: #0E1F1A; --gold: #C9A24B; --gold-ink: #85621F;
}

.dark {
  --background: #0A1512;  --foreground: #EFEBE2;
  --card: #10201B;        --card-foreground: #EFEBE2;
  --popover: #10201B;     --popover-foreground: #EFEBE2;
  --primary: #4CC29A;     --primary-foreground: #06110E;
  --secondary: #16271F;   --secondary-foreground: #EFEBE2;
  --muted: #16271F;       --muted-foreground: #9AA8A1;
  --accent: #173328;      --accent-foreground: #BFE8D6;
  --destructive: #F2867D;
  --border: #25392F;      --input: #5E7469;  --ring: #4CC29A;
  --chart-1: #4CC29A; --chart-2: #E2C98A; --chart-3: #8DB6DE; --chart-4: #E39A7D; --chart-5: #B5C2BC;
  --income: #5BD19A; --expense: #EFEBE2; --gold: #D4AF62; --gold-ink: #D4AF62;
}

@theme inline {
  --font-display: "Fraunces", Georgia, serif;
  --font-sans: "Inter", system-ui, sans-serif;
  --color-income: var(--income);
  --color-expense: var(--expense);
  --color-gold: var(--gold);
  --color-gold-ink: var(--gold-ink);
}
```

Em projetos Next.js, prefira carregar as fontes com `next/font/google` (Fraunces e Inter) em vez do `@import`. Depois disso, use `font-display`, `text-income`, `text-gold-ink` etc. nas classes do Tailwind.

## Componentes de produto

Além dos componentes do shadcn, o Orçabeto tem quatro padrões próprios, com prévias em **Components**:

- **Button**: as variantes do shadcn com a regra de uma ação primária por tela, mais a variante `gold`, reservada para o premium.
- **BalanceCard**: o saldo do organizador, com membros e o resumo do mês.
- **TransactionRow**: uma linha de lançamento, mostrando quem registrou.
- **QuickAdd**: o registro em dois toques (valor e categoria), que é o coração do produto.

## Não faça

- Gradientes, especialmente roxo e azul. A riqueza vem da cor chapada e do papel.
- Emojis como ícones de categoria. Use ícones de traço (lucide, que já vem com o shadcn) em `muted-foreground`.
- Vermelho para despesa.
- Ouro em mais de um elemento por tela.
- Fraunces em textos pequenos.
