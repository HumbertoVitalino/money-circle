# Requisitos: ajustes antes da primeira subida e painel administrativo

## Análise da intenção

O Orçabeto vai para produção pela primeira vez, com o cadastro aberto para gente de fora. Antes disso, você quer:

- fechar uma brecha de acesso;
- deixar os textos da página de apresentação honestos para quem vai pagar no futuro;
- dar às pessoas um jeito de falar com você;
- ter um painel onde você mesmo acompanha se a ideia está funcionando: quantos chegam, quantos ficam e quantos usam de verdade.

Pedido original: "Ajustes antes da primeira subida para producao: (A) proteger /cartoes e /investimentos no proxy, exigindo o aceite da politica em vigor e a expiracao da sessao por inatividade; (B) numeros do funil, contagem diaria agregada de cadastros, aceites, organizadores compartilhados, convites aceitos e primeiro gasto, junto do indicators.yml; (C) frases da pagina de apresentacao: Gratis durante o lancamento e Seus dados financeiros ficam guardados no Brasil; (D) canal de retorno no Perfil, link Enviar sugestao ou relatar problema por email para contato@orcabeto.com.br; e um painel administrativo onde eu consiga acompanhar como estao os dados e as informacoes necessarias para viabilizar a ideia efetivamente".

Os itens vieram da avaliação de produto feita antes da primeira subida, que considerou o item A o único bloqueador real. Pelas suas respostas, o item B ficou dentro do painel (Q4: A).

- **Tipo:** melhoria e correção num produto que já existe.
- **Alcance:**
  - o `proxy`;
  - uma área nova, só para o administrador;
  - duas tabelas `private.*` novas e funções restritas no banco;
  - uma tarefa agendada nova;
  - textos da página e o Perfil.
- **Complexidade:** padrão. O painel é a maior peça, porque cria o primeiro caminho do app que lê números de todas as pessoas, ainda que só agregados.

## Requisitos funcionais

### FR1. Rotas de Cartões e Investimentos protegidas (item A)

- **FR1.1** `/cartoes` e `/investimentos`, e tudo abaixo delas, como `/cartoes/<id>/fatura`, entram na lista de rotas protegidas do `proxy` (`PROTECTED_PREFIXES` em `src/proxy.ts`). O tratamento é o mesmo das outras telas do app:
  - quem tem um aceite pendente da política ou dos termos em vigor é levado para "Antes de começar";
  - uma sessão parada há mais de 30 dias (BR21.12) é encerrada e a pessoa volta para "Entrar";
  - as Server Actions dessas telas recebem a marca de aceite pendente.
- **FR1.2** Sem sessão, as duas rotas continuam levando para "Entrar".

### FR2. Quem é administrador (Q1: A)

- **FR2.1** Uma tabela nova, `private.admin`, guarda quem é administrador, pelo identificador da pessoa e pela data do cadastro. Não existe tela para cadastrar administrador: o cadastro é feito à mão, por SQL, pelo dono do banco, em cada ambiente.
- **FR2.2** O comando para cadastrar e para tirar um administrador fica em `docs/operacao/`. Ele acha a pessoa pelo email da conta e não grava o email na tabela.
- **FR2.3** A exclusão de conta de um administrador tira a pessoa de `private.admin`.

### FR3. Painel administrativo (Q1: A, Q2: A)

- **FR3.1** O painel fica em `/admin`. Ele exige sessão e o aceite em vigor, como as outras telas do app (está na lista do FR1.1), e só abre para quem está em `private.admin`.
  - Para qualquer outra pessoa, logada ou não, `/admin` responde "página não encontrada" (404), igual a um endereço que não existe.
- **FR3.2** Nenhuma tela do app mostra link para `/admin`. O `robots.txt` de produção bloqueia `/admin`.
- **FR3.3** O painel só mostra **números agregados**: nenhum nome, email, identificador, valor em reais, organizador ou lançamento de uma pessoa.
- **FR3.4** **Funil**, com o total desde o início e os números de ontem, no fuso de Brasília:
  1. cadastros enviados (contas criadas, ativadas ou não);
  2. contas ativadas;
  3. aceites da política e dos termos, separados por canal: no cadastro ou em "Antes de começar";
  4. organizadores compartilhados criados;
  5. convites enviados;
  6. convites aceitos;
  7. pessoas com o primeiro gasto registrado.
