# Perguntas — Units Generation

**Entradas:** `inception/domain-design/components.md` (14 componentes), `inception/domain-design/decisions.md` (ADR-001 a ADR-010), `inception/requirements-analysis/requirements.md` (FR1–FR10, NFR1–NFR14), `inception/user-stories/stories.md` (US1.1–US6.3, 40 histórias), `inception/refined-mockups/mockups.md` (T1–T13) e `inception/refined-mockups/interaction-spec.md`, mais as práticas da equipe (`team.md`: fatia fina primeiro, sem o login com Google).

Uma unidade é um pedaço do produto que passa sozinho pelas etapas de Construção (desenho funcional, requisitos não funcionais, código e testes) e termina funcionando junto com o que já existe. Esta etapa decide como recortar o produto em unidades e o que depende de quê. A ordem de entrega e as prioridades ficam para o Delivery Planning.

**Proposta de partida** (usada como exemplo nas perguntas Q1 e Q2):

| Unidade | O que entrega | Histórias |
|---|---|---|
| U1 Fatia fina | Criar conta e entrar com email, espaço pessoal, registrar um gasto e vê-lo na lista, com Row Level Security, publicada na Vercel e banco em São Paulo | US1.1, US1.5, US2.1, US3.4, US4.8 (parte pessoal) |
| U2 Acesso completo | Entrar com Google, recuperar senha, sessão de 30 dias, sair, política e termos | US1.2, US1.3, US1.4, US1.6 |
| U3 Registro completo | Receita, data, descrição e organizador, desfazer, editar e excluir, não duplicar, categorias mais usadas e gestão de categorias | US2.2–US2.8 |
| U4 Recorrentes | Repetir todo mês, alterar e encerrar | US2.9, US2.10 |
| U5 Cartões e parcelados | Cartões, compra parcelada, editar e excluir a compra | US2.11–US2.13 |
| U6 Resumo do mês | Saldo, categorias, 6 meses, navegação entre meses | US3.1–US3.3 |
| U7 Organizadores compartilhados | Criar, convidar, aceitar, trocar, sair, remover, apagar, isolamento entre membros | US4.1–US4.8 |
| U8 Divisão | Renda, visibilidade, dividida/individual, cotas, renda pendente, mês passado | US5.1–US5.6 |
| U9 Privacidade e dados | Exportar CSV, excluir a conta, pedidos de titulares | US6.1–US6.3 |

---

## Q1. [Arquitetura] Como recortar o produto em unidades

O recorte define o que cada unidade entrega quando fica pronta. Recortar por jornada faz cada unidade terminar com algo que você usa no celular; recortar por componente faz cada unidade terminar com uma camada que só funciona quando as outras existirem.

A. Por jornada: cada unidade leva a tela, as regras e as tabelas de uma parte do produto, como na proposta de partida (recomendado: cada unidade é demonstrável e segue os grupos das histórias)
B. Por componente: uma unidade para cada componente de domínio (Account, Organizers, Categories, Ledger, MonthlyOverview, IncomeSplit) e outra para cada área de tela
C. Uma fundação técnica primeiro (SharedKernel, UiKit e o projeto vazio publicado) e depois as jornadas
X. Other (please specify)

[Answer]: B

## Q2. [Arquitetura] Tamanho das unidades

Cada unidade passa pelas etapas de Construção com aprovação sua. Unidades maiores significam menos rodadas e mais coisa em cada revisão; menores significam mais rodadas, cada uma mais rápida de revisar.

A. Cerca de 6 unidades maiores: a fatia fina, acesso completo, registro completo (com recorrentes, cartões e parcelados), resumo do mês, organizadores compartilhados com a divisão, e privacidade e dados
B. Cerca de 9 unidades médias, como na proposta de partida (recomendado: cada uma cabe em 1 a 2 semanas de uma pessoa e tem de 2 a 8 histórias)
C. Cerca de 13 unidades menores, separando, por exemplo, convites, categorias, desfazer e edição em unidades próprias
X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Onde nascem o SharedKernel e a UiKit

O SharedKernel (dinheiro em centavos, mês no fuso de Brasília, formatação em R$) e a UiKit (Button, BalanceCard, QuickAdd, TransactionRow e os demais padrões do Orçabeto) são usados por todas as telas. As práticas da equipe pedem que a primeira unidade seja a fatia fina de ponta a ponta.

