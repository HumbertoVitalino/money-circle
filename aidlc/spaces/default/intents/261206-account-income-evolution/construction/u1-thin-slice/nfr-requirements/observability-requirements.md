# Requisitos de observabilidade — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `functional-spec.md` e `rules.md` de U1, NFR7 e NFR8 de `requirements`, o `Result` dos contratos 1 e 2 em `contract-summary`, a stack atual (`technology-stack`) e a resposta Q2.

O registro estruturado e a métrica por código da primeira entrega (`src/platform/log/`) continuam sendo o único caminho.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR7.3 | As ações novas gravam o registro e a métrica com códigos próprios (Q2): `income_source.create`, `income_source.change`, `income_source.end`, `income_source.delete` e `split.consent`. O código `income.save` sai. `split.view`, `income.visibility`, `income.consent_withdraw` e `split.freeze` continuam. A lista de prefixos aceitos pelo registrador (`ROUTE` em `src/platform/log/logger.ts`) ganha `income_source`; sem isso, os quatro códigos viram `unknown`. | Teste do registrador: cada um dos cinco códigos novos sai igual na linha gravada, nunca como `unknown`. `src/platform/log/logger.test.ts` e `docs/operacao/observabilidade.md` (lista de códigos e a consulta do p95 da renda) deixam de citar `income.save` e passam a citar os códigos novos. | NFR7, Q2 |
| NFR7.4 | Nenhum registro ou rótulo de métrica leva valor de renda, nome de fonte, proporção, cota, nome de pessoa ou qualquer identificador (Q2). O registrador continua aceitando só os campos de hoje (nível, horário, correlação, código, resultado, duração e tipo do erro). Os eventos levam só identificadores, nunca valores nem nomes. O `split.freeze` leva só a quantidade de meses congelados, como número. | Teste do registrador com esses dados num erro: a saída não os contém. Teste dos eventos de U1: o corpo só tem identificadores. | NFR7, BR5.3, AC7.1.4 |
| NFR7.5 | A migração de U1 deixa um rastro na publicação: a parte "migrar" do `deliver.yml` mostra a migração aplicada, e a conferência de homologação passa depois dela. | A publicação de homologação do PR da fatia fina fica verde, e a migração aparece em `supabase migration list`. | NFR10, NFR7 |
| NFR8.1 | O `npm run verify` continua passando, com o piso de 80% de linhas e os testes da primeira entrega que continuam válidos. Os testes da renda por vínculo e das entradas saem junto com o código. | Saída do comando no CI. | NFR8 |

Não há alerta nem painel novo. `docs/operacao/observabilidade.md` ganha os códigos novos.
