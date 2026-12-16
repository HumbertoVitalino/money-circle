# Resumo do código: U2, apresentação

Fontes: `code-generation-plan.md` (passos 1 a 12, todos feitos), `unit-test-instructions.md`, `inception/units-generation/unit-of-work.md` (U2), `inception/requirements-analysis/requirements.md` (FR5, FR9.1, FR13, NFR1 a NFR7), `inception/refined-mockups/` (`mockups.md`, `mockups-aconchego.html`, `interaction-spec.md`, `design-system-mapping.md`) e o resumo da U1.

A unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna, variável de ambiente nova nem origem nova na política de segurança. As rotas dos botões e os textos legais não mudaram.

## O que foi construído

| Parte | Arquivos |
|---|---|
| Textos no tom novo (FR5.2, FR5.5, FR13.1) | `src/app/_landing/landing-content.ts`: `LANDING_META`, `LANDING_HERO` (título em duas frases, apoio e as duas garantias), `LANDING_SPLIT_BAND` (título, texto e "Exemplo"), `LANDING_FEATURES` no lugar de `LANDING_SHOWCASE` (ícone, título, texto e captura), `LANDING_MORE`, `LANDING_CLOSING`, `LANDING_FOOTER` e `LANDING_ROUTES`. FAQ, privacidade e links legais sem mudança |
| Página (FR5.1, FR5.4, FR5.5, FR5.6, FR9.1, NFR7) | `src/app/_landing/LandingPage.tsx`: cabeçalho (tema antes de "Entrar", "Criar conta grátis" em damasco e com o espaço), primeiro bloco com o título em `type-display` e a gatinha `lying` numa mancha de areia (à direita a partir de 1024 px, abaixo do texto no celular), faixa de areia da divisão justa com o simulador ao lado a partir de 768 px, recursos em três colunas a partir de 1024 px com ícone num quadrado de areia e captura, "E mais", privacidade no card, perguntas, fechamento e rodapé |
| Simulador (FR5.2) | `src/app/_landing/SplitSimulator.tsx`: card sobre a areia, rótulo "Exemplo", título como `h3`; mesma conta, mesmos campos, mesmas mensagens e o mesmo `aria-live`. `split-simulation.ts` não mudou |
| Capturas (FR5.3) | `src/app/_landing/screens/*.png`, refeitas por `npm run shots:landing`, no tema claro, só com o casal fictício (Ana Exemplo e Bruno Exemplo) |
| Varredura da marca reaproveitada | `src/ui-kit/brand/brand-scan.ts` (novo) e `src/ui-kit/brand/brand-rules.test.ts`, que passou a importá-la |
| Testes | `src/app/_landing/landing-content.test.ts` (novo), `LandingPage.test.tsx`, `SplitSimulator.test.tsx`, `e2e/landing/landing.spec.ts` |

`src/app/page.tsx` e `src/app/opengraph-image.tsx` não precisaram de mudança: eles leem `LANDING_META`, e só os textos mudaram (passo 8). `e2e/screenshots/landing-screens.spec.ts` também não mudou, porque o seletor de espera do Painel (`person-balance`) continua o mesmo. A lista completa está em `source-manifest.json`: 2 arquivos criados e 11 alterados, nenhum apagado.

## Decisões de implementação

As sete decisões do plano foram seguidas como escritas. Além delas:
- **Garantias.** As duas garantias ficam numa lista sob as ações do primeiro bloco (`landing-guarantees`). A frase publicada na intenção 261213, "Grátis durante o lançamento. Sem cartão de crédito." (`landing-microcopy`), foi para o fechamento, ao lado do último "Criar conta grátis".
- **"Entrar" no primeiro bloco.** Virou um botão de contorno, como no mockup, no lugar de "Já tem conta? Entrar". Por isso `LANDING_CTA.signinLead` saiu.
- **Rotas.** As rotas foram para `LANDING_ROUTES`, com os mesmos valores de hoje. O teste de conteúdo confere que são as mesmas e que todas são páginas públicas.
- **Títulos.** Os títulos dos três recursos ficaram curtos, no tom do mockup, e continuam `h2`. O título do simulador passou a `h3`, porque fica dentro da faixa, que tem o seu `h2`. O fechamento ficou "Que tal pôr o mês em ordem hoje?", porque o mockup não traz texto para ele.
- **Lição da U1.** O primeiro bloco continua desenhado no servidor, e o título é o LCP: cerca de 0,93 s no Lighthouse local. A gatinha é SVG no próprio HTML. Nenhum valor que muda na hidratação entrou em contexto compartilhado, e nenhum componente de cliente novo foi criado.

## Testes

