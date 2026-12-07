# Componentes lógicos — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** os documentos de desenho desta etapa, `functional-spec.md` de U1, `components.md` (ADR-016 a ADR-018) e `contract-summary` (contratos 1, 2, 10, 11 e 16).

U1 não cria serviço nem infraestrutura nova. Tudo roda no mesmo aplicativo Next.js da Vercel (`gru1`) e no mesmo banco do Supabase (`sa-east-1`) de cada ambiente.

## Inventário

| Componente | Onde | O que muda em U1 | Domínio de falha |
|---|---|---|---|
| PersonalIncome (novo) | `src/personal-income/` e tabelas `app.income_source`, `app.income_source_amount` | Criado: domínio, casos de uso, repositório e `PersonalIncomePortV1` | Transação da pessoa |
| IncomeSplit | `src/income-split/` e funções `app.month_split`, `app.freeze_split_on_exit`, `app.delete_organizer_income_split`, `app.person_month_incomes` | Lê a renda do perfil; perde a renda por vínculo; consentimento por ação própria | Transação da pessoa ou de quem publica o evento |
| Organizers | `app.end_membership` | Grava a marca por vínculo | Transação da saída |
| Ledger e Categories | `src/ledger/`, `src/categories/` e checks de `kind` | Só gastos; `LedgerPortV2` ao lado da V1 | Transação da pessoa |
| Platform | `src/platform/log/logger.ts`, `src/platform/events/registry.ts` | Prefixo `income_source`; ordem de `AccountDeleted` | — |
| WebApp e UiKit | `src/app/`, componentes | Perfil > Rendimentos, `SplitPanel`, registro rápido; saem `IncomeDialog` e a faixa | Navegador |
| Testing | `src/testing/in-memory.ts` | Dublês novos | Só testes |

## Raio de impacto

| Se falhar… | O que para | O que continua |
|---|---|---|
| A tabela de fontes | Perfil > Rendimentos e a Divisão (fica "esperando") | Gastos, organizadores e o resto |
| `app.month_split` | A aba Divisão | O registro de gastos |
| O congelamento | Sair, remover, retirar o consentimento e excluir a conta (desfeitos por inteiro) | Todo o resto |
| A migração | A publicação daquele merge | A versão anterior, que continua no ar |

## Recursos compartilhados

- **A linha do perfil** (`app.user_profile`) é a trava de cada pessoa (Q1). Ela é tomada pelas escritas de fonte e pelo congelamento, sempre em ordem de id.
- **O banco** é o mesmo para todas as áreas; não há isolamento físico, e as fronteiras são as portas e a RLS.
- **O barramento de eventos** é síncrono e roda na transação de quem publica.

```mermaid
flowchart TB
  W[WebApp] --> PI[PersonalIncome]
  W --> IS[IncomeSplit]
  W --> L[Ledger]
  O[Organizers] -- MembershipEnded --> IS
  A[Account] -- AccountDeleted --> O
  A -- AccountDeleted --> PI
  IS -- função interna --> PI_T[(tabelas de fontes)]
  PI --> PI_T
```

Texto alternativo: a aplicação web usa PersonalIncome, IncomeSplit e Ledger. O Organizers avisa o IncomeSplit quando um vínculo termina. A exclusão de conta avisa o Organizers e depois o PersonalIncome. O IncomeSplit lê as tabelas de fontes só pela função interna do banco.
