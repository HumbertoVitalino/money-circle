# Plano de código: U5, emails, kit e guia da marca

## Summary

- Builds: o email de convite e os dois modelos do Auth no desenho novo, com o logotipo em PNG servido pelo próprio site; o avatar e a capa para redes; o guia da marca em `docs/marca/`; a pasta `design-system/` antiga substituída por um aviso
- Touches: `src/organizers/infrastructure/invitation-mailer.ts`, `supabase/templates/` (`confirmation.html`, `recovery.html`), `src/app/email/logo.png/route.tsx` (novo), `scripts/brand-kit.mjs` (novo), `docs/marca/` (guia e `kit/`), `design-system/`
- Tests: cerca de 20 testes de unidade novos ou atualizados (convite, modelos do Auth, kit, guia) e 1 de ponta a ponta novo (o logotipo do email), mais as suítes existentes verdes

Fontes: `inception/units-generation/unit-of-work.md` (U5), `inception/requirements-analysis/requirements.md` (FR10.1, FR10.2, FR11.1, FR12.1, FR12.2, FR13.1, FR13.2, NFR1, NFR5, NFR6), `inception/refined-mockups/` (`design-system-mapping.md`: "Ativos fora dos componentes"; `mockups.md`: grupo G10; `mockups-aconchego.html`: seção "Email e kit para redes"; `interaction-spec.md`: regras de movimento e da gatinha) e os resumos da U1 a U3.

Esta unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna nem variável de ambiente nova. Nenhuma origem nova entra na política de segurança: o logotipo do email vem do próprio site.

## Decisões para você conferir

Os documentos aprovados deixam estes pontos em aberto. O plano segue o que está aqui; se algum não servir, peça a mudança.

1. **O logotipo do email é gerado do desenho, não é um arquivo solto.** Uma rota nova, `/email/logo.png`, desenha a assinatura (rosto da gatinha e "orçabeto" na Shantell) a partir do arquivo-fonte único da marca, como já fazem o ícone e a imagem de compartilhamento. Sai em 2× (360 × 96 px, mostrado com 180 × 48) e com fundo papel opaco, para continuar legível quando o Gmail escurece o email no tema escuro.
2. **Email feito para clientes de email.** Tabela simples, estilos em linha, fundo areia, card papel, botão damasco com texto escuro, cores lidas de `brand-colors.ts`. Os textos usam a fonte do sistema (nenhuma fonte de fora, FR10.2); a Shantell aparece só dentro da imagem do logotipo.
3. **Textos no tom novo, com o mesmo sentido.** O convite segue o mockup: "Você recebeu um convite", "<pessoa> chamou você para organizar as contas de <organizador> junto no Orçabeto.", "Aceitar convite" e "Se você não esperava este email, pode ignorar. O convite vale por 7 dias." Os assuntos dos três emails não mudam, para não quebrar filtros nem os testes de hoje. Os modelos do Auth mantêm as instruções que importam: na troca de senha, o "Continuar" da página, a validade de 1 hora e o uso único.
4. **Os links dos modelos do Auth não mudam um caractere.** `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` e `{{ .SiteURL }}/auth/recuperar?token_hash={{ .TokenHash }}` ficam como estão, com teste de regressão, porque o login e a troca de senha dependem deles.
5. **Os modelos do Auth chegam aos ambientes por um passo seu.** O `scripts/apply-auth-config.mjs` já envia os dois modelos quando o projeto tem SMTP próprio. Ele precisa do token da Supabase, que não fica no repositório, então quem roda é você: em homologação depois do merge em `develop`, e em produção na liberação. O `deliver.yml` não muda. O comando exato fica no resumo do código e na descrição do PR #20.
6. **O kit sai de um script, do mesmo desenho.** `scripts/brand-kit.mjs` gera `docs/marca/kit/avatar.png` (1080 × 1080, rosto sobre damasco) e `docs/marca/kit/capa.png` (1500 × 500, creme, assinatura, "Seu dinheiro em ordem. Sozinho ou junto." e a gatinha deitadinha), e também as seis poses em SVG em `docs/marca/kit/poses/`, para o guia mostrar. Usa o `ImageResponse` do `next/og`, como a imagem de compartilhamento; se ele não rodar fora do Next, usa o `sharp` que já vem com o Next, sem dependência nova. Os arquivos gerados vão para o repositório (FR11.1).
7. **`design-system/` sai e fica só um aviso.** A pasta antiga, com as cores esmeralda e dourada, é retirada. No lugar fica só `design-system/README.md`, dizendo que a identidade agora está em `docs/marca/`. O histórico do Git guarda o conteúdo antigo. As linhas que ignoram a pasta no Prettier, no ESLint e no TypeScript ficam como estão.
8. **Um guia curto, num arquivo só.** `docs/marca/README.md` com conceito e posicionamento, tom de voz (fazer e não fazer), paleta e tokens dos dois temas, tipografia, a gatinha e as poses (com a regra de nunca escrever o nome dela, sem escrevê-lo), ícones, movimento, emails e kit. Ele descreve o que as outras unidades entregaram e não cria regra nova. Um teste confere que a paleta do guia tem os mesmos valores de `brand-colors.ts`, para o guia não ficar desatualizado.
9. **A imagem de compartilhamento já está pronta.** Ela saiu na U1 (`opengraph-image.tsx`), e o guia só aponta para ela.

