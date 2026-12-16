# Desenho de Observabilidade — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `observability-requirements.md`, `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md` e `tech-stack-decisions.md` da U6; `functional-spec.md`; o `Result` em `contract-summary`.

Usa o registrador e a métrica `private.request_metric` da U1.

- **Códigos (NFR13.13):** `split.view`, `split.freeze` (com a contagem de meses congelados), `income.save`, `income.visibility`, `income.consent_withdraw` e `transaction.split_mode`.
- **Prefixos aceitos:** o padrão de rotas de `src/platform/log/logger.ts` aceita hoje `category`, `organizer`, `invitation`, `membership`, `transaction`, `series`, `installment`, `card`, `month` e `overview`. A U6 acrescenta `split` e `income`. O teste do registrador grava cada um dos seis códigos e confere que a rota registrada é o próprio código, não `unknown`.
- **Proibido:** renda, proporção, cota, nomes ou identificadores em registro ou rótulo.
- **Métrica de sucesso (NFR13.14):** a consulta fica em `docs/operacao/observabilidade.md`. A pessoa responsável pela operação a roda no editor SQL do Supabase, com o papel do dono do banco, que contorna o Row Level Security. A consulta devolve só a quantidade de organizadores com dois meses seguidos fechados. O teste de integração roda a mesma consulta pelo dono das migrações e confere que a resposta é um número.
- **Qualidade (NFR11.9):** o `npm run verify` continua sendo o portão.
- **Alertas e painel:** nada novo.
