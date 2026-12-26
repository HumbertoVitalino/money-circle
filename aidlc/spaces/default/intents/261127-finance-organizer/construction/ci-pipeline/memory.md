<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-04T12:52:52Z — o CI e a entrega já existiam desde a U1 e foram ampliados até a U7. A etapa não redesenhou nada: perguntou só o que ainda dependia da pessoa (proteção das branches, auditoria de dependências, quebras de linha, relatórios e a primeira execução) e ligou o que já estava desenhado ao GitHub de verdade.
- 2026-12-04T12:52:52Z — "proíbe push direto" virou: pull request obrigatório com zero aprovações (projeto solo), checks obrigatórios com a branch atualizada, `enforce_admins` ligado, sem force push e sem apagar a branch. Assim, nem a dona do repositório pula o CI.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-04T12:52:52Z — antes de tornar o repositório público (Q1, B), conferi o histórico. Os commits usam o email `noreply` do GitHub; não há arquivo `.env` nem chave real no histórico, só marcadores como `<token>`; e o email pessoal não aparece em nenhum arquivo rastreado.
- 2026-12-04T12:52:52Z — o commit deixou de fora `.claude/CLAUDE.md` e `.claude/settings.json` (mudanças da instalação do graphify, não desta etapa) e os três arquivos da pessoa (`scripts/seed-demo.mjs`, `Orçabeto.zip`, `.claude/settings.json.graphify-bak`).

- 2026-12-04T13:10:43Z — a 1ª execução do CI no GitHub (execução 47338213435) falhou em 3 testes de ponta a ponta que passam localmente. Unidade (1.024) e integração (457) passaram lá também. As duas causas eram corridas de tempo nos testes, não defeitos do produto: (1) as opções do seletor agora trazem o saldo da U5, e `toHaveText(["Pessoal"])` só passava quando conferia antes do saldo chegar; (2) o axe rodou logo depois da ação "Arquivar", com o `<title>` sendo reescrito pelo Next. Correção (tentativa 1 de 2): as opções conferem o nome no início do texto, e cada helper do axe espera um título não vazio antes de analisar. Nenhuma conferência ficou mais fraca. Os 20 testes afetados passaram localmente; commit `40d6282`, enviado ao pull request #1.

- 2026-12-04T13:25:00Z — a 2ª execução (47341173641) passou no `npm run verify` inteiro no GitHub (56/56 na ponta a ponta, 88,18% de linhas), mas o gitleaks apontou 8 achados `generic-api-key`. Conferi cada linha: todos são valores falsos de teste (senhas de pessoas do Supabase local, um segredo HMAC de teste, tokens PKCE inventados). Correção (tentativa 2 de 2 desta etapa): `.gitleaksignore` com as 8 impressões digitais exatas (commit:arquivo:regra:linha), não uma lista de permissão por arquivo ou regra, para qualquer achado novo continuar bloqueando. Commit `c49c5bd`.
- 2026-12-04T13:35:39Z — a 3ª execução (47343156590, commit `c49c5bd`) passou em todos os passos em 11 min 47 s: 1.024 de unidade, 457 de integração, 56 de ponta a ponta, 88,18% de linhas, gitleaks sem achados. O check `ci` do pull request #1 está verde; o merge fica com a pessoa.

## Tradeoffs
- 2026-12-04T13:25:00Z — ignorar por impressão digital, em vez de uma regra que libera todos os arquivos de teste, mantém a varredura tão rígida quanto antes. O custo é que um valor de teste novo, parecido com uma chave, vai falhar o CI e pedir uma revisão como esta.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-04T12:52:52Z — `main` exige `entrega-homologacao`, que só existe depois de uma entrega verde em homologação. Até o B1 criar os projetos Supabase e Vercel e os segredos, nenhum merge em `main` passa. É o comportamento desenhado em `cicd-pipeline.md`, não um bloqueio acidental.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-04T12:52:52Z — o merge do pull request #1 em `develop` dispara o `deliver.yml`, que vai falhar na primeira etapa enquanto o ambiente `homologacao` não tiver os segredos (B1). O merge é decisão sua; eu não faço merge.
