# Pipeline de entrega — U6 (caixinhas)

**Entradas:**
- os desenhos de U6 em `nfr-design/`:
  - `performance-design.md`;
  - `reliability-design.md`;
  - `security-design.md`;
  - `observability-design.md`;
  - `logical-components.md`;
- `functional-spec.md` de U6;
- `bolt-plan.md`: B6 é a fatia 3 inteira, no PR 4;
- o pipeline de U5: `construction/u5-shared-cards/infrastructure-design/cicd-pipeline.md`;
- `team.md`: Way of Working, Testing Posture e Deployment;
- os arquivos do pipeline e da operação:
  - `.github/workflows/ci.yml` e `.github/workflows/deliver.yml`;
  - `scripts/verify.mjs`, `scripts/seed-dashboard-reference.mjs` e `scripts/lighthouse-dashboard.mjs`;
  - `e2e/homologacao/entrega.spec.ts`;
  - `docs/operacao/volta-atras.md` e `docs/operacao/liberacao.md`.

U6 é a fatia 3 inteira. Os dois fluxos mantêm a forma de hoje. Não há variável de ambiente nem segredo novo (NFR5.6), e `ci.yml` não muda.

Mudam três coisas:
- o `npm run verify` ganha os testes de U6;
- o `semear` do `deliver.yml` ganha, de forma idempotente, duas caixinhas da conta de teste, para o bloco "Investimentos" do painel ter dados no Lighthouse;
- a conferência ponta a ponta de homologação abre a tela Investimentos e confere o bloco do painel.

## Caminho de U6

1. **Branch:** `feature/slice-3-savings`. Ela é recriada a partir de `develop` depois do merge do PR 3 (fatia 2) e do pull request do pacote de usabilidade (#12), porque U6 mexe no painel, que o pacote também muda.
   - A fatia 3 não traz a fatia fina, então entra em `develop` num pull request só (PR 4), ao fim da fatia (`team.md`).
   - U6 é commitada ao fim da unidade aprovada, em commits separados:
     - os registros da intenção (`chore(aidlc)`);
     - o código, a migração e os testes (`feat(savings)`);
     - a semente e o ponta a ponta de homologação (`ci(deliver)`);
     - a operação (`docs(operacao)`).
2. **Ordem dentro de U6:**
   1. **A migração.** Vem com o teste de catálogo e com os testes de U1 a U5 sobre o banco migrado (NFR10.12).
   2. **As funções restritas e os testes de integração delas.** Vêm antes de qualquer tela e cobrem:
      - a trava;
      - a idempotência, com a corrida da mesma chave e o código 23505 tratado;
      - a corrida de resgates;
      - o teto de caixinhas com INSERTs ao mesmo tempo;
      - a falha forçada;
      - a exclusão de conta na ordem certa e sem marca nova.
   3. **O domínio de Savings e o PersonalBalance**, com os números das histórias (NFR3.43).
   4. **As telas** (R13, o bloco do painel e as frases do patrimônio), os componentes e o ponta a ponta com axe.
   5. **A semente, a conferência de homologação e os documentos de operação.**
3. **CI** (`ci.yml`, verificação `ci`): roda em cada push do PR 4, com `npm run db:start` e `npm run verify`. Entram aqui os testes de U6:
   - as tabelas novas: RLS forçada, privilégios de tabela e de coluna, CHECKs e índices únicos (NFR2.39, NFR2.40);
   - o catálogo de funções: dono `postgres`, `prosecdef`, `search_path = ''`, sem execução por `anon` (NFR2.41, NFR2.42);
   - a soma por mês e o teste de plano (NFR1.58, NFR1.60);
   - a atomicidade, a concorrência e a idempotência (NFR3.44 a NFR3.46);
   - a exclusão de conta e o teste de ordem (NFR3.47);
   - os testes de contrato da `SavingsPortV1` contra os dublês e contra o banco (NFR8.12);
   - o registrador (NFR7.27, NFR7.28);
   - o ponta a ponta de R13 com axe e o de desempenho (NFR6.8, NFR1.61);
   - a cobertura de linhas de pelo menos 80%.
4. **Merge do PR 4 em `develop`:** é feito por você, com o CI verde.
5. **Entrega de homologação** (`deliver.yml`, verificação `entrega-homologacao`), nas suas três partes:
   - **migrar:** `supabase db push` aplica a migração de U6;
   - **publicar:** a Vercel pela CLI, com `--environment` explícito;
   - **conferir:** saúde, `semear` com as duas caixinhas da conta de teste, o ponta a ponta de homologação (abre o painel, confere o bloco "Investimentos" e abre R13) e o Lighthouse do painel e da fatura.

   Uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção.
6. **Produção:** nada vai para produção antes do fim da fatia 4 (`team.md`, Deployment). A promoção de `develop` para `main` leva as quatro fatias juntas, depois de você conferir a lista de `docs/operacao/liberacao.md`, que ganha a linha de U6: a migração de U6 aplicada e o backup de produção do dia.

## Etapa e o que ela bloqueia

| Etapa | Onde | Bloqueia |
|---|---|---|
| Tipos, lint e formatação | `ci` | Merge do PR 4 |
| Unidade e integração com cobertura | `ci` | Merge do PR 4 |
| Ponta a ponta (com axe) e Lighthouse | `ci` | Merge do PR 4 |
| Migrar, publicar e conferir | `entrega-homologacao` | Promoção para `main` |

## Volta atrás

- **Código:** volta pela Vercel (Instant Rollback ou Promote da publicação anterior).
- **Resumos guardados:** depois de voltar o código, o passo da seção U6 de `docs/operacao/volta-atras.md` apaga os resumos guardados das pessoas que têm movimentos (NFR10.13). Assim, o código anterior recalcula o saldo sem eles.
- **Tabelas:** ficam no banco sem uso. A migração só acrescentou, então nada precisa ser desfeito, e a correção vem por uma migração nova (`team.md`).

## Segredos

Nenhum segredo novo. A semente usa os segredos que o `semear` já tem (a conta de teste fixa e a chave de serviço da homologação, guardadas no GitHub).
