# Configuração da publicação: identidade visual Aconchego

O fluxo de publicação já existe e não muda nesta intenção: `.github/workflows/deliver.yml`, em quatro jobs (migrar, publicar, semear, conferir), com a Vercel desligada do Git. Não há etapa de CI Pipeline nem de Infrastructure Design neste plano; esta configuração foi feita sobre o fluxo que está no repositório e sobre as publicações já feitas desta intenção.

## O que muda

| Arquivo | Mudança | Por quê |
| --- | --- | --- |
| `docs/operacao/liberacao.md` | Seção nova "Intenção 261214: identidade visual Aconchego" na lista do pull request de `develop` em `main` | conferência à mão em homologação, os modelos do Auth e a rodada com quem testou (Q2 A, Q3 A) |

Não mudam:

- **`deliver.yml`:** nenhum passo novo (Q1 A).
- **Migrar:** não há migração nesta intenção. O `supabase db push` não tem nada a aplicar, e a conferência do Auth (`scripts/check-auth-config.mjs`) não compara os modelos de email, então ela continua passando antes de os modelos novos serem aplicados.
- **Publicar:** nenhuma variável nova. As fontes vêm do `next/font` no build e são servidas pelo próprio site; o build da Vercel precisa de acesso à internet para baixá-las, como já acontece.
- **Semear:** a conta de teste fixa continua a mesma.
- **Conferir:** o Lighthouse de `/` como visitante (NFR3) e a ponta a ponta com a conta fixa já passam pela apresentação e pelas telas redesenhadas.
- **CI (`ci.yml`):** o limite de 45 minutos fica como está (Q4 A).

## Publicações desta intenção

| Pull request | Unidades | Homologação |
| --- | --- | --- |
| #19 (`feature/brand-foundation`) | U1, a fatia fina | publicada em 2026-12-15, `entrega-homologacao` verde |
| #20 (`feature/brand-identity-rest`) | U2 | publicada em 2026-12-15, verde |
| #21 (`feature/brand-identity-rest`) | U3 e U5 | publicada em 2026-12-15, verde (com o Lighthouse de `/` aprovado) |
| #22 (`feature/brand-identity-rest`) | U4 | aberto, `ci` verde; espera o seu merge |

## Modelos de email do Auth (Q2 A)

Os modelos `supabase/templates/confirmation.html` e `recovery.html` só chegam a um ambiente quando você roda `scripts/apply-auth-config.mjs` com o seu token da Supabase, que não fica no repositório. Rode depois que a publicação com a rota `/email/logo.png` estiver no ar no ambiente, senão o logotipo aparece quebrado nos emails.

| Ambiente | Quando | Comando (da raiz, no Git Bash) |
| --- | --- | --- |
| Homologação | já pode, porque o PR #21 publicou `/email/logo.png`; ou depois do merge do PR #22 | `SUPABASE_ACCESS_TOKEN='<seu token>' SUPABASE_PROJECT_REF='<ref de homologação>' APP_ORIGIN='https://orcabeto-homologacao.vercel.app' node scripts/apply-auth-config.mjs` |
| Produção | logo depois do merge de `develop` em `main` e da publicação de produção | o mesmo, com o ref de produção e `APP_ORIGIN='https://orcabeto.vercel.app'` |

O script reaplica toda a configuração do Auth do ambiente e termina com a mesma conferência do `deliver.yml`. Pode ser rodado mais de uma vez. O convite não depende dele: é publicado com o app.

## Ordem dos passos no `conferir` de homologação

1. Saúde (`/api/saude`), email (`/api/saude/email`) e configuração (`/api/saude/config`).
2. Páginas legais e retorno do Google.
3. Ponta a ponta de homologação com a conta fixa, que passa pelas telas novas.
4. Lighthouse do painel e da fatura.
5. Lighthouse de `/` como visitante, com nota mínima de 0,9 em desempenho.
6. Estado `entrega-homologacao` no commit.

Uma falha em qualquer passo deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.