- **FR3.5** **Uso:**
  - pessoas ativas em 7 e em 30 dias;
  - gastos registrados ontem;
  - pessoas com ao menos um cartão ativo, uma caixinha ativa e um VR/VA ativo.
- **FR3.6** **Saúde técnica, do dia anterior** (a fonte é `private.request_metric`):
  - total de pedidos;
  - erros inesperados, com o percentual;
  - p95 do tempo de registro de lançamento;
  - para cada tarefa agendada, a última execução, com a data, se deu certo e as contagens que ela já guarda (`private.job_run_log`).
- **FR3.7** **Série** (Q3: A): para cada número do funil e para "gastos registrados", o painel mostra os últimos 30 dias, com uma troca para 90 dias. O dia em que a tarefa ainda não rodava aparece como "sem registro", nunca como zero.
- **FR3.8** O painel mostra quando cada número foi calculado:
  - "agora", para os totais;
  - a data da última gravação diária, para a série.

### FR4. Série diária guardada (Q3: A)

- **FR4.1** Uma tarefa agendada do banco (`pg_cron`), no padrão das tarefas que já existem, roda uma vez por dia, de madrugada no horário de Brasília. Ela grava numa tabela nova `private.daily_metric` uma linha por dia e por número, só com o dia, o nome do número e a contagem.
- **FR4.2** A tarefa é idempotente: rodar duas vezes no mesmo dia não duplica nem muda a linha do dia. Cada execução fica registrada em `private.job_run_log`, como as outras tarefas.
- **FR4.3** A série começa no dia em que a tarefa entra no ar. Nada é reconstruído para trás.
- **FR4.4** As linhas da série não têm prazo de apagamento, porque não trazem nenhuma pessoa.

### FR5. Textos da página de apresentação (item C; Q5: A, Q6: A)

- **FR5.1** O preço:
  - "Grátis. Sem cartão de crédito." vira "Grátis durante o lançamento. Sem cartão de crédito.";
  - a resposta de "Quanto custa?" passa a dizer que hoje o Orçabeto não custa nada, que se um dia houver plano pago a pessoa fica sabendo antes, e que nada muda sem o aceite dela;
  - as descrições curtas que dizem só "Grátis" (a descrição da página, a do compartilhamento e a da imagem) passam a dizer "Grátis durante o lançamento".
  - Os termos de uso não mudam.
- **FR5.2** Os dados no Brasil:
  - a seção de privacidade e o FAQ passam a dizer "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo";
  - a descrição da página, a do compartilhamento e a da imagem passam a dizer "dados financeiros guardados no Brasil".
- **FR5.3** Nada mais da página muda: a proposta, o simulador, as seções e a divisão pela renda ficam como estão. As outras formas de dividir ficam para uma entrega futura.

### FR6. Canal de retorno no Perfil (item D; Q7: A)

- **FR6.1** O Perfil ganha o link "Enviar sugestão ou relatar problema". Ele abre o aplicativo de email com o destinatário `contato@orcabeto.com.br` e o assunto "Sugestão ou problema no Orçabeto" já preenchidos.
- **FR6.2** O link não envia nada pelo app e não leva nenhum dado da pessoa: nem identificador, nem dados da conta no corpo do email.

## Requisitos não funcionais

- **NFR1 (segurança do painel):**
  - os números do painel e da série só saem do banco por funções restritas (`SECURITY DEFINER`, com `search_path` fixo), que conferem no banco se quem chama está em `private.admin`;
  - para quem não está, a função falha sem dizer nada sobre os dados, e a tela responde 404;
  - `private.admin` e `private.daily_metric` têm Row Level Security ligado e forçado e todos os privilégios revogados de `public`, `anon`, `authenticated` e `service_role`, como `private.job_run_log`;
  - o app continua chegando ao banco só pelos dois caminhos que o ESLint permite.
- **NFR2 (privacidade):**
  - nenhuma função nova devolve uma linha por pessoa ou qualquer dado de uma pessoa;
  - a série guarda só dia, nome e contagem;
  - os logs do painel e da tarefa não escrevem identificadores.
