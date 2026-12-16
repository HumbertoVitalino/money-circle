# Estratégia de Publicação — Intenção 261206

**Entradas:** `deployment-pipeline-questions.md` (Q1: A; Q2: A), `cd-config.md`, `team.md` (Deployment), `ambientes.md` (seção 8) e Ideação D-07, D-21.

## Estratégia: troca inteira (atomic), sem canário

- A Vercel publica uma versão nova inteira e troca o endereço para ela de uma vez. Não há tráfego dividido nem canário.
- **Por que basta:** o projeto é solo, está em plano gratuito e, na primeira publicação, não tem pessoas usando a produção. Um canário exigiria tráfego para ser medido.
- **Banco antes do código:** o `migrar` roda antes do `publicar`. Toda migração funciona com o código anterior, exceto a da renda (U1), que é a exceção declarada.

## Sequência desta intenção

1. **Fatias 1 a 3:** já entraram em `develop` e foram publicadas e conferidas em homologação.
2. **Fatia 4:** o PR #14 espera o seu merge em `develop`. Depois dele, o `deliver.yml` publica em homologação, e você faz a demonstração da fatia 4 (`liberacao.md`, "Intenção 261206, U7").
3. **Produção criada:** na próxima etapa (Environment Provisioning) são criados o projeto Supabase de produção em `sa-east-1`, o Auth, o cliente Google, as variáveis da Vercel e os segredos do ambiente `producao` do GitHub.
4. **Promoção:** um pull request de `develop` em `main`, com a lista de `liberacao.md` marcada, inclusive o backup.
   - `main` só tem o commit de configuração (`5205317`). A primeira promoção leva tudo de uma vez: a entrega 261127 e esta intenção.
   - Na primeira promoção, o "backup do dia" é de um banco vazio. Ele continua na lista para conferir que o `scripts/backup.sh` funciona contra produção.
5. **Primeira publicação de produção (Q1: A):**
   1. O merge publica em `orcabeto.vercel.app`, sem domínio.
   2. O `entrega-producao` precisa ficar verde.
   3. Você faz as conferências de "Logo depois do merge" em `orcabeto.vercel.app`: login com uma conta Google fora da lista de teste, cadastro por email e o email de confirmação chegando.
   4. Só então você faz a troca para o domínio:
      - acrescenta `orcabeto.com.br` em **Settings → Domains** do projeto na Vercel e o registro correspondente na Cloudflare;
      - troca o `APP_ORIGIN` de produção (ambiente `producao` do GitHub e Production da Vercel);
      - atualiza o _Site URL_ e os endereços de volta do Auth e do cliente Google;
      - roda de novo `scripts/check-auth-config.mjs`.
   5. **Publicar de novo:** a Vercel só lê o `APP_ORIGIN` novo numa publicação nova. Rode o `workflow_dispatch` do `deliver.yml` em `main`, sem pular a conferência. O `migrar` não encontra migração pendente, e o `conferir` roda sobre `orcabeto.com.br`.
6. **Da segunda publicação em diante:** o domínio já aponta, e cada merge em `main` publica direto nele.

## Critério de abortar

A publicação é abortada, e a volta atrás de `rollback-runbook.md` começa, quando qualquer um destes acontecer:

| Sinal | Onde aparece |
|---|---|
| `entrega-producao` vermelha | Status do commit em `main` |
| `/api/saude` sem 200 | O `conferir` do `deliver.yml` (5 tentativas em 50 s), ou você ao conferir. Não há serviço de alertas no MVP (`observabilidade.md`) |
| Login ou cadastro falhando na conferência manual | Você, em "Logo depois do merge" |
| Uma tabela nova sem RLS | O teste de catálogo do CI. Ele bloqueia antes do merge e nunca deveria chegar aqui |
