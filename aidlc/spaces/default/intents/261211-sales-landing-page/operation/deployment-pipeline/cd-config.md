# Configuração da publicação: página de apresentação

O fluxo de publicação já existe e continua o mesmo: `.github/workflows/deliver.yml`, em três partes (migrar, publicar, conferir), e a Vercel não é ligada ao Git. Esta entrega muda só a parte **conferir**, em homologação, para medir a página de apresentação (NFR3).

## O que muda

| Arquivo | Mudança | Por quê |
| --- | --- | --- |
| `.github/workflows/deliver.yml`, trabalho `conferir` | Passo novo, "Lighthouse of the landing page as a visitor...", só em `develop`: apaga `.lighthouseci`, mede `/` três vezes sem sessão e sem cookie, confere com `scripts/lighthouse-landed.mjs /` que as três medidas foram de `/` e aplica as notas mínimas | NFR3, Q1 (A) |
| `lighthouserc.landing.json` (novo) | Celular com 4G simulado (o padrão do Lighthouse), 3 medidas, só as quatro categorias e mínimo de 0,9 (mediana) em desempenho, acessibilidade, boas práticas e SEO. Pula só a auditoria `is-crawlable` | NFR3, Q1 (A) |
| `.github/workflows/deliver.yml`, Lighthouse do painel e da fatura | O cabeçalho `Cookie` leva também `cookie_consent=2026-12-v1:necessary` (o valor de `serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"])`), e a faixa de cookies não entra mais nessas medidas | Q2 (A) |
| `.github/workflows/deliver.yml`, `conferir` | `timeout-minutes` passa de 20 para 25, por causa das 3 medidas a mais | margem |
| `docs/operacao/liberacao.md` | Seção nova "Intenção 261211: página de apresentação e aviso de cookies" na lista de liberação | Q3 (A) |

Não mudam:

- **Migrar:** esta entrega não traz migração;
- **Publicar:** nenhuma variável nova. `APP_ORIGIN`, que a página usa para os endereços absolutos (metadados, `robots.txt`, `sitemap.xml`), já existe na Vercel, em Preview e Production;
- **Semear:** a conta de teste aceita a política `2026-12-v3` pela semente (`scripts/seed-reference-versions.mjs`, já na entrega).

## Por que a auditoria `is-crawlable` é pulada

Em homologação, o `robots.txt` responde `Disallow: /` de propósito (FR4.4, `robotsFor` com `VERCEL_ENV=preview`), e essa auditoria reprova qualquer página bloqueada. Pular só ela mantém todo o resto do SEO medido: título, descrição, `lang`, links, `hreflang`, tamanho do texto e áreas de toque.

A indexação de produção fica conferida pelos testes de `robotsFor` e `sitemapFor` (`src/app/robots.test.ts`, `src/app/sitemap.test.ts`) e por um item da lista de liberação depois do merge em `main`.

## Conferido antes da publicação

- O YAML do fluxo é válido, e o Prettier aceita `deliver.yml` e `lighthouserc.landing.json`.
- **Na sua máquina, em 2026-12-12** (`next start` sobre a build da entrega, com a mesma configuração, a mesma versão `@lhci/cli@0.16.1` e o mesmo `lighthouse-landed.mjs`):
  - as três medidas foram de `/`, com LCP de 922 ms, 912 ms e 1.028 ms (mediana de 922 ms);
  - as notas foram de 100, 100 e 95 em desempenho, e de 100 nas três medidas em acessibilidade, boas práticas e SEO;
  - `lhci assert` passou.

A medida que vale para a NFR3 é a de homologação, na primeira publicação (Deployment Execution).

## Ordem dos passos no `conferir` de homologação

1. Saúde (`/api/saude`), email, configuração.
2. Páginas legais e retorno do Google.
3. Ponta a ponta de homologação.
4. Lighthouse do painel e da fatura, com sessão e consentimento, só desempenho, LCP até 3.000 ms.
5. **Novo:** Lighthouse de `/` como visitante, nas quatro categorias, mínimo de 90.
6. Estado `entrega-homologacao` no commit.

Uma falha em qualquer passo deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.
