# Requisitos de Observabilidade — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `functional-spec.md` e `rules.md` da U7, NFR11 e NFR13 de `requirements`, o `Result` em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.15 | As ações novas gravam o registro estruturado e a métrica da U1 com estes códigos: `auth.google`, `auth.recovery_request`, `auth.password_reset`, `auth.sign_out`, `policy.accept`, `account.give_up`, `account.delete` (com a duração) e `account.cleanup` (com a quantidade removida, como número). Nenhum registro ou rótulo leva email, nome, identificador, código do Google ou link. | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os códigos acima. | NFR13, BR21.20 |
| NFR13.16 | A consulta diária de `docs/operacao/observabilidade.md` ganha: as exclusões concluídas e as que falharam, a duração p95 da exclusão, o resultado da última execução de cada tarefa agendada da U7 (limpeza de cadastros e revogação de sessões) e quantas pessoas sem ativação esperam a limpeza. Uma exclusão ou tarefa que falha aparece no mesmo dia. | A consulta roda no teste de integração e devolve só números e o estado de cada tarefa. | NFR13, BR21.17, BR21.24 |
| NFR11.10 | O `npm run verify` continua passando, com o piso de 80% de linhas inalterado e os testes da U1 à U6 verdes, incluindo o teste ponta a ponta da exclusão. | Saída do comando. | NFR11, BR21.19 |

Não há alerta nem painel novo além da consulta diária.