## Lições da U1 a U3 que valem aqui

- As cores vêm de `brand-colors.ts`, e a varredura de cor fixa e do nome da gatinha da U1 cobre `supabase/templates/` e `docs/marca/`, inclusive nomes de arquivo.
- Imagens geradas por `next/og` leem a fonte de `docs/marca/fontes/ShantellSans-ExtraBold.ttf`, que nunca vai para o navegador.
- Os comandos do Lighthouse usam `npx --yes @lhci/cli@0.16.1`, nunca `npx lhci` (esta unidade não mexe nas páginas medidas).

## Passos

A ordem segue o contrato de testes do time (test-after): cada camada é implementada e, em seguida, testada. Não há camada de banco nem de acesso a dados nesta unidade.

- [x] **Step 1: Branch.** Continuar em `feature/brand-identity-rest` (a branch do resto da fatia, com o PR #20 em rascunho). Os arquivos seus que estão sem commit na pasta ficam como estão.

- [x] **Step 2: Executor de testes.** Conferir que os comandos de `unit-test-instructions.md` rodam com o Vitest, o `node --test` e o Playwright de hoje. Nenhuma dependência nova.

- [x] **Step 3: Logotipo do email, implementar (FR10.1, NFR5).** `src/app/email/logo.png/route.tsx`:
  - `GET` estático, gerado no build, com `ImageResponse` do `next/og`;
  - o rosto de `mascotSvg("face")` e "orçabeto" na Shantell, em `ink-900`, sobre `paper-0` opaco, 360 × 96 px;
  - `Content-Type: image/png` e cache longo; a rota fica fora do `proxy` (o `matcher` já ignora `.png`).

- [x] **Step 4: Logotipo do email, testar.** `e2e/u5-emails/email-logo.spec.ts`: sem sessão, `/email/logo.png` responde 200, `image/png`, e o cabeçalho do PNG diz 360 × 96.

- [x] **Step 5: Convite, implementar (FR10.1, FR10.2, FR13.1).** Em `buildInvitationMessage` (`src/organizers/infrastructure/invitation-mailer.ts`):
  - o desenho da decisão 2, com o logotipo em `<origem do link>/email/logo.png`, `alt="Orçabeto"`, largura e altura fixas;
  - os textos da decisão 3, no HTML e na versão em texto puro;
  - o assunto, o remetente, a escapada dos nomes e o envio ficam como estão.

- [x] **Step 6: Convite, testar.** Atualizar `invitation-mailer.test.ts`, sem apagar asserções que ainda valem:
  - o assunto de hoje, o link e só as cores de `BRAND_COLORS`;
  - o logotipo vem da mesma origem do link, com `alt`;
  - nenhuma fonte de fora (`<link`, `@import`, `@font-face`, `url(` de fonte) e nenhuma `<style>`;
  - os textos novos no HTML e no texto puro;
  - nomes com `<`, `&` e aspas continuam escapados, inclusive no título novo.

- [x] **Step 7: Modelos do Auth, implementar (FR10.1, FR10.2, FR13.1, FR13.2).** `supabase/templates/confirmation.html` e `recovery.html`:
  - o mesmo desenho do convite, com o logotipo em `{{ .SiteURL }}/email/logo.png`;
  - os textos no tom novo, com o mesmo sentido (decisão 3);
  - os links exatamente como estão (decisão 4).

- [x] **Step 8: Modelos do Auth, testar.** `src/ui-kit/brand/email-templates.test.ts` (novo), para os dois modelos:
  - o link de hoje, caractere por caractere;
  - o logotipo em `{{ .SiteURL }}/email/logo.png`, com `alt`;
  - só cores de `BRAND_COLORS`, todas em estilo em linha;
  - nenhuma fonte de fora e `lang="pt-BR"`;
  - o aviso de "ignore este email" continua presente;
  - na troca de senha, as instruções do "Continuar", de 1 hora e do uso único.

  `scripts/apply-auth-config.test.mjs` e o teste das cores antigas em `src/ui-kit/tokens.test.ts` continuam passando sem mudança.

- [x] **Step 9: Kit, implementar (FR11.1).** `scripts/brand-kit.mjs`, rodado com `node scripts/brand-kit.mjs`:
  - gera `docs/marca/kit/avatar.png` (1080 × 1080) e `docs/marca/kit/capa.png` (1500 × 500), como na decisão 6;
  - gera as seis poses em `docs/marca/kit/poses/<pose>.svg`, a partir de `mascotSvg`;
  - os arquivos gerados entram no repositório.

- [x] **Step 10: Kit, testar.** `src/ui-kit/brand/brand-kit.test.ts` (novo):
  - o avatar e a capa existem, são PNG e têm os tamanhos certos;
  - cada SVG de pose é igual ao que o desenho gera hoje (falha se o desenho mudar sem rodar o script);
  - há uma pose para cada pose da `BrandMascot`, e nenhuma a mais.

- [x] **Step 11: Guia e pasta antiga, implementar (FR12.1, FR12.2, FR13.1).**
  - `docs/marca/README.md`, como na decisão 8, com as imagens de `kit/` e as licenças de `docs/marca/fontes/`;
  - `design-system/` retirada, deixando só `design-system/README.md` com o aviso (decisão 7).

- [x] **Step 12: Guia, testar.** `src/ui-kit/brand/brand-guide.test.ts` (novo):
  - a paleta do guia tem cada primitiva de `BRAND_COLORS` com o mesmo valor;
  - o guia tem as seções que a FR12.1 pede;
  - toda imagem e todo arquivo que o guia cita existem;
  - `design-system/` só tem o aviso, e ele aponta para `docs/marca/`.

  A varredura do nome da gatinha e de cor fixa da U1 (`brand-rules.test.ts`) continua passando com os arquivos novos.

- [x] **Step 13: Conferência final.** `npx tsc --noEmit`, `npx eslint . --max-warnings=0`, `npx prettier --check .`, os comandos de `unit-test-instructions.md`, `npm run build` com `node scripts/check-font-budget.mjs` e `graphify update .`. A conferência no Gmail da web e do celular, nos temas claro e escuro, é sua, em homologação, depois de aplicar os modelos (decisão 5).

## Rastreabilidade

| Requisito | Passos |
|---|---|
| FR10.1 | 3, 4, 5, 6, 7, 8 |
| FR10.2 | 5, 6, 7, 8 |
| FR11.1 | 9, 10 (a imagem de compartilhamento é da U1, decisão 9) |
| FR12.1 | 11, 12 |
| FR12.2 | 11, 12 |
| FR13.1 | 5, 7, 11 |
| FR13.2 | 7, 8 |
| NFR1 | 5, 7 (só cores da paleta conferida) |
| NFR5 | 3, 4 (sem origem nova; `security-headers.test.ts` sem mudança) |
| NFR6 | 6, 8, 10, 12, 13 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "bugfix",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:a51bb59af1d9d930c93d395275a577cce1985c4402a7a5761284bc2f8f4eb10f",
  "contract_sha256": "sha256:abaa193f0933f5f584ed48c5d48a258842c10152f0e5cbfdd9ec45ed13bed3e4"
}
```
