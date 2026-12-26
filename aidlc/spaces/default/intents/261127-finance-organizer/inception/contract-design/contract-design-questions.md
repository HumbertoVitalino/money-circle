# Perguntas — Contract Design

**Entradas:** `inception/units-generation/unit-of-work.md` (7 unidades, todas `service`, na mesma aplicação), `inception/units-generation/unit-of-work-dependency.md` (dependências, pontos de integração e eventos), `inception/domain-design/components.md` (entidades e chamadas entre componentes) e `inception/requirements-analysis/requirements.md` (FR6.8, NFR3, NFR7, NFR9, NFR13).

Um contrato é o acordo numa fronteira: o que passa por ela, em que formato, por qual meio e o que acontece quando algo dá errado. Como as 7 unidades rodam na mesma aplicação (Q6 do Units Generation), as fronteiras entre elas são chamadas a casos de uso de outro componente e eventos de domínio, não chamadas de rede.

---

## Q1. [Arquitetura] Existe alguma API usada de fora do produto?

Uma API externa é usada por alguém fora da aplicação: um parceiro, outro sistema ou um aplicativo de terceiros. O navegador da própria aplicação conversa com o servidor do mesmo deploy, e cada unidade já leva as suas telas.

A. Nenhuma: o único cliente é o navegador da própria aplicação, servido pelo mesmo deploy, e não há API pública no MVP (recomendado: nenhum requisito pede integração externa)
B. Documentar também, como contrato, as chamadas que o navegador faz ao servidor (as rotas e ações de cada tela)
X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Como um componente chama outro

As chamadas diretas entre componentes (por exemplo, Ledger conferindo a categoria em Categories) precisam de uma forma fixa para que unidades feitas em paralelo não quebrem umas às outras.

A. Cada componente publica uma porta: uma interface TypeScript com os casos de uso que os outros podem chamar, no mesmo processo; quem chama só enxerga essa interface, nunca o domínio nem as tabelas do outro (recomendado: os tipos estritos quebram o CI quando um lado muda e o outro não)
B. Chamadas HTTP internas entre módulos, mesmo dentro do mesmo deploy
C. Ler direto as tabelas do outro componente quando for só leitura
X. Other (please specify)

[Answer]: B

## Q3. [Arquitetura] Como descrever os eventos

Os eventos (`AccountDeleted`, `OrganizerDeleted`, `MembershipEnded` e os demais) ligam várias unidades. A revisão do Domain Design pediu que a lista de quem publica e de quem assina cada evento fosse verificável (R-02 daquela revisão).

A. Uma especificação AsyncAPI com cada evento, o seu conteúdo, quem publica e todos os que assinam, mais o tipo TypeScript correspondente (recomendado: a lista de assinantes fica num lugar só e pode ser conferida por teste)
B. Só os tipos TypeScript dos eventos, sem a lista de assinantes
X. Other (please specify)

[Answer]: A

## Q4. [Arquitetura] Quando as reações aos eventos acontecem

Excluir a conta e apagar um organizador se propagam por reações em vários componentes. Se uma reação falha e a ação continua, sobra dado pessoal (ADR-009). Os planos gratuitos limitam tarefas agendadas e processamento em segundo plano (`requirements.md`, perguntas em aberto).

A. Na mesma transação do banco: as reações rodam logo após a ação, dentro da mesma transação, e a falha de qualquer uma desfaz tudo e mostra o erro (recomendado: nada fica pela metade e não precisa de agendador; com cerca de 100 pessoas o volume cabe)
B. Fila de pendências: o evento é gravado numa tabela na mesma transação e as reações rodam depois, com novas tentativas até terminar
C. Deixar a escolha para o NFR Design e só registrar aqui que a entrega precisa ser confiável
X. Other (please specify)

[Answer]: A

## Q5. [Arquitetura] Como os contratos mudam

Todas as unidades estão no mesmo repositório e são publicadas juntas. Mudar um contrato pode exigir mudar quem o usa.

A. Sem versões: o contrato e todos os que o usam mudam no mesmo pull request; acrescentar um campo opcional é seguro, e remover ou mudar um campo exige atualizar todos os consumidores no mesmo pull request, com o CI garantindo pelos tipos (recomendado: um deploy só, sem consumidores externos)
B. Versão por contrato (v1, v2), mantendo a anterior até todos os consumidores migrarem
X. Other (please specify)

