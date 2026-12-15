# Resumo do código: U1, base da marca e botão de tema (fatia fina)

Fontes: `code-generation-plan.md` (passos 1 a 16, todos feitos), `unit-test-instructions.md`, `inception/units-generation/unit-of-work.md` (U1) e `inception/requirements-analysis/requirements.md`.

A unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna, variável de ambiente nova nem origem nova na política de segurança.

## O que foi construído

| Parte | Arquivos principais |
|---|---|
| Cores, escala e cores da marca (FR1.1 a FR1.5, NFR1) | `src/ui-kit/tokens.css`, `src/app/globals.css`, `src/ui-kit/brand/brand-colors.ts` |
| Troca dos usos antigos (FR1.3, FR1.4) | telas de `src/app/(app)/`, `src/app/(auth)/`, apresentação, `Button` (variante `accent`, sem `gold`, em pílula), 15 fundos `bg-overlay`, `invitation-mailer.ts` |
| Fontes (FR2.1 a FR2.3, NFR3, NFR5, NFR8) | `src/app/layout.tsx`, `globals.css`, `docs/marca/fontes/` (licenças OFL e o arquivo da Shantell Sans usado só no build), `scripts/check-font-budget.mjs` ligado ao `scripts/verify.mjs` |
| Gatinha, ícones e logotipo (FR3.1, FR3.3, FR3.4, FR11.1) | `src/ui-kit/brand/mascot-art.ts` (arquivo-fonte único), `mascot-svg.ts`, `BrandMascot/`, `Icon/` (28 ícones), `AppShell` (`BrandLockup`), `src/app/icon.svg` (gerado por `scripts/brand-icon.mjs`), `apple-icon.tsx`, `icon1.tsx`, `opengraph-image.tsx` |
| Botão de tema (FR4.1 a FR4.6, NFR9) | `src/ui-kit/Theme/ThemeProvider.tsx`, `src/ui-kit/ThemeToggle/ThemeToggle.tsx`, `ThemeSelector`, `perfil/account-actions.ts` (entrada em formulário sem JavaScript), `generateViewport` em `layout.tsx` |
| Painel redesenhado (FR6.1 a FR6.3, G4) | `src/app/(app)/painel/` (página, blocos, `person-initial.ts`, `PanelQuickAdd`), `PersonBalanceCard`, `CategoryBars`, `MyShareList`, `MonthNav`, `BottomNav`, `BlockErrorBoundary`, `TransactionRow` |
| Testes de ponta a ponta | `e2e/u1-brand/theme.spec.ts`, `e2e/u1-brand/panel.spec.ts`, `e2e/homologacao/entrega.spec.ts` (botão de tema no Painel publicado) |

A lista completa dos arquivos criados e alterados está em `source-manifest.json`: 29 criados, 117 alterados, nenhum apagado.

## Decisões de implementação

As seis decisões do plano ("Decisões para você conferir") foram seguidas como escritas:
- O número grande do Painel é o Saldo final de hoje, com o título "Saldo do mês".
- A borda dos campos (`--input`) usa cor sólida: `#8C7A6C` no claro e `#7A746E` no escuro.
- Texto em `--accent-ink` nunca fica sobre areia. O teste de contraste registra essa regra.
- Se gravar o tema falhar, o tema volta ao anterior, com o aviso de hoje.
- Abaixo de 640 px, o cabeçalho da apresentação mostra só a assinatura e o botão de tema.
- Os usos antigos de `bg-accent` passaram para `--muted` ou `--secondary`.

Mais duas decisões:
- No passo 16 não sobrou comentário citando a identidade antiga. As únicas menções que restam são os textos de exemplo dos testes de varredura, que provam que ela falha.
- `src/app/layout.tsx` só foi formatado pelo Prettier no passo 15. Uma tentativa de calar o aviso de fonte do build (`adjustFontFallback: false`) foi desfeita, porque não teve efeito.

## Testes

| Comando (de `unit-test-instructions.md`) | Resultado |
|---|---|
| `npx vitest run --project unit ...` (lista da unidade) | 31 arquivos, 397 testes, todos passaram |
| `node --test scripts/check-font-budget.test.mjs` | 5 testes, todos passaram |
| `npx playwright test e2e/u1-brand e2e/u1/a11y.spec.ts e2e/u7/a11y-keyboard.spec.ts e2e/u4-balance/dashboard.spec.ts e2e/landing/landing.spec.ts` | 26 testes, todos passaram, com o Supabase local de pé |

| Verificação (passo 15) | Resultado |
|---|---|
| `npx tsc --noEmit` | passou |
| `npx eslint . --max-warnings=0` | passou |
| `npx prettier --check` nas pastas do projeto | passou |
| `npx next build` | passou, com 1 aviso de fonte (abaixo) |
| `node scripts/check-font-budget.mjs` | passou: 110,7 KB de 120 KB |

O piso de 80% de cobertura e o orçamento de fontes não foram alterados.

## Testes escritos e não executados nesta etapa

- `e2e/homologacao/entrega.spec.ts` (conferência do botão de tema no Painel publicado): ele só roda contra a homologação publicada, com a conta de teste fixa, no fluxo `deliver.yml` depois do merge em `develop`.
- A suíte inteira com cobertura, a integração e o Lighthouse do `npm run verify` ficam para o Build and Test, que mede o piso de cobertura na suíte completa.

## Pontos de atenção

- **Aviso de fonte no build.** O `next build` avisa que não encontrou as medidas da Atkinson Hyperlegible Next e por isso não gera uma fonte reserva ajustada. O texto aparece normalmente, pela pilha `system-ui` de `--font-sans`. O risco é uma pequena mudança de layout quando a fonte chega. Se houver efeito, o Lighthouse do Build and Test mostra.
- **`prettier --check .` falha nesta máquina por causa de `.ux-review/`.** A pasta é sua, não está no Git e é anterior a este trabalho. Os arquivos acusados são `b-first-use.spec.ts` e `d-shared.spec.ts`, e ninguém mexeu neles. No CI isso não aparece, mas o `npm run verify` local para na formatação até a pasta ser formatada, ignorada ou apagada.

## Desvios do plano

Nenhum.
