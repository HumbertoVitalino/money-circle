# Pipeline de entrega — U7 (VR/VA e textos legais)

**Entradas:**
- os desenhos de U7 em `nfr-design/`:
  - `performance-design.md`;
  - `reliability-design.md`;
  - `security-design.md`;
  - `observability-design.md`;
  - `logical-components.md`;
- `functional-spec.md` de U7;
- `bolt-plan.md`: B7 é a fatia 4 inteira, no PR 5, e depois vem a promoção para produção;
- o pipeline de U6: `construction/u6-savings/infrastructure-design/cicd-pipeline.md`;
- `team.md`: Way of Working, Testing Posture e Deployment;
- os arquivos do pipeline e da operação:
  - `.github/workflows/ci.yml` e `.github/workflows/deliver.yml`;
  - `scripts/verify.mjs`, `scripts/seed-dashboard-reference.mjs` e `scripts/lighthouse-dashboard.mjs`;
  - `e2e/homologacao/entrega.spec.ts`;
  - `docs/operacao/volta-atras.md` e `docs/operacao/liberacao.md`.

U7 é a fatia 4 inteira. Os dois fluxos mantêm a forma de hoje. Não há variável de ambiente nem segredo novo (NFR5.7), e `ci.yml` não muda.

Mudam quatro coisas:
- o `npm run verify` ganha os testes de U7;
- o `semear` do `deliver.yml` registra, de forma idempotente, o aceite das versões atuais dos textos pela conta de teste, e cria o VR dela com uma recarga, para o bloco "VR/VA" do painel ter dados no Lighthouse (NFR10.16). O VR é criado só quando a conta não tem um ativo, e a recarga usa uma chave de idempotência fixa (`seed-reference-vr-recharge`), então rodar o `semear` de novo não acrescenta nada;
- a conferência ponta a ponta de homologação abre `/vr-va` e confere o bloco do painel;
- `docs/operacao/liberacao.md` ganha as linhas da fatia 4 e da promoção das quatro fatias, sob o título "Intenção 261206, U7: VR/VA", para não se confundir com as seções de U7 da intenção anterior.

## Caminho de U7

