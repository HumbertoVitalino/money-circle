# Plano de Bolts — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Unidades e dependências: `inception/units-generation/unit-of-work.md`, `unit-of-work-dependency.md` e `unit-of-work-story-map.md`.
- Contratos e perguntas em aberto: `inception/contract-design/contract-summary.md`.
- Componentes: `inception/domain-design/components.md`.
- Requisitos, histórias e telas: `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md` e `inception/refined-mockups/mockups.md`.
- Práticas: `inception/practices-discovery/team-practices.md`.
- Respostas Q1–Q8 de `delivery-planning-questions.md`.

**Termos usados aqui:**
- **Bolt:** uma passada de construção sobre um pedaço do trabalho. Ela termina em algo que roda, com testes e com a sua aprovação. Neste plano, cada Bolt é uma unidade (Q2).
- **Fatia fina (walking skeleton):** o primeiro Bolt, a menor fatia de ponta a ponta que prova que as peças se conectam.
- **Hipótese de confiança:** o que entregar o Bolt prova, ou desmente.

**Como os Bolts são construídos:**
- **Ordem (Q1, Q8):** valor primeiro, respeitando as dependências entre unidades.
- **Execução (Q3):** um Bolt de cada vez, unidade por unidade e em série, com a sua aprovação ao fim de cada unidade. É como a Construção já está configurada.
- **Branches:** cada Bolt nasce numa branch a partir de `develop` e volta para `develop` por pull request, com o CI verde (`team-practices.md`).
- **Homologação:** o merge em `develop` publica em homologação.
- **Produção:** fica fechada para pessoas de fora até o fim do B7 (Q10 do Units Generation).

## Sequência

| Ordem | Bolt | Unidade | Fatia fina | Depende de (unidades) |
|---|---|---|---|---|
| 1 | B1 Fatia fina | U1 `u1-walking-skeleton` | sim | — |
| 2 | B2 Categorias | U2 `u2-categories` | não | U1 |
| 3 | B3 Registro completo | U4 `u4-ledger` | não | U1 |
| 4 | B4 Organizadores compartilhados | U3 `u3-organizers` | não | U1 |
| 5 | B5 Resumo e exportação | U5 `u5-monthly-overview` | não | U3, U4 |
| 6 | B6 Divisão | U6 `u6-income-split` | não | U3, U4 |
| 7 | B7 Conta, Perfil e exclusão | U7 `u7-account` | não | U2, U3, U4, U6 |

Cada unidade vem depois de todas as unidades de que depende. A sequência respeita o grafo de `unit-of-work-dependency.md`.

---

## B1 — Fatia fina (U1 `u1-walking-skeleton`) — walking skeleton

**O que entrega:** criar conta e entrar com email, o espaço "Pessoal" pronto, registrar um gasto pelo caminho mínimo e vê-lo na lista do mês. Tudo com Row Level Security, publicado na Vercel, com o banco em São Paulo.

**Partes da arquitetura que prova:**
- **Camadas:** as três camadas de cada componente (ADR-001).
- **Portas:** as portas TypeScript no mesmo processo (contratos 1 a 4).
- **Eventos:** o mecanismo de eventos na mesma transação (contrato 5), com `AccountActivated` criando o espaço pessoal e `OrganizerCreated` criando as categorias padrão.
- **Base comum:** o `Result` e os pontos de extensão da interface (contratos 7 e 8).
- **Isolamento:** o Row Level Security com a participação.
- **Publicação:** na Vercel, com os dois projetos Supabase.

**Pré-requisitos:**
- **Transação com a sessão da pessoa:** decidir como abrir uma transação no banco com a sessão da pessoa, que é a primeira pergunta em aberto do Contract Design. O NFR Design desta unidade resolve isso antes do código.
- **Contas e projetos:** os projetos Supabase de homologação e de produção (`sa-east-1`), o projeto na Vercel e o repositório no GitHub com `develop` e `main` protegidas (`external-dependency-map.md`).

**Definição de pronto:**
- **Histórias:** US1.1, US1.5, US2.1, US3.4 (parte da U1) e US4.8 (parte pessoal), com os critérios de aceitação cobertos pelos testes.
- **Isolamento:** toda tabela criada tem Row Level Security e testes de não membro que falham ao ler e ao escrever (NFR3).
- **Comando de conferência:** `npm run verify` existe e passa, rodando tipos, lint, testes com pelo menos 80% de cobertura de linhas e o teste de ponta a ponta (Q7).
- **Publicação:** a aplicação está publicada em homologação a partir de `develop`, com o banco de produção criado em `sa-east-1`.
- **Desempenho:** o início e o registro rápido ficam utilizáveis em até 3 segundos no 4G (NFR1). É a primeira medida de referência.
- **Erros:** o registro de erros não contém nome, email nem valores (NFR13).

**Hipótese de confiança:** as camadas, a transação com a sessão da pessoa, o Row Level Security e a publicação nos planos gratuitos funcionam juntas, e uma pessoa registra um gasto e o vê na lista sem nenhuma outra unidade.

