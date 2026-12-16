# Instruções dos testes: teclado, data do gasto e vírgula automática

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com jsdom e Testing Library. O projeto de unidade é `unit`.
- **Playwright**, já configurado em `playwright.config.ts` (Chromium emulando Pixel 7, `pt-BR`, axe). O próprio `webServer` sobe `next build` e `next start`.
- Nada novo para instalar.

## Comandos (rodar da raiz do repositório)

Testes de unidade e de componentes desta mudança:

```bash
npx vitest run --project unit src/shared-kernel/amount-input.test.ts src/ui-kit/AmountField src/ui-kit/DateField src/ui-kit/Sheet src/ui-kit/ViewportFit src/ui-kit/QuickAdd src/ui-kit/InvoiceRecordForm src/ui-kit/OneOffIncomeForm "src/app/(app)/inicio" "src/app/(app)/painel" "src/app/(app)/lancamentos" "src/app/(app)/investimentos" "src/app/(app)/vr-va"
```

Testes de ponta a ponta novos desta mudança:

```bash
npx playwright test e2e/keyboard-date
```

## Volume esperado

Estratégia Minimal, com um teste por requisito no nível mais estreito:
- cerca de 6 testes da regra dos centavos;
- 4 dos atalhos de data;
- 4 do ajuste ao teclado;
- 2 do foco da folha;
- 5 do campo de valor;
- 6 do campo de data;
- 4 da "Novo gasto";
- 4 testes novos de ponta a ponta.

Também são atualizados os testes existentes que digitam valores ou abrem a data por "Hoje · Casa", sem tirar nada do que eles conferem.

## Cobertura

O piso do projeto é de 80% de cobertura de linhas (`vitest.config.ts`). Ele é medido pelo Build and Test na suíte inteira, com `npm run verify` no CI, e não por estes comandos. O piso não é alterado.

## Dublês e dados

- **Ajuste ao teclado:**
  - nos testes de componentes, uma `visualViewport` falsa (um `EventTarget` com `height`, `offsetTop` e `width`) posta em `window` e removida ao fim de cada teste;
  - nos testes de ponta a ponta, a mesma troca num `page.addInitScript`, para imitar o teclado do iPhone, que cobre a página sem encolhê-la.
- **Datas:** os testes passam `today` fixo (por exemplo `2026-12-16`), para não dependerem do dia em que rodam.
- **Ponta a ponta:** os testes usam as contas e os organizadores que cada teste cria pelos ajudantes de `e2e/`, como os testes atuais.
