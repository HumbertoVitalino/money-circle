# Requisitos de observabilidade — U2 (ajuste do mês e entrada avulsa)

**Entradas:** `functional-spec.md` e `rules.md` de U2, NFR7 e NFR8 de `requirements`, o `Result` do contrato 1 em `contract-summary`, a stack atual (`technology-stack`) e a resposta Q3.

O registro estruturado e a métrica por código de `src/platform/log/` continuam sendo o único caminho. Os requisitos de U1 (NFR7.3 a NFR7.5 e NFR8.1) continuam valendo.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR7.9 | As ações novas gravam o registro e a métrica com códigos próprios. O salvar de R4 grava um `income_source.adjust` por salvar, com o resultado, também quando volta linhas ao padrão (Q3). O "Voltar ao padrão" sozinho grava `income_source.clear_adjustment`. As avulsas gravam `income_one_off.add` e `income_one_off.remove`. A lista de prefixos do registrador (`ROUTE` em `src/platform/log/logger.ts`) ganha `income_one_off`; sem isso, os dois códigos viram `unknown`. | Teste do registrador: os quatro códigos saem iguais na linha gravada, nunca como `unknown`. `docs/operacao/observabilidade.md` passa a listar os quatro códigos. | NFR7, BR4.2, Q3 |
| NFR7.10 | Os registros das ações de U2 levam só os campos de hoje (nível, horário, correlação, código, resultado, duração e tipo do erro). Nunca levam o número de linhas salvas, o mês, valores, descrições ou identificadores. | Teste do registrador com esses dados num erro: a saída não os contém. | NFR7, BR4.2, AC7.1.4 |
| NFR7.11 | A migração de U2 deixa um rastro na publicação, como a de U1. | A publicação de homologação do PR da fatia 1 fica verde, e a migração aparece em `supabase migration list`. | NFR10, NFR7 |
| NFR8.4 | O `npm run verify` continua passando, com o piso de 80% de linhas. | Saída do comando no CI. | NFR8 |

Não há alerta nem painel novo. `docs/operacao/observabilidade.md` ganha os códigos novos.