A. Nascem dentro da fatia fina, só com o que ela usa, e cada unidade seguinte acrescenta o que precisar (recomendado: mantém a fatia fina como primeira unidade)
B. Viram uma unidade de biblioteca própria, feita antes da fatia fina (a fatia fina deixaria de ser a primeira unidade)
X. Other (please specify)

[Answer]: A

## Q4. [Produto] O aceite da política e dos termos entra na fatia fina?

A política de privacidade e os termos precisam ser aceitos, com data e versão, antes de criar a conta (US1.6, FR9.3, LGPD). A fatia fina definida pela equipe tem só criar conta e entrar com email, registrar um gasto e vê-lo na lista. Como cada merge de `develop` em `main` publica em produção, a fatia fina pode chegar à produção antes do acesso completo.

A. Fica fora: entra no Acesso completo (U2), e ninguém de fora cria conta em produção antes dele
B. Entra na fatia fina: o cadastro já tem a caixa de aceite e grava data e versão, e a leitura dos textos fica para depois
X. Other (please specify)

[Answer]: A

## Q5. [Entrega] Dependências entre unidades

Se só as dependências reais de código forem registradas, unidades independentes podem ser feitas em qualquer ordem (por exemplo, Recorrentes e Cartões, que só dependem do registro). Uma corrente única fixa a ordem já aqui.

A. Registrar só as dependências reais de código: uma unidade depende de outra apenas quando o seu código ou os seus testes precisam dela (recomendado: deixa a ordem para o Delivery Planning)
B. Encadear todas as unidades numa sequência única, cada uma dependendo da anterior
X. Other (please specify)

[Answer]: A

## Q6. [Operação] Como o produto é publicado

As práticas preveem a Vercel com dois projetos Supabase (homologação e produção) e o fluxo feature -> `develop` -> `main`. Os componentes já conversam por chamadas diretas e eventos (ADR-009).

A. Uma única aplicação web na Vercel, com a interface e os casos de uso no mesmo deploy, e um banco Supabase por ambiente; todas as unidades são módulos do mesmo repositório (recomendado: um deploy, um pipeline, cabe nos planos gratuitos)
B. Interface e servidor de API em deploys separados na Vercel, com o mesmo banco
X. Other (please specify)

[Answer]: A

## Q7. [Arquitetura] Quem implementa as reações à exclusão de conta e de organizador

Excluir a conta (US6.2) e apagar um organizador (US4.7) se propagam por eventos: cada componente apaga ou anonimiza o que é dele (ADR-009). A revisão do Domain Design apontou que a lista de quem reage a cada evento precisa ficar verificável (R-02).

A. Cada unidade implementa a reação do seu componente quando cria as tabelas dele, com o teste correspondente; a unidade Privacidade e dados faz a tela, a ordem da exclusão e o teste de ponta a ponta de que nada sobrou (recomendado: cada tabela nasce com a sua limpeza)
B. A unidade Privacidade e dados implementa todas as reações de todos os componentes de uma vez
X. Other (please specify)

[Answer]: A

## Q8. [Arquitetura] Como juntar o recorte por componente, as cerca de 6 unidades e a fatia fina

As respostas de Q1 (recortar por componente, o que dá cerca de 12 unidades: 6 componentes de domínio e 6 áreas de tela) e de Q2 (cerca de 6 unidades) não fecham juntas. Além disso, a fatia fina que as práticas da equipe põem como primeira unidade (Q3) passa por Account, Organizers, Categories, Ledger e três áreas de tela; no recorte estrito por componente, nenhuma unidade sozinha é essa fatia.

A. A fatia fina primeiro, com o mínimo de cada componente de que ela precisa, e depois uma unidade por componente de domínio, cada uma levando as suas telas: Account (acesso completo, cartões, exclusão de conta, Perfil), Organizers (organizadores compartilhados), Categories (gestão de categorias), Ledger (registro completo, recorrentes, parcelados, edição), MonthlyOverview (resumo e exportação) e IncomeSplit (divisão). São 7 unidades (recomendado: mantém o recorte por componente, fica perto de 6 e respeita a fatia fina)
B. Recorte estrito por componente, sem fatia fina: uma unidade por componente de domínio e uma por área de tela, cerca de 12 unidades, e a primeira deixa de ser a fatia fina (contraria a prática da equipe)
C. Voltar ao recorte por jornada, com cerca de 6 unidades (a opção A de Q2)
X. Other (please specify)

[Answer]: A

## Q9. [Arquitetura] Como desfazer o ciclo entre Account, Ledger e IncomeSplit

