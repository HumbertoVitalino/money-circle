# Pipeline de entrega — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `performance-design.md`, `reliability-design.md`, `security-design.md`, `observability-design.md` e `logical-components.md` de U5 (`nfr-design/`), e `functional-spec.md` de U5;
- `bolt-plan.md` (B5: a fatia 2 inteira, no PR 3);
- o pipeline de U1 a U4 (`construction/u4-personal-balance/infrastructure-design/cicd-pipeline.md`);
- `team.md` (Way of Working, Testing Posture e Deployment);
- `.github/workflows/ci.yml`, `.github/workflows/deliver.yml`, `scripts/verify.mjs`, `scripts/seed-dashboard-reference.mjs`, `scripts/lighthouse-dashboard.mjs` e `e2e/homologacao/entrega.spec.ts`;
- `docs/operacao/volta-atras.md`, `liberacao.md`, `backup.md` e `ambientes.md`.

U5 é a fatia 2 inteira. Os dois fluxos mantêm a forma de hoje. Mudam três coisas:
- o `npm run verify` ganha os testes de U5, e a etapa de Lighthouse passa a medir também a fatura do dono e a da convidada;
- o `semear` do `deliver.yml` ganha o "Cartão (referência)" da conta de teste e passa adiante o identificador do cartão e o mês da fatura;
- o Lighthouse do `conferir` mede o painel e a fatura, e recusa uma medida que terminou fora da página pedida.

Não há variável de ambiente nem segredo novo (NFR5.5), e `ci.yml` não muda.

## Caminho de U5

1. **Branch:** `feature/slice-2-shared-cards`, criada a partir de `develop` depois do merge do PR 2 da fatia 1. A fatia 2 não traz a fatia fina, então entra em `develop` num pull request só, ao fim da fatia (`team.md`). U5 é commitada nessa branch ao fim da unidade aprovada, em commits separados:
   - os registros da intenção (`chore(aidlc)`);
   - o código, a migração e os testes (`feat(cards)`);
   - o fluxo de entrega, a semente e o Lighthouse (`ci(deliver)`);
   - a operação (`docs(operacao)`).
2. **Ordem dentro de U5 (B5, riscos C e D):**
   1. a migração, com o teste de migração sobre dados de U4 (NFR3.41) e os testes de U1 a U4 com o código anterior sobre o banco migrado (NFR10.10);
   2. as funções do Cards e o teste de integração de `app.card_invoice` logo depois dela, antes de qualquer tela: o que ela nunca devolve, a invariante do total e os papéis (dono, convidada ativa, convite pendente, compartilhamento encerrado e não membro);
   3. o teste de desempenho (NFR1.47 a NFR1.51, NFR1.54 a NFR1.56). Se a fatura com 600 compras passar de 1 s, a paginação de `scalability-design.md` entra antes das telas;
   4. as telas (R10, R11, R12, o bloco "Cartões", os convites em Pendências e o cartão no registro rápido), os componentes e o ponta a ponta;
   5. a semente, o Lighthouse e os documentos de operação.
3. **CI (`ci.yml`, verificação `ci`):** roda em cada push do PR 3, com `npm run db:start` e `npm run verify`. Entram aqui os testes de U5:
   - as tabelas novas: RLS forçada, políticas por papel e por não membro, privilégios de tabela e de coluna (NFR2.29, NFR2.30, NFR2.32, NFR2.33);
   - o catálogo de funções: dono `postgres`, `prosecdef`, `search_path = ''`, privilégios, e `private.month_split_core`, `private.split_cents_by_shares` e `private.card_eligible_guests` sem execução por `anon` e `authenticated`;
   - os gatilhos do cartão, inclusive os testes (g) a (j) de NFR2.34 (exclusão de conta do dono, marcas ligadas à mão, regeneração das parcelas);
   - `app.card_invoice`, a parte da convidada e as equivalências: `splitByShares` e `private.split_cents_by_shares`, a cota contra `share_cents` de U4, `app.invoice_month` contra `firstInstallmentMonth` em todos os dias de 2026 a 2028 (NFR3.34, NFR3.35, NFR8.10);
   - a idempotência, as corridas e os avisos acima do total (NFR3.36 a NFR3.38);
   - o fim automático na saída e na exclusão de conta, com falha forçada que desfaz tudo (NFR3.39, NFR3.40);
   - a migração das parcelas e de `counting_month`, com o tempo do lock gravado no relatório (NFR3.41);
   - os leitores de mês por `counting_month` e a equivalência do saldo de U4 com compras à vista no cartão (NFR9.2, NFR8.8);
   - os dublês em memória com o Cards e `countingMonth` (NFR8.11);
   - o desempenho e os planos sem `Seq Scan` (NFR1.47 a NFR1.51, NFR1.54 a NFR1.56);
   - o registrador: códigos, campos permitidos e nenhum valor ou nome (NFR7.22 a NFR7.25);
   - componentes: R12 e o bloco "Cartões" que falham sozinhos (NFR3.42);
   - ponta a ponta com o axe (`e2e/u5`): criar o cartão, convidar, aceitar em Pendências, lançar à vista e parcelado no cartão, abrir a fatura dos dois lados, registrar pagamento e repasse;
   - **a etapa de Lighthouse do `verify`**, com a fatura (abaixo).
