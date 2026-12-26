# Componentes lógicos — U7 (VR/VA e textos legais)

**Entradas:** os cinco desenhos desta pasta, `tech-stack-decisions.md` de U7 e o catálogo de componentes (`components.md`: Benefits, Ledger, PersonalBalance, Account e WebApp).

| Componente | Onde | Responsabilidade | Domínio de falha | Raio de impacto |
|---|---|---|---|---|
| Benefits (domínio e casos de uso) | `src/benefits/domain/`, `src/benefits/application/` | Regras de nome, tipo, recarga, datas, arquivamento e tradução de erros | Processo da função Vercel | Só as telas de VR/VA |
| Benefits (repositório) | `src/benefits/infrastructure/benefit-repository.ts` | Leituras pela RLS, recargas idempotentes e chamadas às funções restritas | Conexão com o Postgres | R14 e o bloco do painel |
| `BenefitsPortV1` | `src/benefits/contracts/benefits-port.v1.ts` | Porta do módulo, usada pelo Ledger (`isMyActiveBenefit`), pela WebApp e pelo painel | — | — |
| Tabelas `app.benefit` e `app.benefit_recharge` | Supabase `sa-east-1` | Dados da pessoa, com RLS forçada | Banco do ambiente | Benefícios da pessoa |
| Funções `app.archive_benefit`, `app.restore_benefit`, `app.my_benefit_balances`, `app.my_benefit_usage` | Banco | Arquivar soltando as séries; ler o saldo e o uso | Banco | Um benefício por vez |
| Gatilho `app.check_paid_with_benefit` | Banco, em `app.transaction` e `app.recurring_series` | Recusar um Pago com que não vale | Transação do gasto | Só o gasto recusado |
| `app.delete_my_benefits_on_account_deletion` | Banco, chamada pelo registro de eventos | Exclusão na ordem do ADR-018 | Transação da exclusão | A exclusão inteira volta atrás |
| Ledger (mudança) | `src/ledger/` | Gravar e ler `paidWithBenefit`, com o mascaramento; a edição com UPDATE só das colunas que mudaram; `getBenefitUsage` pela leitura restrita | Processo | Lista do organizador, R6 e a edição |
| PersonalBalance (mudança) | `src/personal-balance/domain/` e `app.my_share_inputs` | Contar zero o gasto pago com benefício | Processo e banco | Painel e saldo |
| Account (mudança) | `src/account/legal/`, `src/proxy.ts` | Política `2026-12-v2` e `/vr-va` protegida | Processo | Todas as rotas protegidas pedem o aceite novo uma vez |
| WebApp: R14, o `PaidWithField` e o bloco do painel | `src/app/(app)/vr-va/`, o formulário de gasto e um bloco em `src/app/(app)/painel/` | Telas e ações do servidor | Processo, com `BlockErrorBoundary` | Só o bloco ou a tela |
| Dublês | `src/testing/in-memory.ts` | Comportamento igual ao do banco nos testes de unidade | Testes | — |

**Recursos compartilhados:**
- o mesmo banco e as mesmas funções da Vercel do resto do produto;
- `app.transaction` e `app.recurring_series`, onde Benefits só lê, dentro das funções restritas. A exceção é `app.archive_benefit`, que solta a marca das séries da própria pessoa.

**Isolamento:** os outros módulos só falam com Benefits pela porta. O Ledger lê o tipo do benefício pelo `left join` sob a RLS de Benefits, que só devolve a linha à dona.

```mermaid
flowchart LR
  R14[R14 VR/VA] --> SA[Ações do servidor]
  Painel[Bloco do painel] --> BP[BenefitsPortV1]
  Gasto[Formulário de gasto: PaidWithField] --> LG[Ledger]
  SA --> BP
  LG --> BP
  BP --> DB[(app.benefit / app.benefit_recharge)]
  BP --> FN[app.archive_benefit / app.my_benefit_*]
  LG --> TX[(app.transaction / app.recurring_series)]
  TX --> TG[app.check_paid_with_benefit]
  FN --> TX
  PB[PersonalBalance] --> MS[app.my_share_inputs sem gastos com benefício]
  Exclusao[AccountDeleted] --> DEL[app.delete_my_benefits_on_account_deletion]
```

Texto alternativo:
- R14 chama as ações do servidor, e elas usam a porta de Benefits; o bloco do painel também usa a porta.
- O formulário de gasto usa o Ledger, que confere o benefício pela porta e grava a marca no gasto ou na série.
- O gatilho do banco confere cada marca gravada.
- As funções de Benefits leem os gastos para o saldo e o uso, e o arquivamento solta a marca das séries.
- O saldo da pessoa (PersonalBalance) não conta os gastos pagos com benefício.
- A exclusão de conta chama a função de exclusão de Benefits.
