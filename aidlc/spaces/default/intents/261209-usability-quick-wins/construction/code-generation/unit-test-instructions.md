# Instruções de teste — Pacote de usabilidade (valor rápido)

Estratégia: **Minimal** (um teste verificável por requisito, no nível mais estreito que o verifica, e ao menos um teste de caminho feliz por componente novo). Metodologia da equipe: **test-after**, camada a camada (ver o Testing Contract no plano).

## Executor e configuração

- Vitest, já configurado em `vitest.config.ts`: projeto `unit` para unidade e componentes (Testing Library com jsdom). Nada a instalar.
- Playwright, já configurado em `playwright.config.ts` (`testDir: ./e2e`, Chromium emulando Pixel 7, `pt-BR`, axe pelas ajudas de `e2e/support/`). Os e2e rodam contra `next build` + `next start` com o Supabase local, como na suíte de hoje (pré-requisitos em `README.md`).

## Como rodar os testes deste trabalho

Todos os comandos rodam a partir da raiz do repositório.

Executor pronto antes do primeiro teste (Passo 1):

```bash
npx vitest run --project unit src/ui-kit/Toast
```

Unidade e componentes deste trabalho:

```bash
npx vitest run --project unit "src/app/(app)/recorded-toast.test.ts" src/ui-kit/QuickAdd/device-memory.test.ts src/ui-kit/BottomNav/destinations.test.ts src/ui-kit/BottomNav/BottomNav.test.tsx src/ui-kit/Toast/Toast.test.tsx src/ui-kit/QuickAdd/QuickAdd.test.tsx "src/app/(app)/ledger-handlers.test.ts" "src/app/(app)/painel/PanelQuickAdd.test.tsx" "src/app/(app)/painel/ExpenseLines.test.tsx" "src/app/(app)/inicio/HomeScreen.test.tsx" src/app/boas-vindas/WelcomeScreen.test.tsx
```

Ponta a ponta deste trabalho (novos e atualizados):

```bash
npx playwright test e2e/usability/quick-wins.spec.ts e2e/u4-balance/welcome.spec.ts e2e/u5-cards/purchase.spec.ts
```

A conferência de homologação (`e2e/homologacao/entrega.spec.ts`) roda contra o ambiente publicado, pela entrega `deliver.yml`, depois do merge em `develop`; aqui ela é só atualizada.

## Cobertura esperada

- O piso de 80% de cobertura de linhas é do projeto inteiro (`vitest.config.ts`) e é medido pela etapa de Build and Test na suíte completa (`npm run test:coverage`, dentro de `npm run verify`). Os comandos acima, com só os arquivos deste trabalho, não julgam esse piso; o piso nunca é reduzido.
- Cada módulo novo (`recorded-toast.ts`, `device-memory.ts`, `destinations.ts`, `BottomNav.tsx`, `PanelQuickAdd.tsx`) é coberto pelos seus próprios testes.

## Requisito → teste

| Requisito | Teste |
|---|---|
| FR1.1, FR1.3 | `recorded-toast.test.ts`: à vista "Compra lançada na fatura de jan/2027.", 3x "3 parcelas a partir da fatura de jan/2027." (Nubank, fecha dia 5, em 09/12/2026), sem cartão "Gasto registrado." sem link |
| FR1.2 | `HomeScreen.test.tsx` e `Toast.test.tsx`: "Ver fatura" para `/cartoes/<id>/fatura?mes=2027-01` ao lado de "Desfazer"; e2e `quick-wins.spec.ts` abre a fatura com a parcela de R$ 200,00 |
| FR2.1, FR2.2, FR2.3 | `destinations.test.ts` e `BottomNav.test.tsx`: destino marcado com `aria-current="page"` (Cartões na fatura, Lançamentos em Resumo, Perfil em subpágina), sem barra em `/lancamentos/<id>`; e2e: navegação de Cartões ao Painel, sem barra em `/entrar` |
| FR2.4 | e2e `quick-wins.spec.ts`: o formulário aberto cobre a barra e "Registrar" fica visível e tocável |
| FR3 | `PanelQuickAdd.test.tsx`: abre no organizador lembrado, sem lembrança no Pessoal, depois de registrar lê o painel de novo; `ledger-handlers.test.ts`: o handler do contexto do "+" devolve organizadores e cartões ativos, e a falha de sessão; e2e: o gasto aparece em "Gastos do mês" sem sair do painel |
| FR4 | `WelcomeScreen.test.tsx` e e2e `welcome.spec.ts`: título e texto novos |
| FR5 | `QuickAdd.test.tsx`: "Digite um valor", "Escolha uma categoria", a ajuda some ao escolher, `aria-describedby` no botão |
| FR6 | `QuickAdd.test.tsx`: chip com o cartão lembrado, "Sem cartão" quando o lembrado foi arquivado, sem chip sem cartões, parcelas usam o cartão do chip; `device-memory.test.ts`: lê e grava a lembrança e tolera conteúdo inválido |
| FR7 | `ExpenseLines.test.tsx`: aguardando e recusado mostram R$ 150,00 apagado com a situação; dividida continua com a parte dela |
| NFR1 | axe nas telas do e2e `quick-wins.spec.ts`; nome acessível "Navegação principal" em `BottomNav.test.tsx` |

## Dublês e dados de teste

- Unidade e componentes: os dublês em memória de `src/testing/` para os handlers. Para as ações das telas, funções simuladas com `vi.fn()`. Para `next/navigation` (`useRouter`, `usePathname`), o mesmo `vi.mock` dos testes de tela que já existem.
- `localStorage`: o do jsdom, limpo em `beforeEach`; um teste grava conteúdo inválido para conferir a tolerância.
- Datas: fixas em 09/12/2026 (`today`), como nos critérios de aceite, para o mês da fatura não depender do relógio.
- Ponta a ponta: as ajudas de `e2e/support/` (conta nova, organizador compartilhado, cartão) e uma conta criada por teste, como na suíte de hoje.
