# Perguntas — Deployment Pipeline (intenção 261206)

**Entradas:**
- `construction/ci-pipeline/ci-config.md` e `quality-gates.md`.
- `construction/<unidade>/infrastructure-design/cicd-pipeline.md` e `infrastructure-specification.md` das sete unidades.
- `.github/workflows/deliver.yml`, `docs/operacao/liberacao.md`, `volta-atras.md` e `ambientes.md` (seção 8).
- O GitHub, conferido em 2026-12-11: os ambientes `homologacao` e `producao` existem, e as últimas sete entregas em `develop` passaram.

**O que já está decidido e não volta a ser perguntado:**
- **Publicação:** só pelo `deliver.yml`, em três partes (migrar, publicar, conferir), com a Vercel pela CLI. A Vercel não está ligada ao Git (`team.md`).
- **Promoção:** merge em `develop` publica em homologação; o pull request de `develop` em `main` é a sua aprovação para produção, com a lista de `liberacao.md` (`team.md`).
- **Quando:** nada desta intenção vai para produção antes do fim da fatia 4, e as quatro fatias vão juntas (Ideação D-07, D-21).
- **Migrações:** só para a frente. A troca da renda por vínculo pela renda da pessoa é a exceção declarada (`team.md`).
- **Estratégia:** a Vercel troca a publicação inteira de uma vez (atomic), sem canário. Não há sistema de feature flags, e esta intenção não traz um (D-21: tudo junto).

**O que a leitura mostrou:**
- **A produção ainda não existe.** O projeto Supabase, o Auth, o cliente Google e as variáveis da Vercel de produção estão pendentes (`ambientes.md`, seção 8). Eles serão criados na próxima etapa, Environment Provisioning.
- **Não há publicação anterior para voltar.** `orcabeto.vercel.app` aponta para uma publicação quebrada, feita por engano. A volta atrás de `volta-atras.md` (Instant Rollback ou Promote da publicação anterior) só funciona a partir da segunda publicação de produção.
- **O domínio `orcabeto.com.br`** ainda não aponta para a Vercel.
- **`main` só tem o commit de configuração** (`5205317`). `develop` está 89 commits à frente. A primeira promoção leva as duas entregas de uma vez: a 261127 e esta.

---

## Q1. [Operação] Em que ordem a primeira publicação de produção abre para as pessoas

A. Publicar primeiro só em `orcabeto.vercel.app`, deixar o `entrega-producao` conferir e fazer você mesmo as conferências de "Logo depois do merge". Só então apontar `orcabeto.com.br` para a Vercel e trocar o `APP_ORIGIN`, rodando de novo a conferência do Auth (recomendado: quem chega pelo domínio só chega depois de tudo conferido)
B. Apontar o domínio antes do merge, para que a primeira publicação já saia em `orcabeto.com.br` e a conferência rode direto nele
C. Deixar a produção em `orcabeto.vercel.app` por enquanto e apontar o domínio numa liberação futura
X. Other (please specify)

[Answer]: A

## Q2. [Operação] Como voltar atrás se a primeira publicação de produção der errado

Na primeira publicação de produção não há uma publicação anterior boa para onde voltar.

A. Na primeira publicação: tirar o domínio do projeto da Vercel (ou não apontá-lo, se a Q1 for A), para ninguém chegar à versão com defeito, e corrigir pelo fluxo normal (`fix/` → `develop` → `main`). Se uma migração deu errado, corrige-se com uma migração nova; a produção ainda não tem dados de pessoas. Da segunda publicação em diante, vale o Instant Rollback de `volta-atras.md` (recomendado: é o único caminho que não depende de uma publicação anterior)
B. Só corrigir pelo fluxo normal, deixando a versão com defeito no ar até a correção
X. Other (please specify)

[Answer]: A
