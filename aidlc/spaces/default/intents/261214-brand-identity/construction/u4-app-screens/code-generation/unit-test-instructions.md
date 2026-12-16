# Instruções de teste: U4, telas do app

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta unidade não acrescenta nenhuma dependência (ela retira uma, o `lucide-react`).

- **Vitest:** o projeto `unit` roda `src/**/*.test.{ts,tsx}`, com jsdom e Testing Library nos componentes (`vitest.config.ts`).
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, com axe, contra `next build` e `next start`.
- **Pré-requisito da ponta a ponta:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`). As contas vêm dos helpers de `e2e/support/`.
- **Integração com o banco:** esta unidade não tem, porque não muda banco nem acesso a dados. A suíte de integração existente roda no Build and Test.

## Comandos desta unidade

Rode da raiz do repositório.

Unidade e componentes:

```bash
npx vitest run --project unit src/ui-kit/Sheet src/ui-kit/QuickAdd src/ui-kit/CardDialog src/ui-kit/CardShareDialog src/ui-kit/IncomeSourceForm src/ui-kit/MonthIncomeDialog src/ui-kit/OneOffIncomeForm src/ui-kit/OrganizerSwitcher src/ui-kit/StartingWealthForm src/ui-kit/BalanceCard src/ui-kit/MonthlyBars src/ui-kit/SplitPanel src/ui-kit/InvoiceSummary src/ui-kit/InvoiceItems src/ui-kit/CardList src/ui-kit/PendingList src/ui-kit/IncomeSourceList src/ui-kit/PolicyAcceptance src/ui-kit/ThemeSelector src/ui-kit/States src/ui-kit/Icon "src/app/(auth)" "src/app/(app)/inicio" "src/app/(app)/resumo" "src/app/(app)/divisao" "src/app/(app)/painel/gastos" "src/app/(app)/pendencias" "src/app/(app)/membros" "src/app/(app)/lancamentos" "src/app/(app)/cartoes" "src/app/(app)/perfil" "src/app/(app)/investimentos" "src/app/(app)/vr-va" src/app/boas-vindas src/app/antes-de-comecar src/app/convite src/app/nova-senha src/app/auth src/app/termos-de-uso src/app/politica-de-privacidade
```

Ponta a ponta desta unidade:

```bash
npx playwright test e2e/u4-screens
```

Regressão de ponta a ponta (a suíte inteira, porque a unidade passa por todas as telas):

```bash
npx playwright test
```

Se algum caminho acima não tiver teste quando a unidade terminar, o comando é ajustado para os caminhos que existem, e a mudança fica registrada no resumo do código.

## Volume (estratégia Standard)

De 5 a 8 testes por componente mudado, mais os fluxos de ponta a ponta que os requisitos pedem.

| Requisito | Onde é testado |
| --- | --- |
| FR3.3 | testes de `BalanceCard` e `OrganizerSwitcher` (vazio sem a gatinha) |
| FR5.3 | as capturas refeitas, conferidas por você |
| FR6.1, FR6.2 | testes de componente das telas e dos componentes de cada grupo (variantes dos botões, um destaque por tela) |
| FR6.3, NFR7 | `e2e/u4-screens/account.spec.ts` e `transactions.spec.ts` (360 px, coluna de até 480 px) |
| FR6.4 | a suíte de ponta a ponta inteira, com os mesmos fluxos |
| FR6.5 | testes das 13 folhas; `e2e/u4-screens/sheets.spec.ts` |
| FR7.1, FR7.2, FR13.1 | testes de `States` e das listas vazias de cada tela |
| FR9.1, NFR4 | `sheets.spec.ts` (movimento normal e reduzido) |
| FR13.2 | os testes de validação e as páginas legais, sem mudança de texto |
| NFR1, NFR2 | o axe nos dois temas em `e2e/u4-screens/*.spec.ts` |
| NFR6 | a suíte inteira, no Build and Test e no CI; `no-lucide.test.ts` |

Regressões dirigidas desta mudança:

- os títulos das 13 folhas continuam sendo o nome acessível do diálogo;
- os `data-testid` das folhas, das listas e dos estados vazios continuam;
- as folhas empilhadas continuam acima das de baixo;
- as mensagens de validação não mudam;
- `/admin` e o Painel continuam passando nos seus testes sem mudança.

Casos de erro e de borda:

- folha com erro de envio (a mensagem fica acima da ação principal);
- folha aberta de dentro de outra (camada e foco);
- lista vazia dentro de uma folha ou de um card com valores (sem a gatinha);
- tela a 360 px com o teclado virtual aberto (testes de `e2e/quick-wins/keyboard.spec.ts`).

## Metas de cobertura

- **Piso do projeto:** 80% de linhas (`vitest.config.ts`). O Build and Test confere esse piso na suíte inteira, não nesta execução. Ele nunca é reduzido para uma etapa passar.
- Os comandos acima não usam `--coverage`.

## Dublês

- **Navegação do Next:** `next/navigation` falso, como nos testes atuais.
- **Ações do servidor:** os dublês que cada tela já usa nos testes de componente.
- **Tema e movimento:** `matchMedia` falso no jsdom; `page.emulateMedia` no Playwright, para `prefers-color-scheme` e `prefers-reduced-motion`.
- Antes de cada verificação do axe, `waitForAnimations` de `e2e/support/animations.ts`.
- Não se compara imagem por pixel. A aparência é conferida por você em homologação.

## Dados de teste

- **Ponta a ponta:** contas e organizadores novos criados pelos helpers de `e2e/support/`. Nada vem de homologação ou de produção.
