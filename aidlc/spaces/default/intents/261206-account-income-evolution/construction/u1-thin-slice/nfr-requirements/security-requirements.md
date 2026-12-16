# Requisitos de segurança — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- o desenho funcional de U1: `functional-spec.md` (F1 a F12) e `rules.md` (BR1.1 a BR5.6);
- NFR2, NFR3, NFR4, NFR5 e NFR7 de `requirements`;
- contratos 1, 2, 10, 11 e 16 de `contract-summary`;
- a stack atual (`technology-stack`);
- as regras do projeto: RLS em toda tabela, dinheiro em centavos inteiros, dados no Brasil e nenhum segredo no repositório.

Os requisitos de segurança da primeira entrega continuam valendo. A renda continua sendo o dado mais sensível do produto. Agora ela é da pessoa e não do vínculo, e por isso o caminho restrito da Divisão passa a ler dados de outra área (PersonalIncome).

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito |
|---|---|---|
| Outra pessoa lê as fontes ou os valores de alguém | Banco | NFR2.1 |
| Um membro lê a renda de outro membro com visibilidade "só a proporção", ou deduz um valor pelo estado "esperando" | Banco, servidor, tela | NFR7.1, NFR7.6 |
| Um membro lê a renda de quem ainda não consentiu, ou de um organizador em que ele não está | Banco | NFR2.2 |
| Alguém grava, muda ou apaga a fonte de outra pessoa | Banco | NFR2.1 |
| O congelamento é chamado fora da saída para ler rendas | Banco | NFR2.3 |
| A marca da transação é forjada para pôr a renda de outra pessoa num congelamento | Banco | NFR2.4 |
| A migração deixa uma tabela sem RLS ou uma função citando a tabela apagada | Banco | NFR2.5 |
| Uma entrada é gravada por um caminho antigo | Servidor e banco | NFR2.6 |
| A renda aparece em logs, métricas, eventos, URLs ou erros | Servidor e navegador | NFR7.2 |
| Pedido forjado por outro site nas ações novas | Ações do servidor | NFR2.7 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR2.1 | As tabelas de fontes e de valores têm RLS ligada e forçada. Só a própria pessoa lê, cria, muda e apaga as suas fontes e os seus valores. Nenhum outro papel lê as linhas diretamente. | Testes de integração nas quatro operações como a própria pessoa, como outro membro de um organizador em comum e como não membro. Só a própria pessoa passa. | NFR2, BR5.1, AC7.1.1 |
| NFR2.2 | A renda de outra pessoa só é lida dentro de `app.month_split` e de `app.freeze_split_on_exit`. As duas são `SECURITY DEFINER` com `search_path` vazio e executáveis só por `authenticated`. Elas conferem que quem chama é membro ativo do organizador. Para decidir o estado (BR2.2), olham só se cada membro tem alguma fonte vigente no mês. Só somam e usam o valor da renda de quem tem consentimento naquele organizador. | Testes de integração como membro, como não membro e sem sessão. A renda de um membro sem consentimento não entra em nenhuma proporção nem cota, e a resposta não traz nenhum valor dela. | NFR2, BR5.2, AC7.1.2, contrato 11 |
| NFR2.3 | O congelamento separa os três casos do BR2.7. Recusa com 42501: (a) vínculo encerrado em outra transação que ainda tem consentimento; (b) vínculo encerrado nesta transação sem a marca dele; (c) vínculo ativo com motivo de saída (`left`, `removed` ou `account-deleted`); (d) `consent-withdrawn` para o vínculo de outra pessoa. Recusa com 22023 um motivo fora dos quatro. Na repetição, devolve 0. | Um teste de integração para cada recusa, (a) a (d) e 22023, um para cada motivo válido e um para cada repetição (na mesma transação e em outra). | NFR2, BR2.7, contrato 11 |
| NFR2.4 | A marca do `app.end_membership` só é gravada pela própria função, tem a chave feita do id do vínculo e é lida só pelo congelamento daquele vínculo. Suposição registrada: só o código do servidor executa SQL na transação, porque o esquema `app` não está exposto pela API de dados e todo acesso passa pela transação da pessoa no servidor. | Teste de integração: a marca não é vista numa transação nova, e a marca de um vínculo não serve para o congelamento de outro. Teste de configuração: o esquema `app` não está na lista de esquemas expostos de `supabase/config.jsonc`. | NFR2, BR5.6, contrato 16 |
| NFR2.5 | Depois da migração, toda tabela do esquema `app` tem RLS ligada e forçada, e nenhuma função cita a tabela de renda por vínculo. | Teste de integração que lê o catálogo do banco (`pg_class`, `pg_proc`) depois de aplicar todas as migrações do zero e sobre dados existentes. | NFR2, BR4.3, BR4.4 |
| NFR2.6 | Lançamentos, séries e categorias só aceitam gasto. O servidor recusa uma entrada com VALIDATION, e o banco recusa pelo check de `kind`. | Teste de integração que tenta gravar uma entrada direto no banco e pelo caso de uso. Os dois falham. | NFR2, BR4.1, AC1.5.2 |
| NFR2.7 | As ações novas (criar, mudar, encerrar e excluir fonte, e dar o consentimento) passam pela conferência de origem que já existe para as ações do servidor. | Teste de integração de outra origem em cada ação nova. | NFR2 |
| NFR7.1 | O valor da renda de quem escolheu "só a proporção" nunca sai do banco: nem por campo extra, nem por erro, nem pelo mês congelado. Para quem escolheu "o valor", sai só o total do mês, nunca as fontes. | Teste de integração com 2 e 3 membros que percorre todas as respostas da aba Divisão e procura o valor e os nomes das fontes. Nenhuma resposta os contém. | NFR7, BR2.5, AC1.2.4 |
| NFR7.6 | O estado "esperando" mostra a todos os membros só quem não tem fonte vigente no mês ou quem não consentiu, nunca um valor. Isso é aceito pelas histórias (AC1.2.2, AC1.2.3): saber que alguém ainda não informou renda é o que permite cobrar a informação. A visibilidade "só a proporção" esconde o valor, não a falta dele. | Teste de integração: a resposta do estado "esperando" tem só os motivos (`no-income`, `no-consent`) por membro, sem nenhum valor. | NFR7, BR2.2, BR2.3 |
| NFR7.2 | Valores de renda, nomes de fonte, proporções, cotas e nomes de pessoa nunca vão para logs, métricas, eventos, URLs ou mensagens de erro. Os registros não levam identificadores; os eventos levam só identificadores (NFR7.4). | Teste do registrador com esses dados num erro, e teste dos eventos publicados por U1. | NFR7, BR5.3, AC7.1.4 |
| NFR3.1 | Os valores das fontes são inteiros de centavos, de 1 a 999.999.999. A renda do mês e as cotas são calculadas em inteiros, e a proporção é guardada em centésimos de ponto percentual. | Testes de unidade nos limites (0, 1, 999.999.999 e 1.000.000.000) e teste de equivalência TypeScript/SQL da renda do mês e das cotas. | NFR3, BR1.2, BR2.4 |
| NFR5.1 | U1 não cria segredo nem variável de ambiente nova. | Revisão do diff: nada novo em `.env.example`, e a varredura de segredos do CI passa. | NFR5 |
| NFR4.1 | As tabelas novas ficam no banco de cada ambiente, em São Paulo (`sa-east-1`), e as ações novas rodam nas funções da Vercel em `gru1`. Nenhum serviço novo recebe dados da pessoa. | A migração roda pelo `deliver.yml` nos projetos Supabase que já existem; `vercel.json` continua com `gru1`. | NFR4 |
