# Requisitos de escala — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `functional-spec.md` e `rules.md` de U1, NFR1 de `requirements`, contratos 1 e 11 de `contract-summary`, a stack atual (`technology-stack`) e a resposta Q1.

O produto roda nos planos gratuitos da Vercel e do Supabase. A escala que importa é a de um organizador e a de uma pessoa, não o total de usuários.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR1.6 | O valor em vigor de uma fonte num mês é achado por índice em (fonte, mês de início do valor), e as fontes de uma pessoa por índice em (pessoa). | Teste de plano com 10 membros, 20 fontes por membro e 24 mudanças por fonte, depois de `VACUUM ANALYZE`: nenhuma leitura sequencial nas tabelas de fontes e de valores. | NFR1, BR1.5 |
| NFR1.7 | O congelamento lê as rendas de todos os meses candidatos numa única instrução e grava os meses congelados e as cotas em instruções que não dependem do número de meses nem de membros. | Teste de integração com `pg_stat_statements` (`track = all`): o congelamento executa no máximo 10 instruções, e o mesmo número com 3 e com 36 meses, e com 2 e com 10 membros. | NFR1, BR2.7, BR2.8 |
| NFR1.8 | O congelamento só olha os meses desde a criação do organizador e só congela os que têm gasto dividido. Uma fonte iniciada em 2000-01 não multiplica os meses congelados. | Teste de integração com uma fonte iniciada em 2000-01 num organizador criado há 3 meses: no máximo 3 meses congelados. | NFR1, BR2.7 |
| NFR1.9 | Uma pessoa tem no máximo 20 fontes abertas, também com duas criações ao mesmo tempo. | Teste de integração com duas criações em paralelo na 20ª fonte: uma passa e a outra é recusada. | NFR1, BR1.4 |
