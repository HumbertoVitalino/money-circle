# Desenho de monitoramento — U6 (caixinhas)

**Entradas:**
- `observability-design.md` de U6 (NFR7.27 a NFR7.29), `performance-design.md` (NFR1.58 a NFR1.62) e `scalability-design.md` (NFR1.63) de U6;
- `docs/operacao/observabilidade.md`: os registros da Vercel, a conferência da entrega e o acompanhamento do tamanho do banco;
- o monitoramento de U1 a U5, que continua valendo.

U6 não cria painel nem alerta externo novo. O produto está em validação, no plano gratuito, e o acompanhamento é a conferência de cada entrega, como em U1 a U5.

## Métricas e indicadores

| Métrica | Fonte | Limite | Por que importa |
|---|---|---|---|
| Linhas `savings.*` com `outcome: "unexpected"` | Registros da Vercel em homologação | 0 na conferência da entrega | Uma falha inesperada ao gravar caixinha ou movimento |
| Linhas `savings.redeem` com `outcome: "validation"` | Registros da Vercel | Só acompanhada, sem limite | Quantas vezes alguém tenta resgatar mais do que tem; indica se a tela explica bem o valor |
| LCP do painel com o bloco "Investimentos" | Lighthouse do `conferir` e do `verify` | até 3.000 ms (mediana de 3) | NFR1.40 e NFR1.62 |
| R13 utilizável com 4G simulado | `e2e/u6/performance.spec.ts` no `verify` | até 3 s | NFR1.61 |
| Tamanho de `app.savings_movement` | Painel do Supabase, na conferência mensal | Menos de 50 MB | NFR1.63, folga dentro dos 500 MB do plano |

## Alertas

| Alerta | Condição | Severidade | Vai para |
|---|---|---|---|
| Entrega de homologação vermelha | O passo `conferir` do `deliver.yml` falha, inclusive o ponta a ponta e o Lighthouse com o bloco novo | Alta | A verificação `entrega-homologacao` no GitHub, que bloqueia a promoção para `main` |
| CI vermelho | `npm run verify` falha em qualquer teste de U6 | Alta | A verificação `ci` do pull request, que bloqueia o merge |

## SLIs e SLOs

| SLI | Meta | Janela |
|---|---|---|
| Ações `savings.*` sem `unexpected` | 100% | Cada conferência de entrega em homologação |
| Painel utilizável | LCP até 3.000 ms | Cada entrega (Lighthouse) |

## Logs e rastreio

- As rotas `savings.*` gravam no registrador de sempre, com `correlationId`, `route`, `outcome`, `durationMs` e, em erro inesperado, `errorType`.
- Os registros nunca levam nome de caixinha nem valores (NFR7.27).
- Não há rastreio distribuído: tudo roda numa função da Vercel e numa chamada ao banco.
- O painel de acompanhamento é o de registros da Vercel, filtrado por `route` começando com `savings.`, como em `docs/operacao/observabilidade.md`. A seção de U6 desse documento ganha esse filtro.