- **NFR3 (desempenho):** com o volume de referência dos testes de desempenho (36 meses, 1.000 organizadores), o servidor monta o painel em até 1 s em 95% das vezes. A tarefa diária termina em até 30 s.
- **NFR4 (acessibilidade e idioma):**
  - o painel segue o app: primeiro o celular, `pt-BR`, sem nenhuma violação do axe;
  - números no formato `1.234`, percentuais com uma casa decimal e datas no formato `dd/mm/aaaa`.
- **NFR5 (testes):**
  - **Estratégia:** Minimal, com um teste por requisito mais o caminho feliz de cada componente novo. Toda a suíte existente continua passando, e o piso de 80% de cobertura de linhas se mantém.
  - **Integração:** as funções novas recusam quem não é administrador e devolvem só contagens. A tarefa é idempotente.
  - **Ponta a ponta:**
    - o `/admin` dá 404 para quem não é administrador;
    - `/cartoes` e `/investimentos` levam para "Antes de começar" quem tem aceite pendente;
    - os textos novos da página aparecem;
    - o link do Perfil aparece.
  - **Dublês:** os dublês em memória (`src/testing/in-memory.ts`) acompanham as funções novas.
- **NFR6 (migração):**
  - a migração só acrescenta tabelas, funções e a tarefa;
  - ela funciona com o código da publicação anterior;
  - ela vale igual em homologação e em produção.

## Restrições

- **Dados no Brasil:** os dados dos usuários ficam em São Paulo (Supabase `sa-east-1`).
- **Row Level Security:** Row Level Security em toda tabela nova.
- **Dinheiro:** sem ponto flutuante para valores monetários. O painel não mostra valores em reais.
- **Segredos:** nenhum segredo no código.
- **Contato:** `contato@orcabeto.com.br` não é segredo.
- **Fluxo de trabalho:**
  - a branch curta `feature/` sai de `develop`;
  - o PR entra em `develop` com merge commit, e o merge é feito por você;
  - a publicação é feita só pelo `deliver.yml`;
  - as migrações só vão para a frente.
- **Fatia fina primeiro (Walking Skeleton do time):** a primeira parte construída é a menor fatia de ponta a ponta:
  - a tabela `private.admin`;
  - uma função restrita que devolve uma contagem;
  - a rota `/admin` mostrando essa contagem para o administrador e 404 para os outros.
  
  Ela é provada pelos testes, e o resto vem por cima dela. A publicação em homologação acontece no fim da entrega, por um PR só, porque o express não separa a fatia num PR próprio.
- **Produção:** você vai promover `develop` para `main` (PR #15) depois desta entrega. O administrador de produção é cadastrado por SQL depois da primeira publicação, como está no FR2.2.

## Premissas

- **"Pessoa ativa"** é quem registrou ao menos um lançamento (gasto ou receita) no período. É a medida de uso de verdade que o banco já tem; ele não guarda a última visita de cada pessoa ao app. `[assumption]`
- **"Convites enviados" vêm de `private.invite_quota`**, que conta os emails de convite por dia, porque o convite some da tabela ao ser aceito. `[assumption]`
- **"Primeiro gasto"** conta a pessoa no dia do primeiro gasto que ela registrou, pela data de criação do lançamento. Ocorrências recorrentes e parcelas geradas pelo banco não contam como gasto registrado pela pessoa. `[assumption]`
- **"Cadastros enviados"** vem de `auth.users`. Ele mostra no total só quem ainda existe, porque as contas não ativadas somem em 7 dias; a série diária guarda o número do dia antes de elas sumirem. `[assumption]`
- **Política de privacidade:** contagens agregadas, sem nenhuma pessoa, são dados anonimizados para uso interno, e não pedem uma versão nova da política. `[assumption]`

## Fora do escopo

- Contar visitas à página de apresentação ou usar uma ferramenta de visitas, que exigiria mudar a CSP e uma política v4.
- Cobrança, preços e lista de espera.
- Uma versão nova dos termos de uso.
- Ver, editar, exportar ou apagar dados de uma pessoa pelo painel.
- Cadastrar administrador por tela.
- Alertas sobre os números do funil. O `indicators.yml` não muda (Q4: A).
- Indicadores de homologação no `indicators.yml`.
- Gráficos elaborados. A série é mostrada de forma simples.
- Outras formas de dividir as contas, e os textos que dependem disso.

## Perguntas em aberto

Nenhuma.