| Comando | Resultado |
|---|---|
| `npx vitest run --project unit src/app/_landing src/ui-kit/brand/brand-rules.test.ts src/ui-kit/BrandMascot src/ui-kit/Icon src/platform/http` | 9 arquivos, 142 testes, todos passaram. Antes das mudanças eram 8 arquivos e 128 testes |
| `npx playwright test e2e/landing/landing.spec.ts e2e/landing/cookie-notice.spec.ts e2e/u1-brand/theme.spec.ts` | 22 testes, todos passaram, com o Supabase local de pé |
| `npm run shots:landing` | 1 passou; as quatro imagens foram substituídas e conferidas uma a uma |
| Lighthouse da apresentação (3 medidas, `lighthouserc.landing.json`, `http://localhost:3000/`) | desempenho 1, 1 e 0,99; acessibilidade, boas práticas e SEO 1 nas três; todas as asserções passaram |

Testes novos ou atualizados:
- **`landing-content.test.ts`** (8, novos): rótulos e rotas de hoje, garantias publicadas, ícones que existem em `Icon`, centavos inteiros no simulador, nenhuma cor, fonte ou paleta antiga, nenhum nome da gatinha nem trocadilho de gato, e "grátis" sempre como "durante o lançamento".
- **`LandingPage.test.tsx`**: o título novo como único `h1` e a regressão do espaço em "Criar conta grátis" no cabeçalho e no primeiro bloco. Também confere o damasco só nos botões de criar conta, a gatinha `lying` decorativa e sem nome, a faixa com o simulador e "Exemplo", os três recursos com ícone, título, texto e captura descrita, e a privacidade no card. O caso do e-mail de contato ausente continua coberto.
- **`SplitSimulator.test.tsx`**: um teste novo para "Exemplo", o `h3` e o card. Os casos de conta vazia, renda ausente e valor acima do limite continuam cobertos.
- **`e2e/landing/landing.spec.ts`**:
  - título, ações e o espaço em "Criar conta grátis";
  - colunas a 360, 1280 e 1920 px: gatinha à direita do título, texto da faixa ao lado do simulador e três recursos lado a lado, ou tudo em uma coluna;
  - sem rolagem horizontal nas três larguras;
  - "reduzir movimento" deixa a gatinha parada, e sem ele o rabo mexe;
  - capturas carregadas e com descrição;
  - título e descrição novos e o texto alternativo da imagem de compartilhamento;
  - as duas garantias na página;
  - axe nos dois temas, sem mudança.

| Verificação (passo 12) | Resultado |
|---|---|
| `npx tsc --noEmit` | passou |
| `npx eslint . --max-warnings=0` | passou |
| `npx prettier --check .` | passou |
| `npm run build` | passou, com o mesmo aviso de fonte da U1 |
| `node scripts/check-font-budget.mjs` | passou: 110,7 KB de 120 KB |
| `graphify update .` | feito |

O piso de 80% de cobertura, o orçamento de fontes e os limites do Lighthouse não foram alterados.

## Testes escritos e não executados nesta etapa

- A suíte inteira com cobertura, a integração e o restante da ponta a ponta do `npm run verify` não rodaram, porque esta máquina fica sem memória com ela. Ficam para o CI do pull request e para o Build and Test, que mede o piso de cobertura na suíte completa.
- O Lighthouse da homologação publicada roda só no `deliver.yml`, depois do merge em `develop`.

## Desvios do plano

- **`src/ui-kit/brand/brand-scan.ts` (novo, fora da lista "Touches").** Para o teste de conteúdo reaproveitar a varredura da U1, como o plano pede, as checagens de cor fixa, identidade antiga, fontes antigas e nome da gatinha saíram de `brand-rules.test.ts` para esse arquivo. `brand-rules.test.ts` passou a importá-las, sem perder asserção. Como o arquivo é varrido, os nomes proibidos são montados por partes.
- **Comando do Lighthouse.** O comando de `unit-test-instructions.md`, `npx lhci autorun ...`, não chama o Lighthouse CI: no npm, o nome `lhci` pertence a outro pacote, sem relação com o Lighthouse. Rodado aqui, o `npx` baixou e executou `lhci@4.1.2`, que só imprimiu uma saudação e saiu. Nenhum arquivo do projeto mudou com isso. A medida foi refeita com o pacote que o `deliver.yml` fixa, `npx --yes @lhci/cli@0.16.1 autorun`, com os mesmos argumentos. As instruções aprovadas não foram editadas. A linha precisa ser trocada para `@lhci/cli@0.16.1` antes de o Build and Test rodá-la, senão ele executa de novo o pacote estranho.

## Pontos de atenção

- **Aparência.** O traço da gatinha e o desenho novo são conferidos por você em homologação; nenhum teste olha a imagem.
- **Capturas.** Das quatro capturas, só a do Painel está no desenho final; a U4 refaz as outras três, como diz a unidade.
- **`next start` órfão.** O processo que já estava na porta 3100 continua rodando, como pedido. Os servidores que esta etapa subiu (o da ponta a ponta, o das capturas e o do Lighthouse) foram parados.