**Demonstração esperada (Q6):** em homologação na Vercel, você:
1. cria uma conta com email;
2. confirma o email pelo link;
3. vê o espaço "Pessoal" vazio, com "Nenhum lançamento ainda. Toque em + para registrar o primeiro.";
4. registra R$ 50,00 em Alimentação e o vê no topo da lista com a data de hoje.

**Conferência integrada (Q6):** `npm run verify` roda:
- os testes de unidade do domínio;
- os testes de integração contra um banco Supabase local, incluindo os testes de não membro;
- um teste de ponta a ponta no navegador que faz o mesmo caminho da demonstração.

**Aprovação:** sua, no checkpoint da fatia fina. Só depois dela entram as outras unidades (`team-practices.md`).

## B2 — Categorias (U2 `u2-categories`)

**O que entrega:**
- criar, renomear, arquivar e restaurar categorias;
- as 5 mais usadas no registro rápido;
- a limpeza das categorias quando um organizador é apagado.

**Definição de pronto:**
- **Histórias:** US2.7 e US2.8 cobertas, e a parte da U2 em US4.7 e US6.2.
- **Isolamento:** testes de não membro para criar, renomear e arquivar.
- **Conferência:** `npm run verify` passa.

**Hipótese de confiança:** a regra de ordem recebe as contagens de uso do Ledger sem criar um ciclo entre Categories e Ledger (ADR-007), e os pontos de extensão do QuickAdd e do Perfil recebem uma unidade nova sem editar o código das outras.

**Demonstração esperada:**
1. Você cria "Pet" em Categorias, pelo Perfil.
2. Você registra dois gastos em "Pet" e vê "Pet" entre as 5 primeiras no registro rápido.
3. Você arquiva "Pet": ela some das opções de registro, mas continua nos lançamentos antigos.

## B3 — Registro completo (U4 `u4-ledger`)

**O que entrega:**
- receita;
- data, descrição e organizador no registro;
- desfazer;
- editar e excluir;
- não duplicar e não perder o que foi digitado;
- recorrentes, com "garantir o mês";
- cartões e parcelados;
- as marcas "recorrente" e "n/N";
- as reações de Ledger aos eventos.

**Definição de pronto:**
- **Histórias:** US2.2–US2.6 e US2.9–US2.13 cobertas, e a parte da U4 em US3.4, US4.7 e US6.2.
- **Regras com teste:**
  - "garantir o mês" é idempotente e não duplica ocorrências quando é chamado duas vezes ao mesmo tempo;
  - as parcelas somam exatamente o total (NFR5);
  - o mês da primeira parcela segue o fechamento do cartão.
- **Decisões do Functional Design:** o Functional Design decidiu o intervalo de meses que a exportação garante (R-01 do Domain Design) e o que acontece com um cartão em uso (R-05 do Domain Design).
- **Conferência:** `npm run verify` passa.

**Hipótese de confiança:** o maior componente do produto cabe num Bolt. As edições em grupo ("este e os próximos", todas as parcelas) são atômicas, e o Controle pessoal fica usável no dia a dia.

**Demonstração esperada:**
1. Você registra o salário como receita.
2. Você marca o aluguel como "Repetir todo mês" e o vê no mês seguinte.
3. Você cadastra o "Nubank" com fechamento no dia 5 e registra uma compra de R$ 100,00 em 3x, com parcelas de R$ 33,33, R$ 33,33 e R$ 33,34.
4. Você desfaz um registro em até 5 segundos.
5. Você toca duas vezes em Registrar e vê um lançamento só.

**Atenção:** é o maior Bolt (XL, 13 histórias). A revisão do Units Generation sugeriu dividi-lo (R-02 daquela revisão), e você decidiu manter a U4 inteira (Q2). O Functional Design da U4 organiza o trabalho na ordem interna de `unit-of-work-story-map.md`.

## B4 — Organizadores compartilhados (U3 `u3-organizers`)

**O que entrega:**
- criar organizadores;
- o seletor;
- convidar e aceitar por email;
- sair, remover e apagar;
- o autor e "ex-membro" na lista;
- a reação de Organizers a `AccountDeleted`.

**Definição de pronto:**
- **Histórias:** US4.1–US4.8 cobertas, e a parte da U3 em US6.2.
- **Isolamento:** quem não é membro recebe "não encontrado" em todas as tabelas de Organizers, com testes. Um membro que não é dono não remove ninguém (AC4.6.2).
- **Provedor de email:** o provedor do email de convite foi escolhido e o seu limite no plano gratuito foi conferido (R-06 do Domain Design).
- **Organizador grande:** apagar um organizador com muitos lançamentos cabe no tempo máximo de execução da Vercel (pergunta em aberto do Contract Design).
- **Conferência:** `npm run verify` passa.