4. **Sem backup obrigatório antes do merge em `develop`.** A migração não muda o valor de nenhuma coluna que já existe: só cria tabelas e preenche colunas novas. Se quiser uma cópia mesmo assim, o procedimento "Backup da homologação" de `backup.md` serve. Na promoção final de `develop` para `main`, depois da fatia 4, vale a regra de `team.md`: o backup de produção do dia (`scripts/backup.sh`) antes do merge, porque o PR traz migração.
5. **Merge do PR 3 em `develop`:** você faz o merge, com merge commit, depois do CI verde. Isso dispara o `deliver.yml`, nesta ordem:
   - **migrar:** projeto ativo, conferência do Auth e `supabase db push`, que aplica `<timestamp>_u5_shared_cards.sql` numa transação. Se falhar, nada é publicado e o código anterior continua no ar sobre o banco de antes;
   - **semear** (só em `develop`, em paralelo com publicar): completa a conta de teste com o cartão de referência (abaixo);
   - **publicar:** Vercel com `--environment=preview` e o alias de `APP_ORIGIN`;
   - **conferir:** os passos de hoje, com o Lighthouse do painel e da fatura.
6. **Conferência de homologação:** `e2e/homologacao/entrega.spec.ts` continua entrando com a conta fixa e registrando R$ 50,00 no Pessoal. Como a conta agora tem um cartão, o registro rápido precisa abrir sem cartão escolhido, para que o gasto do teste continue fora da fatura. O teste não muda de forma: ele continua gravando o cookie de sessão que o Lighthouse usa.
7. **Sua conferência manual em homologação** (a demonstração de B5), com duas contas suas num organizador compartilhado:
   - o dono cria o cartão e convida; a convidada aceita em Pendências;
   - as duas pessoas lançam compras, à vista e parceladas, em organizadores diferentes e no Pessoal;
   - cada uma abre a fatura e vê os próprios itens e uma linha somada do que não pode ver;
   - o dono registra o pagamento e a convidada o repasse, e o saldo do painel não muda;
   - uma compra à vista depois do fechamento conta no saldo do mês seguinte;
   - a convidada sai do organizador comum, e o compartilhamento termina sozinho.
8. **Produção:** nada vai para `main` antes do fim da fatia 4 (Ideação D-07, D-21). Produção recebe a migração de U5 junto com as das outras fatias, sobre um banco sem dados.

## Estratégia de publicação

Não há canary nem blue-green. A Vercel publica uma versão nova inteira e troca o endereço para ela de uma vez: em homologação, pelo `vercel alias set` de `APP_ORIGIN`; em produção, pelos domínios de produção. A volta é trocar de novo para a publicação anterior. A condição de parada é a conferência: um passo vermelho do `conferir` deixa `entrega-homologacao` vermelha, e você escolhe entre corrigir para a frente ou voltar o código (abaixo).

A migração roda antes da publicação e precisa funcionar com o código anterior (`infrastructure-specification.md`, "Compatibilidade com o código da publicação anterior"). Durante os minutos entre `migrar` e `publicar`, e depois de uma volta atrás, o código anterior roda sobre o banco novo sem erro.

## Mudanças no `npm run verify`

A etapa "painel (Lighthouse)" de `scripts/verify.mjs` passa a se chamar "painel e fatura (Lighthouse)", no mesmo lugar (depois de "ponta a ponta", antes de "cobertura"). `scripts/lighthouse-dashboard.mjs` passa a receber a lista de páginas a medir:
1. monta o volume de referência de U4 e, por cima, o de U5, pelo mesmo gerador SQL do teste de desempenho de U5 (`tests/integration/u5-cards/reference-volume.sql`): um cartão da pessoa de referência com fechamento no dia 25 e até 300 compras no mês medido, nos organizadores compartilhados e no Pessoal, e uma segunda conta local, membro dos organizadores compartilhados, convidada ativa do cartão;
2. entra com as duas contas pela tela `/entrar` e guarda os dois cookies só na memória do processo;
3. roda o Lighthouse (`@lhci/cli@0.16.1`, perfil mobile, 4G simulado, só desempenho, mediana de 3) em `/painel` e na fatura do dono (cookie do dono), e na mesma fatura com o cookie da convidada;
4. falha se alguma mediana de LCP passar de 3.000 ms, ou se alguma medida terminou fora da página pedida, e para o `next start` em qualquer caso.

