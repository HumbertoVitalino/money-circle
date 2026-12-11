# Desenho de observabilidade — U7 (VR/VA e textos legais)

**Entradas:** `observability-requirements.md` de U7 (NFR7.31 a NFR7.33), o registrador em `src/platform/log/` e o desenho de observabilidade de U6.

| ID | Solução | Por quê |
|---|---|---|
| NFR7.31 | As rotas novas entram na lista de rotas do registrador: `benefits.create`, `benefits.rename`, `benefits.archive`, `benefits.restore`, `benefits.recharge`, `benefits.delete_recharge`, `benefits.recharges` e `benefits.usage`. Cada ação passa por `handle(route, ...)`, que registra `outcome` e `durationMs`. O teste do registrador confere que os campos permitidos são só rota, resultado, duração, `benefitId` e `rechargeId`. | NFR7. |
| NFR7.32 | No registro e na edição de gasto, o erro `benefit.notUsable` sai como `outcome: VALIDATION`, com `code: "benefit.notUsable"` e sem o identificador do benefício. | BR2.1. |
| NFR7.33 | `docs/operacao/observabilidade.md` ganha a filtragem por `route` começando com `benefits.` e a linha das tabelas novas na conferência mensal do tamanho do banco. | Operação. |
| NFR7.30 | Nome do benefício, valores e email nunca entram no registro (`security-design.md`). | — |