**Hipótese de confiança:** o isolamento entre membros de um organizador compartilhado se mantém nas duas barreiras, o caso de uso e o Row Level Security, e convidar por email funciona dentro dos limites do plano gratuito.

**Demonstração esperada:**
1. Você cria "Casa" e convida um segundo email.
2. A segunda conta aceita o convite e vê a "Casa" no seletor.
3. Uma terceira conta tenta abrir a "Casa" e recebe "não encontrado".
4. A segunda conta sai, e os lançamentos dela aparecem como "ex-membro".

## B5 — Resumo e exportação (U5 `u5-monthly-overview`)

**O que entrega:**
- o saldo do mês no início e no Resumo;
- os gastos por categoria, com percentuais que somam 100%;
- os 6 meses;
- a navegação entre meses;
- o saldo de cada organizador no seletor;
- a exportação CSV sem renda.

**Definição de pronto:**
- **Histórias:** US3.1–US3.3 e US6.1 cobertas, e a parte da U5 em US4.4.
- **Desempenho:** o início e o Resumo ficam utilizáveis em até 3 segundos no 4G (NFR1).
- **Exportação:** a exportação nunca traz renda. Uma célula que começa com "=" vira texto. Um não membro nunca entra no arquivo.
- **Conferência:** `npm run verify` passa.

**Hipótese de confiança:** os totais calculados no banco, sob Row Level Security, cabem em 3 segundos, e o Controle pessoal fica completo.

**Demonstração esperada:**
1. Você abre novembro e vê o saldo, as entradas e as saídas, os gastos por categoria e os 6 meses, com a tabela equivalente.
2. Você vê no seletor o saldo de "Pessoal" e de "Casa".
3. Você exporta o CSV e o abre numa planilha.

## B6 — Divisão (U6 `u6-income-split`)

**O que entrega:**
- a renda do mês e a sua visibilidade;
- despesas divididas ou individuais;
- as cotas, inclusive o mês com renda faltando e a correção de um mês passado;
- a limpeza da renda de quem sai.

**Definição de pronto:**
- **Histórias:** US5.1–US5.6 cobertas, e a parte da U6 em US3.4, US4.5, US4.6, US4.7 e US6.2.
- **Privacidade da renda:** testes automatizados mostram que um membro nunca recebe a renda escondida de outro, e nenhuma renda aparece em logs, erros ou na exportação.
- **Mês passado:** o Functional Design decidiu o que acontece com a divisão de meses passados quando alguém sai (R-03 do Domain Design).
- **Conferência:** `npm run verify` passa.

**Hipótese de confiança:** o único acesso restrito às rendas calcula as cotas sem expor a renda escondida, e as cotas fecham ao centavo.

**Demonstração esperada:**
1. Na "Casa", você informa R$ 6.000,00 e a segunda conta informa R$ 4.000,00, com "só a proporção".
2. Com R$ 3.200,00 em despesas divididas, as cotas aparecem como 60% / R$ 1.920,00 e 40% / R$ 1.280,00.
3. A segunda conta não vê o valor da sua renda.

## B7 — Conta, Perfil e exclusão (U7 `u7-account`)

**O que entrega:**
- entrar com Google;
- recuperar a senha;
- a sessão de 30 dias e sair;
- a política e os termos com aceite;
- o Perfil com tema e "Privacidade e dados";
- a exclusão da conta com o teste de ponta a ponta.

**Pré-requisitos:**
- **Textos legais:** os textos da política de privacidade e dos termos de uso escritos por você (Q4).
- **Google:** o cliente OAuth do Google configurado (`external-dependency-map.md`).

**Definição de pronto:**
- **Histórias:** US1.2, US1.3, US1.4, US1.6 e US6.3 cobertas, e a parte da U7 em US6.2.
- **Exclusão da conta:** o teste de ponta a ponta mostra que nada sobra, nem perfil, aceite, cartão, renda, espaço pessoal ou dado do espaço pessoal, e que os lançamentos compartilhados ficam como "ex-membro" com os totais iguais.
- **Remoção no Supabase Auth:** o Functional Design decidiu o que acontece quando a remoção da conta falha depois da gravação (pergunta em aberto do Contract Design).
- **Conferência:** `npm run verify` passa.

**Hipótese de confiança:** a exclusão da conta atende a LGPD de ponta a ponta, e o produto está pronto para abrir a pessoas de fora.

**Demonstração esperada:**
1. Você cria uma conta aceitando a política.
2. Você entra com Google e recupera uma senha.
3. Você exclui uma conta de teste que participava da "Casa", digitando "EXCLUIR".
4. Na "Casa", os lançamentos dela aparecem como "ex-membro".
5. O email e a senha dela não entram mais.

**Depois do B7:**
- **Abertura:** com o B7 aprovado, o merge de `develop` em `main` abre a produção a pessoas de fora.
- **Teste de uso:** a validação com pelo menos 5 pessoas do tempo de registro (NFR2, AC2.1.4) acontece depois desta abertura e fica fora dos Bolts.