Ela continua usando só as chaves locais do `npm run db:start`. O tempo do trabalho de CI cresce cerca de 2 minutos (duas páginas a mais, 3 medidas cada) e continua dentro dos 45 minutos de `timeout-minutes`.

## Mudanças no `deliver.yml`

### `semear`: o cartão de referência

| Item | Escolha |
|---|---|
| Onde | Um passo novo de `scripts/seed-dashboard-reference.mjs`, depois do preenchimento dos organizadores, na mesma execução e com as mesmas conferências de hoje (projeto de homologação, URL do pooler em modo de sessão, `add-mask`) |
| Cartão | Garante o "Cartão (referência)" da conta fixa, com fechamento no dia 25 e não arquivado. Cria ou restaura com a sessão da conta (`role authenticated` e o `sub` dela), pelas políticas do dono |
| Mês medido | A fatura que contém ontem, no fuso `America/Sao_Paulo`, calculada pelo próprio `app.invoice_month(ontem, 25)`. Em todos os dias menos o dia seguinte ao fechamento, é a fatura atual; no dia 26 é a fatura que fechou ontem, a última com dias antes de hoje. Assim a semente nunca grava compra com a data de hoje, e o gasto que o ponta a ponta registra continua no topo das listas |
| Compras | Completa até cerca de 50 compras à vista no cartão com aquele mês da fatura, distribuídas pelos 3 organizadores de referência e pelo Pessoal da conta, em dias da fatura até ontem (escolhidos por `app.invoice_month(dia, 25) = mês`, sem repetir a regra do mês no script). Grava com a sessão da conta, então o gatilho do cartão confere o uso e grava o fechamento e o mês. Depois, confere que as compras gravadas têm aquele `invoice_month`; senão, falha |
| Saída | Escreve `card_id` e `invoice_month` em `$GITHUB_OUTPUT`. O trabalho declara `outputs` com os dois, para o `conferir` montar a URL da fatura. Nenhum dos dois é segredo: são da conta de teste de homologação |
| Falha | Deixa o trabalho vermelho e marca `entrega-homologacao` como falha, como hoje; o `conferir` não roda |
| Tempo | Segundos a mais |

### `conferir`: o Lighthouse do painel e da fatura

O passo "Lighthouse of the panel" passa a medir as duas páginas numa coleta só, com o mesmo cookie que o ponta a ponta gravou. A asserção de LCP de 3.000 ms pela mediana vale para cada URL. Antes da asserção, uma conferência curta lê os `lhr-*.json` de `.lighthouseci/` e falha se alguma medida terminou fora da página pedida (por exemplo, numa volta para `/entrar`), como o script do `verify` já faz para o painel. Esboço:

```bash
invoice="$APP_URL/cartoes/$CARD_ID/fatura?<mês>=$INVOICE_MONTH"   # o parâmetro de mês de R12
npx --yes "$LHCI_CLI" collect --url="$APP_URL/painel" --url="$invoice" --numberOfRuns=3 \
  --settings.extraHeaders="$headers" --settings.onlyCategories=performance
node scripts/lighthouse-landed.mjs /painel "/cartoes/$CARD_ID/fatura"   # medida fora da página: falha
npx --yes "$LHCI_CLI" assert \
  --assertions.largest-contentful-paint='["error",{"maxNumericValue":3000,"aggregationMethod":"median"}]'
```

`CARD_ID` e `INVOICE_MONTH` vêm de `needs.seed.outputs`. O passo continua só em `develop`; em `main`, `semear` é pulado e o passo também. O nome do passo e a descrição do status passam a citar a fatura.

## Etapas e o que bloqueia

| Etapa | Bloqueia | Verificação |
|---|---|---|
| CI do PR 3 (testes de U5, migração, desempenho e Lighthouse do painel e da fatura) | Merge em `develop` | `ci` |
| Migrar, semear, publicar e conferir (com o LCP da fatura) | Promoção para `main` | `entrega-homologacao` |
| Sua conferência manual da fatia 2 | Fim de B5 e começo da fatia 3 | Sua aprovação |
| Backup de produção do dia, conferência de compartilhamentos zerada em homologação e lista de `liberacao.md` | Merge de `develop` em `main`, depois da fatia 4 | O modelo de pull request e você |

## Volta atrás

