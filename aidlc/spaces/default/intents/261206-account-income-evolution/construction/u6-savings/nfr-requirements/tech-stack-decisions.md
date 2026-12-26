# Decisões de stack — U6 (caixinhas)

**Entradas:**
- a stack atual (`technology-stack`):
  - Next.js com React e TypeScript, na Vercel em `gru1`;
  - PostgreSQL do Supabase em `sa-east-1`;
  - Vitest, Testing Library e Playwright;
- `team.md`, Code Style: o esqueleto `domain/`, `application/`, `infrastructure/` e `contracts/` de cada módulo, e as portas `*PortV1`;
- `security-requirements.md` e `reliability-requirements.md` desta pasta.

U6 não traz dependência, serviço nem variável de ambiente nova.

| Decisão | Escolha | Por quê | Alternativa descartada |
|---|---|---|---|
| Módulo | `src/savings/` com `domain/`, `application/`, `infrastructure/` e `contracts/savings-port.v1.ts` | Igual aos outros módulos (`team.md`) | Pôr as caixinhas dentro de PersonalBalance: mistura dono de dado e cálculo, contra o catálogo de componentes |
| Escrita de movimento | Funções SECURITY DEFINER `app.savings_invest`, `app.savings_redeem` e `app.delete_savings_movement` (NFR2.41) | Trava, valor, movimento e invalidação numa transação; mesmo padrão de pagamento e repasse de U5 | Gatilho em `savings_movement`: esconde a regra, e o lint dos dois caminhos do banco não o vê. Gravação em vários comandos do servidor: não é atômica |
| Escrita da caixinha | UPDATE pela RLS, com CHECKs e índice único no banco (NFR2.39) | Renomear, atualizar o valor, arquivar e restaurar não tocam no saldo nem precisam de trava longa | Uma função para cada um: mais código sem ganho de segurança |
| Soma por mês para o saldo | Consulta agrupada pela porta (`getMonthlyMovements`), com o cálculo do saldo só em TypeScript (NFR8.12) | Uma regra, um lugar; sem teste de equivalência a manter | Somar dentro de `app.month_split` ou de uma função SQL de saldo: duplicaria a regra do saldo |
| Dinheiro | Centavos inteiros (`bigint` no banco, `number` inteiro seguro no TypeScript) | Regra do projeto | Decimal: não precisa, e o resto do produto usa centavos |
| Telas | R13 em `src/app/(app)/investimentos/`, com os componentes que o UiKit já tem (`AmountField`, `TextField`, `ConfirmDialog`, `BlockErrorBoundary`, `States`) e o bloco do painel em `Suspense` | Padrão das telas de U4 e U5 | Página só cliente: perde o carregamento no servidor de NFR1.61 |
| Testes | Unidade com os dublês, integração no Supabase local, ponta a ponta no Chromium (Pixel 7, `pt-BR`) com axe | `team.md`, Testing Posture | — |

```typescript
// Interface-level sketch: the server-side write path for an investment.
// The database function does the lock, the box value, the movement and the invalidation.
type InvestInput = { amountCents: number; occurredOn: string; idempotencyKey: string };
declare function savingsInvest(boxId: string, input: InvestInput): Promise<"ok" | "validation" | "conflict" | "not_found">;
```
