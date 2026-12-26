# Instruções dos testes: onboarding guiado

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com os projetos `unit` (jsdom e Testing Library) e `integration`.
- **Playwright**, já configurado em `playwright.config.ts` (Chromium emulando Pixel 7, `pt-BR`, axe). O próprio `webServer` sobe `next build` e `next start`.
- Os testes de integração e de ponta a ponta precisam do Supabase local de pé (`npm run db:start`).
- Nada novo para instalar.

## Comandos (rodar da raiz do repositório)

Testes de unidade e de componentes desta mudança:

```bash
npx vitest run --project unit src/onboarding src/account src/organizers src/personal-balance/domain/welcome.test.ts src/proxy.test.ts src/app/_server src/app/auth src/app/convite src/app/boas-vindas src/app/antes-de-comecar "src/app/(auth)" "src/app/(app)/painel" "src/app/(app)/inicio" "src/app/(app)/membros" "src/app/(app)/divisao" src/ui-kit/SplitExplanation src/ui-kit/FirstStepsCard src/ui-kit/OrganizerSwitcher src/ui-kit/SplitPanel
```

Testes de integração desta mudança:

```bash
npx vitest run --project integration tests/integration/onboarding tests/integration/u3 tests/integration/u4-balance
```

Testes de ponta a ponta desta mudança:

```bash
npx playwright test e2e/onboarding e2e/u3/invite.spec.ts e2e/u4-balance/welcome.spec.ts
```

## Volume esperado

Estratégia Minimal, com um teste por requisito no nível mais estreito e um caminho feliz por componente:

- cerca de 45 testes novos de unidade e componentes: regras dos passos, portas, link e texto do convite, para onde ir depois de entrar, folha de convite, passos guiados, telas do convidado, cartão, Lançamentos e Divisão;
- 8 de integração: as duas funções novas, os privilégios, o convite pendente e o aceite com outro email;
- 6 de ponta a ponta: quem convida, quem é convidado, "Só para mim", outro email, textos por aceitar com convite aberto e cartão dispensado.

Os testes que fixam o fluxo de hoje são atualizados, sem tirar nada do que eles conferem.

O convite perdido ao entrar com o Google tem um teste de regressão, escrito antes da correção e visto falhar.

## Cobertura

O piso do projeto é de 80% de cobertura de linhas (`vitest.config.ts`). Ele é medido pelo Build and Test na suíte inteira, com `npm run verify`, e não por estes comandos. O piso não é alterado.

## Dublês e dados

- **Portas e repositórios:** `src/testing/in-memory.ts`, que acompanha as duas colunas e as duas funções novas.
- **Compartilhar e copiar:** `navigator.share` e `navigator.clipboard` falsos, postos e removidos em cada teste. Nos de ponta a ponta, por `page.addInitScript`.
- **Google:** o retorno é testado com um cliente de autenticação falso, como em `src/app/auth/google/google.test.ts`. O login real do Google é conferido em homologação.
- **Emails:** os testes de ponta a ponta leem o convite e a confirmação na caixa de testes local, por `tests/support/mail.ts`.
- **Datas:** um "agora" fixo nas regras que dependem da validade do convite.
- **Contas:** cada teste cria as suas, pelos ajudantes de `e2e/support/`.