1. **Branch:** `feature/slice-4-benefits`. Ela foi aberta a partir da ponta de U6 (`aff3e34`), e o PR 4 (fatia 3, #13) já entrou em `develop`. Antes do código, ela recebe `origin/develop` por um merge commit, sem rebase, para partir do `develop` atual. U7 mexe no painel, no registro de eventos e nos dublês, que U6 também mudou.
   - A fatia 4 não traz a fatia fina, então entra em `develop` num pull request só (PR 5), ao fim da fatia (`team.md`).
   - U7 é commitada ao fim da unidade aprovada, em commits separados:
     - os registros da intenção (`chore(aidlc)`);
     - o código, a migração e os testes (`feat(benefits)`);
     - os textos legais (`feat(account)`);
     - a semente e o ponta a ponta de homologação (`ci(deliver)`);
     - a operação (`docs(operacao)`).
2. **Ordem dentro de U7:**
   1. **A migração.** Vem com o teste de catálogo de RLS (`tests/integration/u1/rls.test.ts`, NFR2.53) e com os testes de U1 a U6 sobre o banco migrado (NFR10.14).
   2. **O gatilho e as funções restritas, com os testes de integração.** Vêm antes de qualquer tela e cobrem:
      - os seis casos do gatilho;
      - quem pode mudar a marca;
      - o `split_mode`;
      - o arquivamento junto com a geração do mês;
      - a idempotência da recarga;
      - o organizador deixado;
      - a exclusão de conta na ordem certa.
   3. **O domínio de Benefits, o Ledger e o PersonalBalance**, com os números das histórias (AC6.2.1, AC6.2.2) e os testes de equivalência.
   4. **As telas** (R14, o `PaidWithField` e o bloco do painel), os componentes e o ponta a ponta com axe.
   5. **Os textos legais:** a política `2026-12-v2`, o `proxy` e o ponta a ponta de "Antes de continuar".
   6. **A semente, a conferência de homologação e os documentos de operação.**
3. **CI** (`ci.yml`, verificação `ci`): roda em cada push do PR 5, com `npm run db:start` e `npm run verify`. Entram aqui os testes de U7:
   - as tabelas novas: RLS forçada, privilégios de tabela e de coluna, CHECKs e índices únicos (NFR2.44, NFR2.45, NFR2.53);
   - o catálogo de funções: dono `postgres`, `prosecdef`, `search_path = ''` e sem execução por `anon` (NFR2.46 a NFR2.49);
   - o gatilho do Pago com e o mascaramento para outro membro (NFR2.46, NFR2.50);
   - as leituras, o teste de plano e o de desempenho (NFR1.65, NFR1.66);
   - a concorrência e a idempotência (NFR3.51, NFR3.52);
   - a exclusão de conta e o teste de ordem (NFR3.55);
   - os testes de contrato da `BenefitsPortV1` contra os dublês e contra o banco (NFR8.12a);
   - o registrador (NFR7.30 a NFR7.32);
   - o ponta a ponta de R14 com axe e o de desempenho (NFR6.9, NFR1.69);
   - o teste de unidade que compara as versões da semente com o catálogo (NFR10.16);
   - a cobertura de linhas de pelo menos 80%.
4. **Merge do PR 5 em `develop`:** é feito por você, com o CI verde.
5. **Entrega de homologação** (`deliver.yml`, verificação `entrega-homologacao`), nas suas três partes:
   - **migrar:** `supabase db push` aplica a migração de U7;
   - **publicar:** a Vercel pela CLI, com `--environment` explícito;
   - **conferir:**
     - a saúde;
     - o `semear`, com o aceite das versões atuais e o VR da conta de teste;
     - o ponta a ponta de homologação: abre o painel, confere o bloco "VR/VA" e abre `/vr-va`;
     - o Lighthouse do painel e da fatura.

   Uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção.
6. **Produção:** depois do PR 5, um pull request de `develop` em `main` leva as quatro fatias juntas (`team.md`, Deployment). Antes dele, você confere a lista de `docs/operacao/liberacao.md`, que ganha:
   - as migrações de U1 a U7 aplicadas em homologação;
   - o backup de produção do dia, porque o pull request traz migração;
   - **a revisão do texto da política `2026-12-v2`**, uma decisão do desenho funcional (Q8) que fica com você;
   - os preparativos de produção do `bolt-plan`: a revisão jurídica e a tela de consentimento do Google.

## Etapa e o que ela bloqueia

| Etapa | Onde | Bloqueia |
|---|---|---|
| Tipos, lint e formatação | `ci` | Merge do PR 5 |
| Unidade e integração com cobertura | `ci` | Merge do PR 5 |
| Ponta a ponta (com axe) e Lighthouse | `ci` | Merge do PR 5 |
| Migrar, publicar e conferir | `entrega-homologacao` | Promoção para `main` |
| Lista de `liberacao.md`, com a revisão do texto legal | Você, no pull request de `develop` em `main` | Produção |

## Volta atrás

- **Código:** volta pela Vercel (Instant Rollback ou Promote da publicação anterior).
- **Resumos guardados:** depois de voltar o código, o passo da seção "Intenção 261206, U7: VR/VA" de `docs/operacao/volta-atras.md` apaga os resumos guardados das pessoas que têm gastos pagos com benefício (NFR10.15). Assim, o código anterior recalcula o saldo, agora contando esses gastos como Só minha.
- **Tabelas e colunas:** ficam no banco sem uso. A migração só acrescentou, então nada precisa ser desfeito, e a correção vem por uma migração nova (`team.md`).
- **Textos legais:** o aceite da `2026-12-v2` continua guardado, e o catálogo anterior volta a pedir só a `2026-12-v1`, que todos já aceitaram.

## Segredos

Nenhum segredo novo. A semente usa os segredos que o `semear` já tem: a conta de teste fixa e a chave de serviço da homologação, guardadas no GitHub.
