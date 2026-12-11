# Relatório de Saúde — Intenção 261206

**Entradas:** `smoke-test-results.md`, `deployment-log.md`, `environment-inventory.md` e `rollback-runbook.md`.

## Homologação (`orcabeto-homologacao.vercel.app`), 2026-12-11

| Sinal | Limite | Medido | Situação |
|---|---|---|---|
| `/api/saude` | `200 {"status":"ok"}` | `200`, 5 de 5 | Saudável |
| Tempo de `/api/saude` com a função quente | — | 70 a 116 ms | Saudável |
| SMTP (`/api/saude/email`) | `200` | `200` | Saudável |
| Configuração (`/api/saude/config`) | `ok` | `ok` | Saudável |
| Conferência do Auth | `ok` | `ok` (`migrar`) | Saudável |
| Migrações | Todas aplicadas | 22 de 22 | Saudável |
| LCP do painel (mediana de 3) | ≤ 3.000 ms | 2.406 ms | Saudável, com folga de 594 ms |
| LCP da fatura (mediana de 3) | ≤ 3.000 ms | 919 ms | Saudável |
| Região | `gru1` e `sa-east-1` | `gru1` (cabeçalho da Vercel); o banco foi conferido em `sa-east-1` na sua criação | Saudável |
| `entrega-homologacao` | `success` | `success` em `4fcbd58` | A promoção pode seguir |

**Gatilhos de volta atrás:** nenhum disparou. A volta atrás de homologação seria o **Promote** da publicação anterior (`rollback-runbook.md`), e não foi necessária.

## Produção

**Sem medição.** A produção ainda não existe. Depois da primeira publicação, os sinais são estes, com os mesmos limites:
- os de `liberacao.md`, "Logo depois do merge";
- o `entrega-producao`;
- `/api/saude`, `/api/saude/email` e `/api/saude/config`;
- um login com uma conta Google fora da lista de teste;
- um cadastro com o email de confirmação chegando.

Se algum falhar, siga `docs/operacao/volta-atras.md`, "Primeira publicação de produção".

## Acompanhamento

Não há serviço de alertas no MVP (`docs/operacao/observabilidade.md`). Os indicadores são conferidos à mão uma vez por dia, pelas consultas de `observabilidade.md`. A etapa Observability Setup, a seguir, revisa isso para as telas desta intenção.
