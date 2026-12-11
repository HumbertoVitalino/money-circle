# Alertas — Intenção 261206

**Entradas:**
- `observability-setup-questions.md` (Q1: A).
- `construction/<unidade>/infrastructure-design/monitoring-design.md` e `nfr-design/reliability-design.md` de U1 a U7.
- `operation/deployment-execution/health-check-report.md`.
- `docs/operacao/observabilidade.md`.

## Alertas de produção (novos, Q1: A)

| Alerta | Condição | Severidade | Vai para | Configuração |
|---|---|---|---|---|
| Produção fora do ar | `/api/saude` sem `200` com `"ok"` em 2 verificações seguidas, a cada 5 min | **P1** | Email do monitor externo | Monitor gratuito, criado por você depois do domínio (`observabilidade.md`, "Alertas de produção") |
| Erros inesperados no dia | Mais de **0,5%** dos pedidos do dia anterior com `outcome = 'unexpected'`, e pelo menos 3 erros | **P2** | Email do GitHub (falha do fluxo agendado) | `.github/workflows/indicators.yml` + `scripts/check-daily-indicators.mjs` |
| Registro lento no dia | p95 de `transaction.record` acima de **600 ms**, com pelo menos 20 registros | **P3** | Email do GitHub (falha do fluxo agendado) | O mesmo fluxo |

**Por que esses limites:**
- **Erros inesperados:** o SLO aceita até 1% de erros em 30 dias. Um dia acima de 0,5% avisa quando ainda falta metade da margem.
- **Registro lento:** o SLO é de 95% dos registros em até 700 ms, e 600 ms deixa 100 ms de folga.
- **Os mínimos (3 erros, 20 registros):** evitam que um único erro num dia quieto acorde você.

## Alertas que já existiam e continuam

| Alerta | Condição | Severidade | Vai para |
|---|---|---|---|
| CI vermelho | `npm run verify`, os testes dos scripts, o gitleaks ou o pacote do navegador falham num pull request | Bloqueia o merge | A verificação `ci` |
| Entrega de homologação vermelha | Qualquer passo do `migrar`, `semear`, `publicar` ou `conferir` falha | Bloqueia a promoção | `entrega-homologacao` e email do GitHub |
| Entrega de produção vermelha | Qualquer passo do `deliver.yml` em `main` falha | **P1** | `entrega-producao` e email do GitHub |
| Configuração do Auth divergente | `auth-config.yml`, toda segunda-feira, nos dois ambientes | P2 | Email do GitHub |

## Testes do alerta novo

| Teste | Resultado |
|---|---|
| `node --test scripts/check-daily-indicators.test.mjs` | 12 de 12. Cobrem o dia de Brasília, os dois limites, os mínimos, um dia sem pedidos, a conexão fechada na falha e nenhuma URL no registro |
| O script contra o Supabase local, sem pedidos | `ok`, código 0 |
| O script contra o Supabase local, com 200 pedidos de exemplo (4 erros, 30 registros) | `ALERTA: Taxa de erros inesperados de 2.00% (4 de 200)`, código 1; p95 calculado em 571 ms. As linhas de exemplo foram apagadas depois |
| Os 42 testes de `scripts/*.test.mjs` | 42 de 42. Eles passam a rodar no CI, num passo novo do `ci.yml` |

O fluxo agendado só pode ser provado em `main`, depois da primeira promoção: `liberacao.md` pede uma execução à mão.