[Answer]: B

## Q6. [Arquitetura] Como um caso de uso devolve erros a quem o chamou

Erros esperados (não encontrado, sem permissão, valor inválido) acontecem todo dia. O requisito FR6.8 pede que quem não é membro receba sempre "não encontrado", e NFR13 pede erros registrados sem dados pessoais.

A. Resultado tipado: cada caso de uso devolve sucesso ou um erro de domínio com código (`NOT_FOUND`, `FORBIDDEN`, `VALIDATION`, `CONFLICT`); não membro recebe sempre `NOT_FOUND`; só falhas inesperadas viram exceção, registrada com hora e tipo, sem dados pessoais nem valores (recomendado: a interface sabe o que mostrar, e os testes conferem cada caso)
B. Exceções tipadas para tudo, tratadas por quem chama
X. Other (please specify)

[Answer]: A

## Q7. [Arquitetura] Quem é dono de cada contrato

Com unidades feitas em paralelo, cada contrato precisa de um dono que decide mudanças.

A. O componente que oferece a porta ou publica o evento é o dono, e o contrato fica num módulo de contratos desse componente; quem consome depende só desse módulo (recomendado: segue o grafo de dependências)
B. Um único módulo central com todos os contratos do produto
X. Other (please specify)

[Answer]: A

## Q8. [Arquitetura] Como juntar as chamadas HTTP internas (Q2) com as reações na mesma transação (Q4)

Em Q4 as reações aos eventos rodam na mesma transação do banco que a ação. Em Q2 os componentes se chamam por HTTP interno, e cada chamada HTTP é outra requisição, com a sua própria conexão ao banco: ela não entra na transação de quem chamou. Na Vercel, cada chamada interna também é mais uma execução do servidor, o que soma tempo às telas (3 segundos no 4G, NFR1) e uso do plano gratuito, e a sessão da pessoa precisa ser repassada a cada chamada (ADR-001).

A. Trocar Q2 para portas TypeScript no mesmo processo: uma transação cobre a ação e as suas reações, e nenhuma chamada interna passa pela rede (recomendado: mantém Q4 sem custo extra)
B. Manter HTTP interno para as chamadas diretas entre componentes, mas publicar e reagir aos eventos no mesmo processo, dentro da transação; as chamadas HTTP ficam fora da transação de quem chama
C. Manter HTTP interno para tudo e trocar Q4 para a fila de pendências, com as reações rodando depois e novas tentativas
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **API externa (Q1):** nenhuma no MVP. O único cliente é o navegador da própria aplicação, servido pelo mesmo deploy.
- **Chamadas entre componentes (Q2, Q8):** cada componente publica uma porta, uma interface TypeScript com os casos de uso que os outros podem chamar, no mesmo processo. Q8 trocou a resposta de Q2 (HTTP interno) por esta. Quem chama nunca vê o domínio nem as tabelas do outro.
- **Eventos (Q3):** uma especificação AsyncAPI com cada evento, o seu conteúdo, quem publica e todos os que assinam, mais o tipo TypeScript. A cadeia da exclusão de conta fica explícita: apagar o espaço pessoal publica `OrganizerDeleted`.
- **Entrega dos eventos (Q4):** as reações rodam no mesmo processo, dentro da transação da ação. A falha de qualquer reação desfaz tudo e mostra o erro.
- **Mudanças (Q5):** cada contrato tem versão (v1, v2). Quando uma mudança quebra os consumidores, a versão anterior continua até todos migrarem. Acrescentar um campo opcional não muda a versão.
- **Erros (Q6):** resultado tipado com os códigos `NOT_FOUND`, `FORBIDDEN`, `VALIDATION` e `CONFLICT`. Quem não é membro recebe sempre `NOT_FOUND`. Só falhas inesperadas viram exceção, registrada com hora e tipo, sem dados pessoais nem valores. Chamadas no mesmo processo não têm tempo limite nem novas tentativas; a nova tentativa do registro usa a chave de idempotência.
- **Dono (Q7):** o componente que oferece a porta ou publica o evento é o dono, e o contrato fica num módulo de contratos dele.

- Looks correct
- Request changes

[Answer]: Looks correct
