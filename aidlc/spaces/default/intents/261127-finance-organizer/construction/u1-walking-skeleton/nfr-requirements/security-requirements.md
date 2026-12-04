# Requisitos de Segurança — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos de origem: NFR3, NFR4, NFR6, NFR7, NFR13 e NFR14 de `inception/requirements-analysis/requirements.md`.
- Desenho funcional da U1: as regras BR1.x, BR2.x e BR5.x de `construction/u1-walking-skeleton/functional-design/rules.md` e os fluxos F1–F6 de `functional-spec.md`.
- Contratos: as portas, os eventos na mesma transação e o `Result` de `inception/contract-design/contract-summary.md`.
- Respostas: Q2, Q4, Q5 e Q6 de `nfr-requirements-questions.md`.
- Regras do projeto: dados no Brasil, Row Level Security em toda tabela e nenhum segredo no repositório.

## Modelo de ameaça da fatia fina

| Ameaça | Onde | Requisito que a trata |
|---|---|---|
| Uma pessoa lê ou altera dados de um organizador de que não participa | Todas as tabelas de organizador | NFR3.1–NFR3.4 |
| Uma pessoa cria um segundo espaço pessoal, ou dados em nome de outra | Reações de AccountActivated e OrganizerCreated | NFR3.5, NFR3.6 |
| Vazamento da credencial do banco ou de chaves | Código, repositório, navegador | NFR4.1–NFR4.3 |
| Descobrir se um email tem conta | Cadastro e entrada | NFR7.4 |
| Dados pessoais ou valores em logs, URLs ou mensagens de erro | Servidor e navegador | NFR7.2, NFR13.1, NFR13.2 |
| Roubo de sessão pelo JavaScript da página | Navegador | NFR14.1 |
| Terceiros recebendo o acesso de quem usa o produto | Fontes e scripts externos | NFR7.3 |
| Dados ou processamento fora do Brasil | Banco, funções do servidor e envio de email | NFR6.1, NFR6.2, NFR7.5 |
| Uma conexão ao banco que escapa do Row Level Security, por papel privilegiado ou por transação sem identidade | Acesso a dados no servidor | NFR4.4, NFR4.5 |
| Tentativas repetidas de senha ou cadastros em massa | Cadastro, entrada e reenvio do link | NFR3.7 |
| Pedido forjado por outro site usando o cookie da pessoa | Ações do servidor que alteram dados | NFR14.2 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.1 | Toda tabela criada pela U1 (perfil, organizador, participação, categoria, lançamento) tem Row Level Security ligado e forçado, e não há tabela de organizador sem política. | Um teste de integração lista as tabelas do esquema da aplicação e falha se alguma estiver sem Row Level Security ligado e forçado. | NFR3, BR5.1 |
| NFR3.2 | As políticas de organizador, participação, categoria e lançamento permitem ler e escrever só a quem tem participação `active` no organizador. O perfil só é lido e alterado pela própria pessoa. | Testes de integração com duas pessoas: a segunda não lê, não lista e não altera nada do espaço pessoal da primeira. | NFR3, BR2.2, BR5.1 |
| NFR3.3 | Para cada tabela há testes que tentam ler, inserir, alterar e apagar como não membro, conectados como usuário autenticado comum, e todas as tentativas falham. | Os testes rodam no `npm run verify` contra o Supabase local. Uma tentativa que passa faz o comando falhar. | NFR3, AC4.8.2 |
| NFR3.4 | Todo caso de uso que recebe um organizador começa conferindo a participação ativa pela porta de Organizers. Quem não é membro recebe `NOT_FOUND` sem dado nenhum, mesmo quando o organizador existe. | Teste de unidade de cada caso de uso com um não membro; teste ponta a ponta que abre um organizador alheio e vê "não encontrado". | FR6.8, BR2.2, AC4.8.1 |
| NFR3.5 | A criação do espaço pessoal, da participação de dona e das categorias padrão, nas reações a `AccountActivated` e `OrganizerCreated`, roda com a identidade da pessoa e sob Row Level Security, sem credencial privilegiada. As políticas de inserção permitem só: criar um organizador `personal` ligado à própria pessoa; criar a primeira participação `owner` da própria pessoa num organizador sem participações; criar categorias num organizador de que ela é membro ativo. | Testes de integração: a pessoa cria o próprio espaço; não consegue criar participação em organizador alheio nem participação em nome de outra pessoa. | NFR3, BR2.1, BR3.1 |
| NFR3.6 | O banco garante no máximo um organizador `personal` por pessoa, mesmo com duas entradas simultâneas. | Teste de integração que dispara duas ativações ao mesmo tempo e encontra um único espaço pessoal. | FR1.6, AC1.5.2 |
| NFR3.7 | Cadastro, entrada e reenvio do link têm limite de tentativas, configurado no provedor de autenticação e versionado no repositório:<br>• **Entradas e cadastros:** até 30 a cada 5 minutos por endereço de origem.<br>• **Reenvio do link:** no máximo um a cada 60 segundos por email.<br>Ao passar do limite, a resposta é "Muitas tentativas. Tente de novo em alguns minutos.", sem revelar se o email existe. A senha segue BR1.2 (8 caracteres com letra e número). | Teste de integração que passa do limite de entradas com senha errada e recebe a recusa; os números aparecem na configuração versionada do Supabase. | NFR3, NFR7, BR1.2 |
| NFR4.1 | Nenhuma senha, chave ou credencial fica no código ou no repositório. Os valores vêm de variáveis de ambiente: na Vercel, por ambiente; localmente, num arquivo ignorado pelo git. O repositório tem só um exemplo com os nomes das variáveis, sem valores. | Uma verificação de segredos roda no CI e falha ao encontrar uma chave; `.gitignore` cobre os arquivos de ambiente locais. | NFR4, regra do projeto |
| NFR4.2 | A credencial de conexão direta ao Postgres e qualquer chave de serviço do Supabase só existem no servidor e nunca entram no pacote enviado ao navegador. Como toda autenticação roda no servidor (NFR14.1), o navegador também não recebe a URL nem a chave pública do Supabase. | Teste de build que procura os nomes e os valores das variáveis privadas no pacote do navegador e falha se encontrar. | NFR4, ADR-001 |
| NFR4.3 | A U1 não usa chave de serviço do Supabase em nenhum caso de uso. Todo acesso a dados usa a identidade da pessoa (Q2). | Revisão do código e teste que confirma que o papel do banco nos casos de uso é o de usuário autenticado. | ADR-001, ADR-005 |
| NFR4.4 | O papel com que o servidor se conecta ao Postgres tem privilégio mínimo:<br>• não ignora o Row Level Security;<br>• não é dono das tabelas;<br>• só consegue assumir o papel de usuário autenticado dentro da transação. | Teste de integração que conecta com a credencial do servidor sem assumir a identidade e confere que nenhuma tabela da aplicação é lida nem escrita; a migração que cria o papel faz parte do repositório. | NFR3, NFR4, ADR-001 |
| NFR4.5 | Uma transação sem a identidade da pessoa aplicada falha. O acesso a dados só abre transação depois de aplicar a identidade, e as políticas recusam toda linha quando não há identidade. | Teste de unidade do acesso a dados: sem sessão válida, nenhuma transação é aberta. Teste de integração: uma transação sem identidade não lê nenhuma linha. | NFR3, Q2 |
| NFR6.1 | Os bancos de homologação e de produção ficam na região de São Paulo do Supabase (`sa-east-1`). | Conferido na criação dos projetos (B1) e registrado no `external-dependency-map.md`. | NFR6, regra do projeto |
| NFR6.2 | As funções do servidor rodam em São Paulo (`gru1`) na Vercel (Q4). Se o plano gratuito não permitir, a pessoa decide antes de seguir com o B1. | Conferido nas configurações do projeto na Vercel e no cabeçalho de região das respostas em homologação. | NFR6, Q4 |
| NFR7.1 | A U1 coleta só email, senha (no provedor de autenticação) e nome de exibição. | Revisão das entidades: nenhum outro dado pessoal em `entities.md`. | NFR7 |
| NFR7.2 | Dados pessoais e financeiros nunca vão para URLs. Identificadores nas URLs são opacos (UUID). | Teste ponta a ponta que percorre o fluxo e confere que nenhuma URL tem email, nome ou valor. | NFR7 |
| NFR7.3 | Fontes, ícones e scripts são servidos pela própria aplicação; o navegador não fala com nenhum terceiro, nem com o Supabase (Q5, NFR14.1). A única exceção é o provedor de envio de email (NFR7.5), que roda do lado do servidor. | Teste ponta a ponta que registra as requisições do navegador e falha com qualquer domínio fora da aplicação. | NFR7, Q5 |
| NFR7.4 | O cadastro e a entrada não revelam se um email tem conta. | Testes de unidade das respostas de BR1.4 e BR1.7. | AC1.1.3, BR1.4, BR1.7 |
| NFR7.5 | O email de confirmação sai por um provedor de envio próprio, configurado no Supabase Auth e não pelo envio de teste do Supabase, porque o envio embutido do plano gratuito tem limite muito baixo para cerca de 100 cadastros.<br>• **Dados enviados:** o provedor recebe só o email da pessoa e o conteúdo da mensagem com o link.<br>• **Política de privacidade:** o provedor é listado como operador.<br>• **Escolha:** é sua, no B1, e o mesmo provedor serve aos convites da U3 (`external-dependency-map.md`).<br>• **Ambiente local:** usa o capturador de emails do Supabase local, sem envio real.<br>• **Capacidade:** o provedor suporta pelo menos 300 emails por dia no plano escolhido, o que cobre o lançamento com folga.<br>• **Região:** dá preferência a um provedor com processamento no Brasil. Se não houver um viável no plano gratuito, a região do provedor fica registrada como exceção na política de privacidade, porque o email é o único dado pessoal que ele recebe. | O cadastro em homologação entrega o email de confirmação pelo provedor escolhido; o teste ponta a ponta local lê o link no capturador e completa a confirmação. | FR1.1, NFR6, NFR7, R-06 do Domain Design |
| NFR13.1 | O registro de erros do servidor tem hora, tipo, rota e um identificador de correlação, e nunca nome, email, valor, descrição, token ou senha. | Teste de unidade do registrador com um erro que carrega dados pessoais: a saída não os contém. | NFR13, BR5.2, AC4.8.3 |
| NFR13.2 | O navegador recebe só uma mensagem genérica e o identificador de correlação; nunca a pilha do erro nem a consulta. | Teste de integração que força um erro e confere a resposta. | NFR13, NFR7 |
| NFR14.1 | A sessão fica em cookie com as marcações de seguro, só HTTP e mesmo site; nunca em armazenamento acessível ao JavaScript da página. Para isso, cadastro, entrada, reenvio do link, confirmação do email e renovação da sessão acontecem só no servidor. O navegador nunca usa um cliente de autenticação próprio, e os cookies são gravados pelo servidor. | Teste ponta a ponta que confere as marcações do cookie, que nenhum cookie de sessão é legível pelo JavaScript da página e que o armazenamento local não tem token. | NFR14 |
| NFR14.2 | Toda ação do servidor que altera dados recusa pedidos de outra origem. A origem do pedido é conferida contra o domínio da aplicação, e o cookie de sessão é de mesmo site. | Teste de integração que envia um pedido de alteração com outra origem e recebe a recusa sem efeito no banco. | NFR14, NFR3 |

## O que fica para outras unidades

- **Duração da sessão:** os 30 dias sem uso e a saída que invalida a sessão (NFR14) ficam com a U7.
- **Isolamento entre membros:** o isolamento entre membros de um organizador compartilhado (NFR3) fica com a U3.
- **Renda:** o acesso restrito à renda (NFR7, ADR-005) fica com a U6.
- **Exportação:** fica com a U5.
- **Exclusão de conta:** fica com a U7.
