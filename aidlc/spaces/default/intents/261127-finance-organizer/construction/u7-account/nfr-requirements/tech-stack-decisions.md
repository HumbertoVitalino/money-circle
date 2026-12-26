# Decisões de Stack — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `functional-spec.md` e `rules.md` da U7, NFR8, NFR11 e NFR14 de `requirements`, `contract-summary` e `technology-stack`. A stack em uso é a que a U1 instalou.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Entrar com Google | Provedor Google do Supabase Auth, com o fluxo PKCE pelo pacote de servidor que a U1 já usa; a ligação de identidades pelo mesmo email verificado é a do próprio provedor | NFR14.1 (autenticação só no servidor), NFR14.12; sem dependência nova | Biblioteca própria de OAuth, que duplicaria o provedor |
| Recuperação e troca de senha | Recuperação do Supabase Auth com link de uso único de 1 hora; troca de senha com revogação das outras sessões | BR21.10, BR21.11 | Tokens próprios em tabela, que guardariam mais um segredo |
| Remoção da pessoa na exclusão | Dentro da mesma transação do banco, por uma função restrita, já que as pessoas do provedor moram no mesmo banco; a forma exata e o risco de depender das tabelas internas do provedor ficam para o NFR Design | BR21.17, NFR9.29 | Chamada à API administrativa depois da transação, que deixa um estado intermediário |
| 30 dias sem uso | Cookie só HTTP do aparelho com o último uso, regravado no máximo uma vez por hora, mais uma tarefa diária do banco que revoga sessões sem renovação há mais de 30 dias, porque o tempo de inatividade da sessão do provedor pode ser só de plano pago | NFR14.8, NFR10.16 | Gravar o último uso no banco a cada pedido; depender só da duração do token de renovação |
| Sessão revogada | Ações que gravam e a ativação conferem a sessão no provedor dentro da transação; o token de acesso dura 15 minutos | NFR14.15 | Consultar o provedor em toda página, que poria uma ida ao banco em cada leitura |
| Emails de autenticação | Provedor de email próprio no Supabase Auth dos dois ambientes; o provedor exato fica para o NFR Design, entre os que guardam só o registro de entrega | NFR14.16, NFR7.20 | Envio padrão do plano gratuito, com limite muito baixo por hora |
| Lista de exclusões | Tabela só com o identificador e a data da exclusão, apagada depois de 5 semanas, usada pelo roteiro de restauração | NFR12.3 | Reaplicar exclusões a partir dos registros, que não podem ter identificadores (NFR13) |
| Aceite e versões | Tabela de aceites no Postgres; os textos versionados vão com o próprio produto, como conteúdo publicado, e a versão atual vem de um catálogo no código | BR21.3, BR21.23; os textos mudam por pull request revisado | Textos numa tabela editável, que exigiria uma tela de administração |
| Tema | Cookie do aparelho lido no servidor, para a página já sair com o tema certo | BR21.15, sem piscar | `localStorage`, que só vale depois de a página aparecer |
| Limpeza de cadastros sem ativação | Tarefa agendada do próprio banco, disponível no plano gratuito; o NFR Design confirma | BR21.24, NFR10.17 | Agendador externo, que seria mais um serviço |
| Telas | Componentes shadcn/ui e tokens do Orçabeto: "Antes de começar", T2, "Criar nova senha", Tema, "Privacidade e dados" e o ConfirmDialog com "EXCLUIR" | Consistência | — |
| Testes | Vitest e Playwright com axe; relógio controlado nos testes de sessão; provedor simulado nos testes de falha | Já fazem parte do `npm run verify` | — |

Nenhuma dependência nova.

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.7 | As telas da U7 atendem WCAG 2.1 AA: caixa de aceite com rótulo e erro lido pelo leitor de tela; o diálogo de leitura dos textos e o ConfirmDialog prendem e devolvem o foco; o grupo do Tema é de botões de rádio com rótulo; "Excluir conta" desabilitado é anunciado. | O axe no Playwright não acha violação AA; um teste cria conta com aceite, troca o tema e exclui a conta só com o teclado. | NFR8 |
