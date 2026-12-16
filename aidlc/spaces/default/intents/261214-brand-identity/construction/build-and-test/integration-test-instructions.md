# Instruções dos testes de integração: identidade visual Aconchego

Estratégia de testes: `Standard`. Esta intenção não muda banco, acesso a dados nem contrato entre módulos, então a suíte de integração com o banco (`tests/integration/`) roda como regressão, sem testes novos. A integração que esta intenção cria é entre as unidades: a fundação da marca (U1) alimenta todas as outras, e os componentes comuns (U3) alimentam as telas (U4).

## Preparação

```bash
npm ci
npm run db:start      # Supabase local de pé e .env.local gerado
```

As contas e os dados de cada teste ponta a ponta vêm dos helpers de `e2e/support/`; cada teste cria os seus. A integração reaplica todas as migrações do zero no seu próprio esquema de teste.

## Pontos de contato entre as unidades e onde cada um é conferido

| Contato | De → para | Onde roda | Teste |
|---|---|---|---|
| Tokens de cor, escala de texto e espaço | U1 → U2, U3, U4, U5 | Vitest (Node) | `src/ui-kit/tokens.test.ts` (contraste de todos os pares nos dois temas, NFR1) |
| Regras da marca: sem cor antiga, sem nome da gata, sem cor fixa fora dos tokens | U1 → todas | Vitest (Node, lê os arquivos) | `src/ui-kit/brand/brand-rules.test.ts` |
| Símbolo único (`BrandMascot`, favicon, ícone, imagem de compartilhamento) | U1 → U2, U5 | Vitest (jsdom) e Chromium | `src/ui-kit/BrandMascot`, `e2e/u1-brand` |
| Botão e escolha de tema, sem piscar | U1 → U2, U3, U4 | Chromium (Playwright) | `e2e/u1-brand/theme.spec.ts` |
| `Sheet` comum | U3 → U4 (13 folhas) | Vitest (jsdom) e Chromium | `src/ui-kit/Sheet`, `src/testing/sheet-expectations.ts`, `e2e/u4-screens/sheets.spec.ts` |
| Estados vazio, erro e carregamento | U3 → U4 | Vitest (jsdom) e Chromium | `src/ui-kit/States`, `e2e/u4-screens/*.spec.ts` |
| Ícones próprios no lugar do `lucide-react` | U1 → U3, U4 | Vitest (Node) | `src/ui-kit/Icon/no-lucide.test.ts` |
| Cores dos emails tiradas da mesma fonte dos tokens | U1 → U5 | Vitest (Node) e `node --test` | `src/organizers/infrastructure/invitation-mailer.test.ts`, `scripts/apply-auth-config.test.mjs`, `scripts/check-auth-config.test.mjs` |
| Política de segurança sem origem nova | todas | Vitest (Node) | `src/platform/http/security-headers.test.ts` (NFR5) |
| Fluxos que já existiam, com a composição nova | U3, U4 → produto | Chromium (Playwright) | a suíte inteira `e2e/`, com axe nos dois temas (FR6.4, NFR2) |

## Como rodar

```bash
npx vitest run --project integration   # só a integração com o banco
npx vitest run --coverage              # unidade e integração juntas, com o piso de 80% de linhas
npx playwright test                    # ponta a ponta inteira, Chromium emulando o Pixel 7, pt-BR, axe
npm run verify                         # tudo, na ordem do CI
```

## Cobertura esperada

- Piso de 80% de linhas no conjunto de unidade e integração (`vitest.config.ts`), medido pelo `npx vitest run --coverage`. O piso não pode ser reduzido.
- Nenhuma unidade desta intenção tem piso próprio.

## O que fica fora daqui

- O Lighthouse da apresentação em homologação (NFR3, nota mínima 0,9) roda na entrega (`deliver.yml`, parte "conferir"). Aqui ele roda localmente contra `next start`, como prévia.
- A opinião de quem testou sobre a marca (medida de sucesso do negócio) acontece fora do sistema, depois da publicação em homologação.
