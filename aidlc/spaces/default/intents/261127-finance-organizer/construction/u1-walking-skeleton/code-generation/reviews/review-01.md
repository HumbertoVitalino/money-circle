## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-28T23:27:15Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/code-generation/unit-test-instructions.md > Framework e configuração, linha do Supabase local | O documento aponta `supabase/config.toml`, mas o arquivo entregue é `supabase/config.jsonc` (desvio 3 do resumo). Quem seguir as instruções procura um arquivo que não existe. | Trocar a referência para `supabase/config.jsonc`. | New |
| R-02 | Minor | src/proxy.ts e next.config.ts > CSP com `'unsafe-inline'` em scripts (desvio 13 do resumo) | A política de conteúdo aceita scripts inline, o que enfraquece a defesa contra XSS. O risco é limitado: não há domínios de terceiros e os cookies são HttpOnly. O resumo já registra a CSP com nonce como trabalho adiado. | Registrar o item adiado com dono e unidade alvo, para não se perder depois da U1. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/code-generation/code-summary.md > Em aberto | A etapa 7 do `deliver.yml` (Lighthouse, e2e de homologação) e o `backup.sh` nunca rodaram contra um ambiente real, e não há `.gitattributes` para fixar LF. Ficam como risco de primeira entrega, já declarado no resumo. | Confirmar no primeiro merge em `develop` que a etapa 7 passa; adicionar `.gitattributes` com `* text=auto eol=lf`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx tsc --noEmit` | PASS, sem saída | Tipos íntegros. |
| `npx eslint .` | PASS, sem saída | Inclui a regra que bloqueia importar o cliente do banco fora de `src/platform/db/`. |
| `npx prettier --check .` | PASS | Formatação conforme. |
| `npx vitest run --project unit` | PASS, 30 arquivos, 242/242 testes | Bate com o resumo. Os testes de integração, de e2e e a cobertura (86,73% de linhas, piso de 80%) não foram reexecutados por mim, porque exigem Docker e Supabase local. Valem pelo relato do resumo. |

Tentei refutar os seguintes pontos e não consegui:

- **RLS:** `ENABLE` e `FORCE` em todas as tabelas de `app` e `private`. Sem claims, `auth.uid()` é nulo e nenhuma linha passa. Os privilégios de coluna limitam o `UPDATE` a `last_used_at` e `display_name`, e não há `DELETE`.
- **Caminho ao banco:** `app_server` é `NOINHERIT NOBYPASSRLS`. Ele só assume `authenticated` com `set_config(..., true)` dentro da transação, então a conexão volta limpa ao pooler. Um `personId` que não é UUID aborta antes da transação.
- **Integridade entre organizadores:** as chaves estrangeiras compostas impedem que um lançamento use categoria ou autor de outro organizador. A tabela `app` não é exposta pela API de dados (`schemas` só tem `public` e `graphql_public`).
- **Segurança das funções e da sessão:** as funções `private.*` são `SECURITY DEFINER` com `search_path` vazio e executáveis só por `app_server`. A origem é conferida no proxy para métodos não seguros, e o `Origin` ausente é recusado. O link de confirmação valida o formato do token e o tipo, e redireciona só para destinos fixos. `getClaims` exige `role=authenticated`, e as confirmações de email estão ligadas.
- **Idempotência e dinheiro:** `record-transaction.ts` trata a idempotência e a corrida e compara o registro existente. O valor é inteiro em centavos, com faixa conferida por restrição, e não há ponto flutuante. A região `gru1` está em `vercel.json`.

### Summary

Não achei falha de arquitetura nem de segurança: o isolamento por RLS, a separação dos dois caminhos ao banco e as restrições de integridade se sustentam, e os desvios do plano estão justificados no resumo. Restam só achados menores de documentação e de endurecimento, e os testes de integração, de e2e e de cobertura não foram reexecutados nesta revisão.
