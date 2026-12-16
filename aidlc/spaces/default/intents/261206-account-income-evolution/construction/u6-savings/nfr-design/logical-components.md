# Componentes lógicos — U6 (caixinhas)

**Entradas:** os cinco desenhos desta pasta, `tech-stack-decisions.md` de U6 e o catálogo de componentes (`components.md`: Savings, PersonalBalance, Account e WebApp).

| Componente | Onde | Responsabilidade | Domínio de falha | Raio de impacto |
|---|---|---|---|---|
| Savings (domínio e casos de uso) | `src/savings/domain/`, `src/savings/application/` | Regras de nome, valor, datas, arquivamento e tradução de erros | Processo da função Vercel | Só as telas de caixinhas |
| Savings (repositório) | `src/savings/infrastructure/savings-repository.ts` | Leituras pela RLS e chamadas às funções restritas | Conexão com o Postgres | R13 e o bloco do painel |
| `SavingsPortV1` | `src/savings/contracts/savings-port.v1.ts` | Porta do módulo, usada pelo PersonalBalance e pela WebApp | — | — |
| Tabelas `app.savings_box` e `app.savings_movement` | Supabase `sa-east-1` | Dados da pessoa, com RLS forçada | Banco do ambiente | Caixinhas e saldo da pessoa |
| Funções `app.savings_invest`, `app.savings_redeem`, `app.delete_savings_movement` | Banco | Gravação atômica com trava e invalidação | Banco | Uma caixinha por vez |
| `app.delete_my_savings_on_account_deletion` | Banco, chamada pelo registro de eventos | Exclusão na ordem do ADR-018 | Transação da exclusão | A exclusão inteira volta atrás |
| PersonalBalance (mudança) | `src/personal-balance/` | Usar aplicações e resgates no saldo e somar as caixinhas no patrimônio | Processo | Painel e R13 |
| WebApp: R13 e o bloco do painel | `src/app/(app)/investimentos/`, bloco em `src/app/(app)/painel/` | Telas e ações do servidor | Processo, com `BlockErrorBoundary` | Só o bloco ou a tela |
| Dublês | `src/testing/in-memory.ts` | Comportamento igual ao do banco nos testes de unidade | Testes | — |

**Recursos compartilhados:**
- o mesmo banco e as mesmas funções da Vercel do resto do produto;
- `app.balance_dirty_log` e o resumo guardado de U4, onde Savings só acrescenta marcas pela função de U4.

**Isolamento:** Savings não lê tabela de outro módulo, exceto `app.starting_wealth` dentro das funções restritas, só para achar o mês de início da própria pessoa. Os outros módulos só falam com Savings pela porta.

```mermaid
flowchart LR
  R13[R13 Investimentos] --> SA[Ações do servidor]
  Painel[Bloco do painel] --> PB[PersonalBalance]
  SA --> SP[SavingsPortV1]
  PB --> SP
  SP --> DB[(app.savings_box / app.savings_movement)]
  SP --> FN[app.savings_* funções]
  FN --> INV[private.invalidate_balance]
  Exclusao[AccountDeleted] --> DEL[app.delete_my_savings_on_account_deletion]
```

Texto alternativo:
- R13 chama as ações do servidor, e elas usam a porta de Savings.
- O bloco do painel usa o PersonalBalance, que também usa a porta.
- A porta lê as tabelas e chama as funções restritas, e as funções invalidam o saldo.
- A exclusão de conta chama a função de exclusão de Savings.
