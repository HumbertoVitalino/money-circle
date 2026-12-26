# Pipeline de entrega — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `performance-design.md`, `reliability-design.md`, `security-design.md` e `observability-design.md` de U4;
- `bolt-plan.md` (B4: fecha a fatia 1 com o PR 2);
- o pipeline de U1 a U3;
- `team.md` (Way of Working, Testing Posture e Deployment);
- `.github/workflows/ci.yml`, `.github/workflows/deliver.yml`, `scripts/verify.mjs` e `e2e/homologacao/entrega.spec.ts`.

U4 fecha a fatia 1. Os dois fluxos mantêm a forma de hoje. Mudam três coisas:
- o `npm run verify` ganha os testes de U4 e uma etapa de Lighthouse do painel;
- o `deliver.yml` ganha o trabalho `semear`, que prepara a conta de teste fixa antes da conferência;
- a conferência de homologação passa a medir o painel com histórico.

## Caminho de U4

1. **Branch:** `feature/slice-1-core`, a mesma de U1 a U3. U4 é commitada nessa branch ao fim da unidade aprovada, em três commits:
   - os registros da intenção (`chore(aidlc)`);
   - o código e os testes (`feat(balance)`);
   - a operação (`docs(operacao)`).
2. **Ordem dentro de U4 (B4, Q4 A):** a migração, as funções e a porta do PersonalBalance vêm primeiro, com o teste de desempenho de NFR1.32. Só depois de ele passar entram as telas. Se ele passar de 1 s, a ordem de `performance-design.md` vale antes de qualquer tela: primeiro o pool com 3 conexões, depois o resumo guardado do ADR-012.
3. **CI (`ci.yml`, verificação `ci`):** roda em cada push do PR 2 da fatia 1, com `npm run db:start` e `npm run verify`. Entram aqui os testes de U4:
   - o patrimônio: gravação, faixa, mês de início imutável, concorrência da primeira gravação e o gatilho (NFR2.21, NFR3.31);
   - a marca das boas-vindas: uma vez só e sem UPDATE direto (NFR2.22);
   - a tabela de saídas: gravada na saída e na remoção, não na exclusão de conta, lida só pela própria pessoa, apagada com o organizador (Q1);
   - as funções restritas por papel e por não membro, as janelas com saída e volta, e as colunas devolvidas (NFR2.23 a NFR2.25, NFR2.28);
   - o catálogo: donos, `search_path`, `prosecdef`, privilégios de função, tabela e coluna, RLS forçada (NFR2.20 a NFR2.27);
   - a exclusão de conta na ordem do ADR-018, com falha forçada que desfaz tudo (NFR2.27, NFR3.33);
   - o domínio: soma em inteiros com `OVERFLOW`, maior resto em dois níveis por propriedade, situação, propagação do parcial e organizador deixado (NFR3.24 a NFR3.30);
   - a equivalência entre TypeScript e SQL e os dublês novos (NFR8.8);
   - o desempenho com o volume de Q1, com 36 e com 60 meses, e os planos com 1.000 organizadores de fundo (NFR1.32 a NFR1.39, NFR1.41, NFR1.42, NFR1.46);
   - os códigos do registrador e os campos novos (NFR7.17 a NFR7.20);
   - componentes: um bloco que falha não derruba os outros (NFR3.32);
   - ponta a ponta com o axe: aceite, boas-vindas com patrimônio ou "Fazer depois", painel, lista do mês, Pendências e o caso de Rafa e Ana (NFR9.1);
   - **a etapa nova do `verify`, "painel (Lighthouse)",** descrita abaixo (NFR1.40 (2)).
4. **Sem backup antes do merge em `develop`.** A migração só acrescenta, e a homologação não guarda dados de usuários. Na promoção final de `develop` para `main`, depois da fatia 4, vale a regra de `team.md`: o backup de produção do dia (`scripts/backup.sh`) antes do merge.
5. **Merge do PR 2 da fatia 1 em `develop`:** traz U2, U3 e U4 juntas. Você faz o merge, com merge commit, depois do CI verde. Isso dispara o `deliver.yml`, nesta ordem:
   - **migrar:** `supabase db push` aplica, em ordem, as migrações de U2, U3 e U4;
   - **semear** (novo, só em `develop`, em paralelo com publicar): prepara a conta de teste fixa (abaixo);
   - **publicar:** Vercel com `--environment=preview`;
   - **conferir:** os passos de hoje, com o ponta a ponta ajustado e o Lighthouse do painel com histórico.