Com o recorte de Q8, a unidade Account leva os cartões e a exclusão da conta. Isso cria um ciclo de dependências: os parcelados da unidade Ledger precisam dos cartões (Ledger depende de Account), o teste de ponta a ponta da exclusão precisa conferir que a renda foi apagada (Account depende de IncomeSplit), e a divisão precisa do total de despesas divididas (IncomeSplit depende de Ledger). As dependências entre unidades não podem ter ciclos.

A. Os cartões passam para a unidade Ledger, junto com os parcelados que os usam (a entidade Card continua no componente Account); a unidade Account fica com o acesso completo, o Perfil e a exclusão da conta, e depende das outras unidades para o teste de ponta a ponta da exclusão (recomendado: os cartões só servem aos parcelados, e a exclusão é testada inteira num só lugar)
B. A exclusão da conta sai da unidade Account e vira uma oitava unidade, a última, que depende de todas; os cartões ficam na unidade Account
C. Tudo fica como em Q8, e o teste de ponta a ponta da exclusão sai das unidades: cada unidade testa só a limpeza dos próprios dados
X. Other (please specify)

[Answer]: A

## Q10. [Produto] Quando pessoas de fora podem criar conta

Em Q4 o aceite da política e dos termos ficou fora da fatia fina, e ninguém de fora cria conta em produção antes da unidade que o traz. Com Q9, essa unidade (Account) passou a depender de Categories, Organizers, Ledger e IncomeSplit por causa do teste de ponta a ponta da exclusão da conta, e virou a última unidade possível. Assim, abrir o produto para pessoas de fora espera o produto inteiro, inclusive a divisão.

A. Manter assim: pessoas de fora só criam conta quando todas as unidades estiverem prontas
B. Dividir Account em duas unidades: uma de acesso completo (Google, recuperar senha, sessão de 30 dias, sair, política e termos), que depende só da fatia fina, e uma de exclusão da conta e privacidade, que depende das outras. São 8 unidades (recomendado: o aceite pode chegar cedo, e o Delivery Planning decide quando abrir)
C. Trazer o aceite da política e dos termos (US1.6) para a fatia fina, mudando a resposta de Q4
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Recorte (Q1, Q8):** a fatia fina primeiro e depois uma unidade por componente de domínio, cada uma levando as suas telas. São 7 unidades (Q2 pedia cerca de 6).
- **Fatia fina (Q3, Q4):** U1 entrega criar conta e entrar com email, espaço pessoal, categorias padrão, registrar um gasto e vê-lo na lista do mês, com Row Level Security e testes de não membro, publicada na Vercel com o banco em São Paulo. O SharedKernel e a UiKit nascem nela, só com o que ela usa. O login com Google e o aceite da política ficam fora.
- **Unidades e tipo:** todas são `service`, porque cada uma leva regras, tabelas e telas.
  - U1 `u1-walking-skeleton`;
  - U2 `u2-categories` (gestão de categorias e as 5 mais usadas);
  - U3 `u3-organizers` (criar, convidar, aceitar, trocar, sair, remover, apagar e isolamento entre membros);
  - U4 `u4-ledger` (receita, data, descrição e organizador, desfazer, editar e excluir, não duplicar, recorrentes, cartões e parcelados);
  - U5 `u5-monthly-overview` (saldo, categorias, 6 meses, navegação entre meses, saldo no seletor e exportação CSV);
  - U6 `u6-income-split` (renda, visibilidade, dividida ou individual, cotas e mês passado);
  - U7 `u7-account` (Google, recuperar senha, sessão de 30 dias, sair, política e termos, Perfil e exclusão da conta).
- **Cartões (Q9):** ficam em U4, com os parcelados que os usam. A entidade Card continua no componente Account.
- **Dependências (Q5):** só as reais de código. U2, U3 e U4 dependem de U1; U5 e U6 dependem de U3 e U4; U7 depende de U2, U3, U4 e U6. Não há ciclos.
- **Reações (Q7):** cada unidade implementa a limpeza do seu componente para `AccountDeleted`, `OrganizerDeleted` e `MembershipEnded`, com teste; os contratos desses eventos nascem na fatia fina. U7 faz a tela, a ordem da exclusão e o teste de ponta a ponta de que nada sobrou.
- **Abertura (Q10):** pessoas de fora só criam conta quando todas as unidades estiverem prontas, porque o aceite da política está em U7.
- **Publicação (Q6):** uma única aplicação web na Vercel, com a interface e os casos de uso no mesmo deploy e um banco Supabase por ambiente; todas as unidades são módulos do mesmo repositório.

- Looks correct
- Request changes

[Answer]: Looks correct
