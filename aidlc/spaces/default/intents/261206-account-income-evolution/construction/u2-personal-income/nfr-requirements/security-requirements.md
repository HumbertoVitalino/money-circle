# Requisitos de segurança — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- o desenho funcional de U2: `functional-spec.md` (F1 a F8) e `rules.md` (BR1.1 a BR5.3);
- NFR2, NFR3, NFR4, NFR5 e NFR7 de `requirements`;
- contratos 1, 11 e 15 de `contract-summary`;
- a stack atual (`technology-stack`);
- as regras do projeto: RLS em toda tabela, dinheiro em centavos inteiros, dados no Brasil e nenhum segredo no repositório.

Os requisitos de segurança de U1 continuam valendo. U2 traz duas tabelas com dados de renda e uma função restrita nova, que junta vínculo, consentimento e mês congelado.

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito |
|---|---|---|
| Outra pessoa lê ou muda os ajustes ou as avulsas de alguém | Banco | NFR2.8 |
| Alguém ajusta a fonte de outra pessoa, passando o id dela | Servidor e banco | NFR2.8 |
| A lista de Divisões afetadas mostra renda, proporção, cota ou outros membros, ou mostra um organizador em que a pessoa não está | Banco | NFR2.9 |
| A soma da renda com ajustes fica executável por algum papel | Banco | NFR2.10 |
| A exclusão de conta deixa ajustes ou avulsas, ou é chamada fora da exclusão | Banco | NFR2.11 |
| Pedido forjado por outro site nas ações novas | Ações do servidor | NFR2.12 |
| A migração deixa uma tabela nova sem RLS forçada | Banco | NFR2.13 |
| A descrição ou o valor de uma avulsa aparece em logs, URLs ou erros | Servidor e navegador | NFR7.7 |
| A proporção 0% revela que alguém zerou a renda do mês | Tela da Divisão | NFR7.8 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR2.8 | As tabelas de ajustes e de avulsas têm RLS ligada e forçada. Um ajuste só é lido, criado, mudado ou apagado quando a fonte dele é de `auth.uid()`. Uma avulsa, só quando a pessoa dela é `auth.uid()`. | Testes de integração nas quatro operações como a própria pessoa, como outro membro de um organizador em comum e como não membro. Só a própria pessoa passa. Um ajuste com o id de uma fonte de outra pessoa é recusado pelo banco e devolve NOT_FOUND na porta. | NFR2, BR4.1, AC7.1.1, AC7.1.2 |
| NFR2.9 | `app.my_month_split_targets` é `SECURITY DEFINER`, com `search_path` vazio, e só `authenticated` a executa (sem `public` nem `anon`). Sem `auth.uid()`, recusa com 42501. Devolve só `organizer_id`, `organizer_name` e `frozen`, e só de organizadores compartilhados em que quem chama tem vínculo ativo e consentimento e que foram criados até o mês. | Testes de integração: sem sessão (42501); como `anon` (sem permissão); organizador sem consentimento, organizador de que a pessoa saiu e organizador criado depois do mês ficam de fora. Um teste percorre a resposta procurando valores de renda e ids de outros membros e não acha nenhum. Um teste de catálogo confere as colunas devolvidas. | NFR2, BR3.5, contrato 11 |
| NFR2.10 | `app.person_month_incomes` continua interna: nenhum papel a executa, mesmo com a coluna nova que diz se a pessoa tem fonte vigente. | Teste de catálogo: `has_function_privilege` dá falso para `anon`, `authenticated` e `public`. | NFR2, BR3.1, BR3.6, contrato 11 |
| NFR2.11 | `app.delete_my_income_on_account_deletion` continua recusando com 42501 sem `app.account_deleting` e continua apagando só as linhas de `auth.uid()`, agora também os ajustes e as avulsas. | Teste de integração: a chamada fora da exclusão é recusada; na exclusão, somem os ajustes e as avulsas da pessoa e ficam os de outra pessoa. | NFR2, BR4.3, AC7.2.1, contrato 15 |
| NFR2.12 | As ações novas (`saveMonthIncome`, `clearAdjustment`, `addOneOff` e `removeOneOff`) passam pela conferência de origem que já existe. | Teste de integração de outra origem em cada ação nova. | NFR2 |
| NFR2.13 | Depois da migração de U2, toda tabela do esquema `app` continua com RLS ligada e forçada. | O teste de catálogo de NFR2.5 passa com as tabelas novas. | NFR2 |
| NFR3.7 | Os valores dos ajustes (0 a 999.999.999) e das avulsas (1 a 999.999.999) são inteiros de centavos, conferidos no domínio e por `check` no banco. As somas do mês são feitas em `bigint` no banco e em inteiros no TypeScript. A maior soma possível (20 fontes e 50 avulsas no limite) fica abaixo de `Number.MAX_SAFE_INTEGER`. | Testes de unidade nos limites (0, 1, 999.999.999 e 1.000.000.000), teste de integração dos `check` e teste de equivalência TypeScript/SQL da soma do mês. | NFR3, BR1.1, BR2.2 |
| NFR7.7 | A descrição, a data e o valor de uma avulsa, e os valores dos ajustes, nunca vão para logs, métricas, eventos, URLs ou mensagens de erro. As ações recebem os dados no corpo do pedido, nunca na URL. | Teste do registrador com esses dados num erro, e teste ponta a ponta que confere que a URL de R4 e de R5 não leva valores. | NFR7, BR4.2, AC7.1.4 |
| NFR7.8 | Para os outros membros, um membro com renda zero no mês aparece com 0% na Divisão. Isso é aceito, porque a proporção é o que a visibilidade "só a proporção" já mostra, e o valor continua escondido. O valor padrão de uma fonte nunca é zero (regra 1.2 de U1). Por isso, renda zero só existe por ajuste, e "sem fonte vigente" continua sendo o estado "esperando" de NFR7.6, nunca 0%. A resposta de um membro com 0% tem a mesma forma da de qualquer membro pronto: os mesmos campos, sem motivo e sem valor. Nenhum texto diz "renda zero" para os outros membros. | Teste de integração: a resposta da Divisão para outro membro traz 0% e os mesmos campos de um membro pronto com renda maior que zero, sem valor nem motivo. Um membro sem fonte vigente continua aparecendo como `no-income` no estado "esperando". | NFR7, BR3.6, NFR7.6 |
| NFR5.2 | U2 não cria segredo nem variável de ambiente nova. | Revisão do diff: nada novo em `.env.example`, e a varredura de segredos do CI passa. | NFR5 |
| NFR4.2 | As tabelas novas ficam no banco de cada ambiente, em São Paulo (`sa-east-1`), e as ações novas rodam nas funções da Vercel em `gru1`. Nenhum serviço novo recebe dados da pessoa. | A migração roda pelo `deliver.yml` nos projetos Supabase que já existem; `vercel.json` continua com `gru1`. | NFR4 |