6. **Conferência de homologação:** `e2e/homologacao/entrega.spec.ts` continua entrando com a conta fixa e registrando R$ 50,00 no Pessoal. Como a conta tem patrimônio (dado pelo `semear`), ela chega ao painel e não às boas-vindas. O teste passa a conferir também que o bloco do saldo aparece. O Lighthouse continua em `/inicio`, agora o painel, com o mesmo limite de 3.000 ms de LCP.
7. **Sua conferência manual da fatia 1 inteira** em homologação (B4), com duas contas suas num organizador compartilhado:
   - aceite e boas-vindas, uma vez com o patrimônio e outra com "Fazer depois";
   - o painel com o saldo, os gastos por organizador e por categoria, e a lista do mês com filtros;
   - as Pendências com um gasto "Só de [outra conta]" e uma Divisão em espera;
   - mudar um gasto de um mês passado e ver o saldo do mês e dos seguintes mudar;
   - sair do organizador e ver os meses até a saída continuarem no saldo.
8. **Produção:** nada vai para `main` antes do fim da fatia 4.

## A etapa nova do `verify`: "painel (Lighthouse)"

Fica em `scripts/verify.mjs`, depois de "ponta a ponta" e antes de "cobertura", e roda `node scripts/lighthouse-dashboard.mjs`:
1. monta no Supabase local uma pessoa de referência com o volume de Q1, pelo mesmo gerador SQL do teste de desempenho (`tests/integration/u4-balance/reference-volume.sql`);
2. entra com essa pessoa pela API de autenticação local e guarda o cookie de sessão só na memória do processo;
3. sobe `next start` sobre o build que o ponta a ponta já fez;
4. roda o Lighthouse com a mesma versão fixa do `deliver.yml` (`@lhci/cli@0.16.1`), perfil mobile, 4G simulado, só desempenho, mediana de 3;
5. falha o `verify` se o LCP passar de 3.000 ms, e para o `next start` em qualquer caso.

Ela usa só as chaves locais que o `npm run db:start` imprime, nunca uma chave de homologação ou produção. O `ci.yml` não muda: o tempo do trabalho cresce uns 3 minutos e continua dentro do limite de hoje.

## O trabalho novo do `deliver.yml`: `semear`

| Item | Escolha |
|---|---|
| Quando | Só em `develop`, depois de `migrar` (`needs: migrate`), em paralelo com `publicar`; `conferir` passa a esperar os dois (`needs: [publish, seed]`), com `if: ${{ !failure() && !cancelled() }}`, para continuar rodando em `main`, onde `semear` é pulado |
| Ambiente | `homologacao`, o mesmo de hoje; o trabalho recusa rodar quando a referência do projeto não é a de homologação, como a conferência de `migrar` |
| Acesso ao banco | A mesma URL do pooler em modo de sessão que `migrar` monta, com `SUPABASE_DB_PASSWORD` do ambiente. Só este trabalho e `migrar` recebem a senha; `conferir`, que roda Playwright e Lighthouse, continua sem ela |
| O que grava | `scripts/seed-dashboard-reference.mjs`, idempotente:<br>- acha a conta fixa pelo email de `E2E_TEST_EMAIL`;<br>- garante o patrimônio com início 36 meses antes do mês atual; se o início gravado for outro, apaga e recria a linha (só esta linha é gravada como `postgres`, porque a função do produto sempre usa o mês atual);<br>- garante os 3 organizadores compartilhados de nome fixo e completa os meses até cerca de 100 gastos por mês em cada um, com a sessão da conta fixa (`role authenticated` e o `sub` dela), para que a RLS e os gatilhos valham |
| Falha | Deixa o trabalho vermelho; `conferir` não roda, e `entrega-homologacao` fica vermelha |
| Tempo | Cerca de 1 minuto na primeira vez; segundos nas seguintes |

## Etapas e o que bloqueia

| Etapa | Bloqueia | Verificação |
|---|---|---|
| CI do PR 2 da fatia 1 (com o Lighthouse do `verify`) | Merge em `develop` | `ci` |
| Migrar, semear, publicar e conferir | Promoção para `main` | `entrega-homologacao` |
| Sua conferência manual da fatia 1 | Fim da fatia 1 e começo da fatia 2 | Sua aprovação |

## Volta atrás

- **Código:** Instant Rollback ou Promote da publicação anterior na Vercel. O código anterior ignora as tabelas, a coluna e as funções novas. A `app.end_membership` recriada continua gravando as saídas, o que é inofensivo para ele. Depois da volta, `/inicio` volta a ser a tela de início da primeira entrega, e a conferência de homologação mede essa tela.
- **Banco:** a migração não é revertida. Um defeito é corrigido com uma migração nova (`team.md`, Deployment). O patrimônio informado volta a aparecer quando U4 é publicada de novo.
- **Semente:** os dados da conta de teste fixa ficam em homologação; não precisam ser apagados numa volta atrás.
- `docs/operacao/volta-atras.md` ganha a seção "Saldo e painel (U4)" (NFR10.9).

## Segredos

Nenhum segredo novo. O `semear` usa os que o ambiente `homologacao` já tem (`SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN`) e a variável `E2E_TEST_EMAIL`. A etapa do `verify` usa só as chaves locais do Supabase do `npm run db:start`.
