# Desenho de monitoramento — U7 (VR/VA e textos legais)

**Entradas:**
- `observability-design.md` de U7 (NFR7.30 a NFR7.33);
- `performance-design.md` de U7 (NFR1.65 a NFR1.70);
- `scalability-design.md` de U7 (NFR1.71);
- `docs/operacao/observabilidade.md`: os registros da Vercel, a conferência da entrega e o acompanhamento do tamanho do banco;
- o monitoramento de U1 a U6, que continua valendo.

U7 não cria painel nem alerta externo novo. O produto está em validação, no plano gratuito, e o acompanhamento é a conferência de cada entrega, como em U1 a U6.

## Métricas e indicadores

| Métrica | Fonte | Limite | Por que importa |
|---|---|---|---|
| Linhas `benefits.*` com `outcome: "unexpected"` | Registros da Vercel em homologação | 0 na conferência da entrega | Uma falha inesperada ao gravar ou ler benefício |
| Linhas de gasto com `code: "benefit.notUsable"` | Registros da Vercel | Só acompanhada, sem limite | Quantas vezes o Pago com é recusado. Muitas indicam que a tela não explica bem a trava |
| LCP do painel com o bloco "VR/VA" | Lighthouse do `conferir` e do `verify` | Até 3.000 ms (mediana de 3) | NFR1.40 e NFR1.70 |
| R14 utilizável com 4G simulado | `e2e/u7-benefits/performance.spec.ts` no `verify` | Até 3 s | NFR1.69 |
| Tamanho de `app.benefit_recharge` | Painel do Supabase, na conferência mensal | Menos de 10 MB | NFR1.71, com folga dentro dos 500 MB do plano |

## Alertas

| Alerta | Condição | Severidade | Vai para |
|---|---|---|---|
| Entrega de homologação vermelha | O passo `conferir` do `deliver.yml` falha, inclusive o ponta a ponta, o aceite da conta de teste e o Lighthouse com o bloco novo | Alta | A verificação `entrega-homologacao` no GitHub, que bloqueia a promoção para `main` |
| CI vermelho | `npm run verify` falha em qualquer teste de U7 | Alta | A verificação `ci` do pull request, que bloqueia o merge |

## SLIs e SLOs

| SLI | Meta | Janela |
|---|---|---|
| Ações `benefits.*` sem `unexpected` | 100% | Cada conferência de entrega em homologação |
| Painel utilizável | LCP até 3.000 ms | Cada entrega (Lighthouse) |

## Logs e rastreio

- As rotas `benefits.*` gravam no registrador de sempre, com `correlationId`, `route`, `outcome`, `durationMs` e, em erro inesperado, `errorType`.
- Os registros nunca levam nome de benefício, valores nem email (NFR7.30).
- Não há rastreio distribuído: tudo roda numa função da Vercel e numa chamada ao banco.
- O painel de acompanhamento é o de registros da Vercel, filtrado por `route` começando com `benefits.`. A seção "Intenção 261206, U7: VR/VA" de `docs/operacao/observabilidade.md` ganha esse filtro (NFR7.33).