| Mudança | Como voltar | Depois |
|---|---|---|
| Código de U5 (Vercel) | Instant Rollback (produção) ou Promote da publicação anterior (homologação), como em `volta-atras.md`. Conferir `/api/saude` e entrar | Rodar o passo SQL dos resumos (abaixo). Abrir o pull request de correção para `develop` |
| Migração de U5 | Não é revertida. Nada de apagar tabelas, colunas, funções, políticas ou gatilhos à mão: o código anterior depende do gatilho do cartão para preencher `counting_month` | Uma migração nova corrige, compatível com o código atual e o anterior, pelo fluxo normal |
| Semente do cartão | Nada a desfazer: os dados ficam na conta de teste de homologação, e a semente é idempotente | Se falhar, corrigir e rodar o fluxo de novo (Actions → deliver → Re-run) |
| Lighthouse da fatura e etapa do `verify` | São código: voltam por pull request, como qualquer mudança. A saída de emergência do `deliver.yml` só pula a conferência do Auth, não a do Lighthouse | — |
| Registrador e documentos | Vão e voltam com o código | — |

**O que muda para as pessoas enquanto o código anterior está no ar:**
- as compras à vista no cartão aparecem nas listas do mês da data, sem o cartão, enquanto as somas do banco (Divisão e saldo) as contam no mês da fatura;
- a convidada não vê os cartões compartilhados nem as faturas; os dados ficam guardados;
- uma saída de organizador não encerra os compartilhamentos;
- quem é ou foi convidada em algum `card_share`, ou lançou um repasse, não consegue excluir a conta: a exclusão falha inteira e volta a funcionar quando U5 é publicada de novo.

Por isso a volta atrás deve ser curta.

**Passo SQL dos resumos (NFR10.11).** Rode como o dono do banco, numa transação só, logo depois de voltar o código e de novo logo depois de publicar U5 outra vez. Ele segue o procedimento "Apagar o resumo guardado de uma pessoa" de `volta-atras.md`, para as pessoas de organizadores com compra cujo mês da fatura difere do mês da data:

```sql
begin;
create temp table u5_people on commit drop as
  select distinct x.person_id from app.transaction t
  join (select organizer_id, person_id from app.membership where person_id is not null
        union select organizer_id, person_id from app.membership_exit) x
    on x.organizer_id = t.organizer_id
  where t.counting_month <> date_trunc('month', t.occurred_on)::date;
delete from app.balance_month_summary s using u5_people p where s.person_id = p.person_id;
insert into app.balance_dirty_log (person_id, from_month) select person_id, null from u5_people;
commit;
```

Nada se perde: a próxima abertura do painel de cada uma calcula tudo de novo e grava o resumo.

**Compartilhamentos depois de publicar U5 de novo.** Rode a conferência de compartilhamentos de `monitoring-design.md`. Se ela achar algum, uma migração nova de correção, rodando como `postgres` pelo `supabase db push`, leva os `active` a `ended` (`no-shared-organizer`, `ended_at = now()`) e os `invited` a `cancelled`, como faria o fim automático. A conferência precisa dar zero em homologação antes da promoção para `main`.

`docs/operacao/volta-atras.md` ganha a seção "Cartões compartilhados (U5)" com esta tabela, os efeitos, o passo SQL e a correção dos compartilhamentos (NFR10.11).

## Segredos

Nenhum segredo novo (NFR5.5). O `semear` usa os que o ambiente `homologacao` já tem (`SUPABASE_DB_PASSWORD`, a referência do projeto e o host do pooler) e a variável `E2E_TEST_EMAIL`. Só `migrar` e `semear` recebem a senha do banco; o `conferir`, que roda Playwright e Lighthouse, continua sem ela e recebe só o identificador do cartão e o mês. A etapa do `verify` usa só as chaves locais do `npm run db:start`. A lista de variáveis privadas que o CI procura no pacote do navegador não muda.

## Documentos de operação que mudam

| Documento | Mudança |
|---|---|
| `docs/operacao/observabilidade.md` | Seção de U5: códigos, campos, consultas, `card.update` no lugar de `card.rename` (`monitoring-design.md`) |
| `docs/operacao/volta-atras.md` | Seção "Cartões compartilhados (U5)" (acima) |
| `docs/operacao/liberacao.md` | Em "Homologação conferida": a demonstração de B5 feita, o LCP da fatura verde e a conferência de compartilhamentos zerada |
| `docs/operacao/ambientes.md` | Seção 5 (conta de teste): o "Cartão (referência)" criado pela semente. Seção 3: nenhuma variável nova |
| `docs/operacao/backup.md` | Sem mudança: as tabelas novas entram no backup de hoje |
