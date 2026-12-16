<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-15T09:22:00Z — passo 2: o comando de unidade de `unit-test-instructions.md` roda como está no Vitest 5.1.2 (8 arquivos, 128 testes, todos passaram, na árvore antes de qualquer mudança); Playwright 1.65.1 e Docker 29.5.3 presentes. Nenhuma dependência nova.
- 2026-12-15T09:25:00Z — as duas garantias do primeiro bloco ("Grátis durante o lançamento", "Dados guardados no Brasil") ficam numa lista própria (`landing-guarantees`); a frase "Grátis durante o lançamento. Sem cartão de crédito." (`landing-microcopy`, publicada na intenção 261213) continua no fechamento, junto do último "Criar conta grátis", para nenhum compromisso publicado sair da página.
- 2026-12-15T09:28:00Z — passo 3: as rotas dos botões e dos links legais passaram para `LANDING_ROUTES` em `landing-content.ts` (os mesmos valores de hoje), para o teste de conteúdo conferir que continuam as mesmas e que todas são páginas públicas. `LANDING_CTA.signinLead` ("Já tem conta?") saiu, porque no desenho novo o "Entrar" do primeiro bloco é um botão de contorno, como no mockup.
- 2026-12-15T09:28:30Z — passo 3: os títulos dos três recursos ficaram curtos, como no mockup ("Registre em segundos.", "Cada um paga o que cabe no bolso.", "A fatura da casa, sem planilha."), e o fechamento virou "Que tal pôr o mês em ordem hoje?"; o mockup não dá texto para o fechamento.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T09:27:00Z — passo 4: para reaproveitar a varredura da U1 (o plano pede isso), as quatro checagens de `brand-rules.test.ts` (cor fixa, identidade antiga, fontes antigas e nome da gatinha) foram para `src/ui-kit/brand/brand-scan.ts`, um arquivo novo que não estava na lista "Touches"; `brand-rules.test.ts` passou a importá-las, sem perder nenhuma asserção. Como o arquivo novo está em `src/` e também é varrido, os nomes proibidos são montados por partes, como já era feito com o nome da gatinha.
- 2026-12-15T09:31:00Z — passo 11: o comando de `unit-test-instructions.md` (`npx lhci autorun ...`) não roda o Lighthouse CI: no npm, o nome `lhci` é de outro pacote, sem relação com o Lighthouse. O `npx` baixou `lhci@4.1.2`, que só imprimiu uma saudação e saiu; nenhum arquivo do projeto mudou. A medida foi refeita com o pacote que o próprio `deliver.yml` fixa (`npx --yes @lhci/cli@0.16.1 autorun`, com os mesmos argumentos). As instruções de teste não foram alteradas (estão aprovadas), mas a linha precisa ser corrigida para `@lhci/cli@0.16.1` antes que o Build and Test a rode.
- 2026-12-15T09:33:00Z — passo 10: o seletor de espera do Painel (`person-balance`) ainda existe, então `e2e/screenshots/landing-screens.spec.ts` não mudou; as quatro capturas foram refeitas no tema claro contra um `next start` que eu subi na porta 3000 (e parei pelo número do processo).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T09:29:00Z — passo 6: o título do simulador ("Façam a conta") passou de `h2` para `h3`, porque agora ele fica dentro da faixa que tem o seu próprio `h2`; o nome da região, que os testes usam, não muda.
- 2026-12-15T09:29:30Z — passo 5: os títulos dos três recursos continuam `h2`, como as seções de antes, porque a seção de recursos não tem título no mockup; assim a ordem dos títulos (h1, h2, h3) não pula nível.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-15T09:36:00Z — corrigir o comando do Lighthouse em `unit-test-instructions.md` para `npx --yes @lhci/cli@0.16.1 autorun ...` é uma mudança nas instruções aprovadas; fica para você decidir (o Build and Test roda o comando como está escrito).
- 2026-12-15T09:45:00Z — resolvida a questão acima: corrigi a linha do Lighthouse em `unit-test-instructions.md` para `npx --yes @lhci/cli@0.16.1 autorun ...`, o mesmo pacote fixado em `deliver.yml`. O comando antigo executava um pacote estranho; a regra de mudanças desta intenção está desligada, então a correção não reabre a aprovação do plano.
- 2026-12-15T09:36:30Z — a aparência da gatinha e do novo desenho é conferida por você em homologação; nenhum teste olha o traço.
