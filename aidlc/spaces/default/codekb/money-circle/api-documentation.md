# Documentação de APIs — money-circle

## APIs externas (HTTP, GraphQL, gRPC)

**Nenhuma.** O repositório não tem servidor, rotas, handlers, funções serverless, schemas OpenAPI/GraphQL nem definições de banco. Não há endpoints a documentar.

## APIs internas (bibliotecas, módulos)

**Nenhuma.** Não há código TypeScript ou JavaScript escrito pela pessoa, portanto não há funções, classes ou módulos exportados. Os stubs gerados em `design-system/Orçabeto/api/components/*.md` confirmam que o design system "ships no `components/bundle.js`" e "no `components/index.d.ts`": os componentes não têm props tipadas, só documentação.

## Integrações externas

| Integração | Onde | Tipo | Observação |
|---|---|---|---|
| Registro do shadcn | `.mcp.json` (`npx shadcn@latest mcp`) e CLI `shadcn` 4.23.1 | Ferramenta de desenvolvimento | Usada por assistentes de IA e pela pessoa para adicionar componentes; não faz parte do produto |
| Google Fonts | `<link>` em cada `components/*/preview.html` e `@import` no trecho de `design-system/Orçabeto/README.md:71` | CDN de fontes | Só nas prévias e no trecho sugerido; o README recomenda `next/font/google` em projetos Next.js |

Nenhuma integração com Supabase, Vercel, provedores de autenticação (Google), email ou bancos existe no código.

## Contratos de design (não executáveis)

Os únicos contratos que a aplicação futura terá de respeitar estão no design system.

### Variáveis CSS (`design-system/Orçabeto/tokens.css`)

| Grupo | Variáveis |
|---|---|
| Semântica shadcn | `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1` a `--chart-5` |
| Próprias do produto | `--income`, `--expense`, `--gold-ink` |
| Marca (fixas) | `--emerald-900`, `--emerald-700`, `--emerald-400`, `--emerald-100`, `--gold-500`, `--gold-300`, `--ivory-100`, `--ink-900` |
| Espaço | `--space-1`, `--space-2`, `--space-3`, `--space-4`, `--space-6`, `--space-8`, `--space-12` |
| Raio | `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-full` |
| Sombra | `--shadow-card` |
| Tipografia | `--font-display`, `--font-sans`, `--font-mono`, `--text-display-xl`, `--text-display-lg`, `--text-display-md`, `--text-title`, `--text-body`, `--text-label`, `--text-caption`, `--text-amount-xl`, `--text-amount` e as classes `.display-xl`, `.display-lg`, `.display-md`, `.title`, `.body`, `.label`, `.caption`, `.amount-xl`, `.amount` |
| Tema | claro em `:root, [data-theme="light"]`; escuro em `[data-theme="dark"]` |

O trecho para `globals.css` no README do design system usa `.dark` em vez de `[data-theme="dark"]` e define `--gold`, que não existe em `tokens.css` (ver `code-quality-assessment.md`).

### Entradas documentadas dos componentes

| Componente | Entradas que o consumidor fornece | Fonte |
|---|---|---|
| `BalanceCard` | nome do organizador, membros, totais do mês já calculados, meta opcional | `components/BalanceCard/README.md:9` |
| `TransactionRow` | categoria (ícone + nome), descrição, data, autor, valor com sinal | `components/TransactionRow/README.md:9` |
| `QuickAdd` | sem lista formal; campos: valor, tipo (Saída/Entrada), categoria, data (padrão hoje), organizador (padrão o último usado), descrição opcional | `components/QuickAdd/README.md` |
| `Button` | variantes `primary`, `secondary`, `outline`, `ghost`, `gold`, `destructive` | `components/Button/README.md` |

### Formatação de valores

`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`, com sinal explícito: `+ R$` para entradas e `− R$` (U+2212) para saídas (`design-system/Orçabeto/README.md:28`, `components/TransactionRow/README.md:7`).
