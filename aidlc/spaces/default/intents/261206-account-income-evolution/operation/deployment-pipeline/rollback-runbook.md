# Volta Atrás — Intenção 261206

**Entradas:** `deployment-pipeline-questions.md` (Q2: A), `deployment-strategy.md`, `docs/operacao/volta-atras.md` e `backup.md`.

O procedimento permanente está em `docs/operacao/volta-atras.md`. Este arquivo diz qual parte vale em cada momento desta intenção. A seção nova "Primeira publicação de produção" foi acrescentada lá.

## Quando cada caminho vale

| Momento | Código com defeito | Migração com defeito | Dados |
|---|---|---|---|
| Homologação (fatias 1 a 4) | **Promote** da publicação anterior de homologação na Vercel | Migração nova de correção, pelo fluxo normal | Recriar pela semente; homologação não tem dados de pessoas |
| **Primeira publicação de produção** (Q2: A) | **Não apontar o domínio** ou tirá-lo do projeto na Vercel, e corrigir por `fix/` → `develop` → `main` | Migração nova de correção; a produção ainda não tem dados de pessoas | Não se aplica |
| Da segunda publicação de produção em diante | **Instant Rollback** da Vercel para a publicação anterior | Migração nova de correção | Restauração do backup (`backup.md`) |

## Primeira publicação de produção, passo a passo

1. **Se o `entrega-producao` ficou vermelho ou a conferência manual falhou antes de apontar o domínio:** não aponte o domínio. Ninguém chega a `orcabeto.vercel.app` por acaso.
2. **Se o domínio já foi apontado:**
   1. Na Vercel, abra o projeto → **Settings** → **Domains** e remova `orcabeto.com.br` (o registro na Cloudflare pode ficar).
   2. Confira que `https://orcabeto.com.br` não abre mais o produto.
3. Abra `fix/<assunto>` a partir de `develop`, corrija, e siga com `ci` verde, merge em `develop`, `entrega-homologacao` verde e pull request de `develop` em `main`.
4. Se a falha foi do banco, a correção é uma migração nova. Não edite nem apague uma migração já aplicada.
5. Depois do `entrega-producao` verde, refaça as conferências e aponte o domínio de novo (`deployment-strategy.md`, passo 5).

## Particularidades desta intenção

| Assunto | O que acontece numa volta atrás | Onde está |
|---|---|---|
| Migração da renda (U1) | Não tem volta pelo código: ela descarta as rendas por vínculo. Em produção não importa, porque não há dados | `volta-atras.md`, "Migração da renda (U1)" |
| Resumos guardados (U4, U5) | Depois de voltar o código, apagar o resumo das pessoas afetadas | `volta-atras.md`, "Apagar o resumo guardado de uma pessoa" |
| Compartilhamentos de cartão (U5) | A conferência precisa dar zero depois de publicar U5 de novo | `volta-atras.md`, "Cartões compartilhados (U5)" |
| Política 2026-12-v2 (U7) | Voltar para um código anterior a U7 prende quem aceitou a v2 em "Antes de começar". O contorno é o SQL de `volta-atras.md` | `volta-atras.md`, "Intenção 261206, U7: VR/VA" |
| Tarefas agendadas (U7) | Desligar o `pg_cron` se a volta for para um código anterior a U7 | `volta-atras.md`, "Desligar as tarefas agendadas da U7" |

## Depois de qualquer volta atrás

- Registre o que aconteceu, a causa e a prevenção. Um incidente em produção que derruba o login ou expõe dado é P1 e pede uma revisão pós-incidente (regras da fase de Operação).
- Não faça novos merges em `main` até a correção chegar lá.
