# Unidades de Trabalho — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Componentes e decisões: `inception/domain-design/components.md` (14 componentes, 12 entidades) e `inception/domain-design/decisions.md` (ADR-001 a ADR-010, mais os pontos para as etapas seguintes).
- Requisitos: `inception/requirements-analysis/requirements.md` (FR1–FR10, NFR1–NFR14).
- Histórias: `inception/user-stories/stories.md` (US1.1–US6.3).
- Telas e interação: `inception/refined-mockups/mockups.md` (T1–T13) e `inception/refined-mockups/interaction-spec.md` (QuickAdd, TransactionRow, BalanceCard, OrganizerSwitcher, IncomeDialog, ConfirmDialog, MonthNav, CategoryBars, MonthlyBars).
- Práticas da equipe: `team.md`, com a fatia fina primeiro e sem o login com Google.
- Respostas Q1–Q10 de `units-generation-questions.md`, confirmadas no resumo.

## Como as unidades foram recortadas

- **Fatia fina primeiro (Q3, Q8):** a U1 é a menor fatia integrada de ponta a ponta. Ela tem o mínimo de cada componente de que precisa, e o SharedKernel e a UiKit nascem nela.
- **Uma unidade por componente de domínio (Q1, Q8):** depois da fatia fina vem uma unidade para cada componente de domínio de `components.md` (Categories, Organizers, Ledger, MonthlyOverview, IncomeSplit e Account). Cada uma leva as telas da sua área.
- **Componentes que vários usam:** uma unidade pode acrescentar código a um componente que não é o seu. Quando faz isso, o trecho fica dito nas responsabilidades dela, como os cartões, que a U4 faz no componente Account (Q9).
- **Publicação (Q6):** todas as unidades são módulos de uma única aplicação web, publicada na Vercel. A interface e os casos de uso vão no mesmo deploy, e há um banco Supabase por ambiente: homologação e produção, com produção em `sa-east-1`. Nenhuma unidade é publicada sozinha.
- **Reações aos eventos (Q7):** cada unidade implementa a limpeza do seu componente para `AccountDeleted`, `OrganizerDeleted` e `MembershipEnded`, com teste. Os contratos desses eventos nascem na U1 (ADR-009).
- **Tipo:** todas as unidades são `service`, porque cada uma tem regras de domínio, tabelas com Row Level Security e telas.

## Resumo

| Unit ID | Directory | Nome | Tipo | Publicação | Tamanho |
|---|---|---|---|---|---|
| U1 | `u1-walking-skeleton` | Fatia fina | service | shared | L |
| U2 | `u2-categories` | Categorias | service | shared | S |
| U3 | `u3-organizers` | Organizadores compartilhados | service | shared | L |
| U4 | `u4-ledger` | Registro completo, recorrentes, cartões e parcelados | service | shared | XL |
| U5 | `u5-monthly-overview` | Resumo do mês e exportação | service | shared | M |
| U6 | `u6-income-split` | Divisão proporcional à renda | service | shared | L |
| U7 | `u7-account` | Acesso completo, Perfil e exclusão da conta | service | shared | M |

**Publicação `shared`:** a unidade é publicada dentro da aplicação única, com as demais.

**Tamanho:** é uma estimativa relativa:
- S: até 3 dias;
- M: cerca de 1 semana;
- L: 1 a 2 semanas;
- XL: mais de 2 semanas.

---

## U1 — Fatia fina (`u1-walking-skeleton`)

**Descrição:** a menor fatia integrada que prova que as peças se conectam, como as práticas da equipe definem:
- criar conta e entrar com email;
- ter o espaço pessoal pronto;
- registrar um gasto e vê-lo na lista do mês;
- Row Level Security ativo, com a aplicação publicada na Vercel e o banco em São Paulo.

**Limites:**
- Fica fora: o login com Google, a recuperação de senha, a sessão de 30 dias, sair, a política e os termos (U7), o resumo do mês (U5) e qualquer organizador compartilhado (U3).
- Só se registra uma saída pelo caminho mínimo. Receita, data, descrição e organizador escolhidos ficam para a U4.

**Responsabilidades:**
- **Projeto e publicação:**
  - a aplicação web única com os módulos de cada componente, nas três camadas do ADR-001 (domínio em TypeScript puro, aplicação e infraestrutura);
  - a publicação na Vercel;
  - os dois projetos Supabase, com o banco de produção em `sa-east-1` (NFR6);
  - os segredos só no ambiente (NFR4);
  - o registro de erros com hora e tipo, sem dados pessoais nem valores (NFR13).
- **SharedKernel:**
  - `Money` em centavos inteiros (NFR5);
  - `MonthRef` no fuso America/Sao_Paulo (FR7.6);
  - a formatação `R$ 1.234,56` (FR10.1);
  - a leitura do valor digitado em centavos.
  - O dia efetivo no mês e a divisão exata entram na U4, quando as séries e as parcelas precisarem deles.
- **UiKit:**
  - os tokens do Orçabeto nos temas claro e escuro, seguindo o aparelho (`mockups.md`, Q2), com um único seletor de tema;
  - a coluna central de até 480 px no computador (FR10.2);
  - Button, o campo de valor que nunca passa de 2 casas (AC2.1.3), QuickAdd no caminho mínimo e TransactionRow;
  - os estados de vazio, carregando e erro (FR10.3);
  - WCAG 2.1 AA nesses componentes (NFR8).
- **Account (mínimo):**
  - cadastro com email e senha e confirmação por link (FR1.1);
  - a mensagem que não revela se o email existe (AC1.1.3);
  - a entrada com email;
  - o perfil com nome e email;
  - a publicação de `AccountActivated` uma única vez por pessoa.
- **Organizers (mínimo):**
  - a criação do espaço "Pessoal" ao receber `AccountActivated`, sem duplicar (FR1.6, AC1.5.2);
  - `Organizer` e `Membership`;
  - o último organizador usado;
  - a regra de participação ativa que as políticas de Row Level Security de todas as tabelas consultam (FR6.8, NFR3).
- **Categories (mínimo):** a lista padrão de despesa e de receita criada ao receber `OrganizerCreated` (FR3.1), e a conferência de que a categoria é ativa, do organizador e do tipo certo.
- **Ledger (mínimo):**
  - `Transaction` com tipo, valor em centavos, categoria, data de hoje e participação autora (FR2.1, FR2.5, ADR-004);
  - o registro de uma saída pelo caminho mínimo (FR2.2);
  - a lista dos lançamentos do mês, do mais recente ao mais antigo, agrupada por dia, carregando 50 por vez (FR7.5).
- **Contratos dos eventos:**
  - o mecanismo de publicação e assinatura dentro da aplicação;
  - os contratos (nome e conteúdo) de `AccountActivated`, `AccountDeleted`, `OrganizerCreated`, `OrganizerDeleted` e `MembershipEnded`, para que as unidades seguintes implementem as suas reações sem depender umas das outras (Q7, ADR-009);
  - a entrega confiável dos eventos fica para o NFR Design (`decisions.md`).
- **Telas:**
  - T1 só com email, com a validação e a mensagem de email não confirmado (AC1.1.2);
  - T3 com a lista e o vazio "Nenhum lançamento ainda. Toque em + para registrar o primeiro." (AC1.5.1);
  - T4 no caminho mínimo (valor, Saída, categoria e Registrar), que fecha com o toast "Gasto registrado.";
  - T5 com a lista do mês, a barra de abas só com Lançamentos e o botão flutuante (+);
  - o topo com o nome do organizador atual e o acesso ao Perfil;
  - o Perfil (T13) só com nome e email, onde as unidades seguintes acrescentam os seus itens.
- **Isolamento:** Row Level Security em toda tabela criada, e testes que leem e escrevem como não membro e devem falhar (NFR3, AC4.8.2).

**Notas de implementação:**
- **Row Level Security:** as políticas consultam a tabela de participações de Organizers. Esse é o único ponto em que um componente depende das tabelas de outro, e só por meio das políticas, não do código (R-04 da revisão do Domain Design).
- **Primeira medida de desempenho:** NFR1 (3 segundos no 4G) é medido no início e no registro rápido, e serve de referência para as outras unidades.
- **Demonstração e conferência:** o Delivery Planning confirma qual demonstração e qual conferência integrada aprovam a fatia fina.

---

## U2 — Categorias (`u2-categories`)

**Descrição:** a gestão das categorias de cada organizador e a ordem das categorias no registro rápido.

**Limites:** a lista padrão e a conferência da categoria já existem desde a U1. A U2 não mexe nos lançamentos.

**Responsabilidades:**
- **Gestão das categorias (FR3.2, FR3.3):**
  - criar, renomear, arquivar e restaurar categorias no organizador;
  - recusar nomes repetidos, sem diferença de maiúsculas e acentos ("Essa categoria já existe", AC2.8.3);
  - manter a categoria arquivada fora das opções de registro, mas visível em lançamentos e resumos antigos.
- **Ordem no registro rápido (FR3.4, AC2.7.3):** a regra das 5 categorias mais usadas pela pessoa naquele organizador, com "Mais" para a lista completa e a ordem da lista padrão quando ainda não há uso.
  - A RecordArea pede as contagens de uso a uma leitura que a U2 acrescenta ao componente Ledger e as entrega à regra de Categories. Assim não há ciclo entre os dois (ADR-007).
- **Reação:** apagar as categorias de um organizador ao receber `OrganizerDeleted` (Q7).
- **Telas:**
  - T10 (Categorias do organizador), aberta pelo item "Categorias" do Perfil;
  - os chips das 5 mais usadas e "Mais" no QuickAdd (T4).

**Notas de implementação:** testes de não membro para criar, renomear e arquivar (NFR3).

---

## U3 — Organizadores compartilhados (`u3-organizers`)

**Descrição:** criar organizadores, convidar e aceitar membros, trocar de organizador, sair, remover e apagar, com o isolamento entre membros e não membros.

**Limites:**
- O saldo do mês no seletor é calculado pela U5.
- A aba Divisão é da U6.
- A exclusão da conta e a sua tela são da U7; aqui fica a reação de Organizers a ela.

**Responsabilidades:**
- **Criar e trocar:**
  - criar um organizador informando só o nome, com quem cria como dono, publicando `OrganizerCreated` (FR6.1);
  - o seletor de organizadores no topo (OrganizerSwitcher), com a criação de um novo e a troca, que atualiza o último usado (FR6.7, FR2.1).
- **Convites (FR6.2, FR6.3):**
  - convidar por email, reenviar, cancelar e expirar em 7 dias;
  - aceitar só com o email convidado ("Este convite foi enviado para ana@email.com");
  - a faixa "Rafa convidou você para Casa" na tela de entrada (T1).
- **Membros (FR6.4, FR6.5):**
  - papéis de dono e membro;
  - sair e remover, sendo que só o dono remove (AC4.6.2);
  - a participação vira "ex-membro", perdendo o vínculo com a pessoa e o nome, e publica `MembershipEnded`;
  - o dono não sai sem apagar o organizador.
- **Apagar o organizador (FR6.6):** a confirmação com quantos lançamentos e membros serão afetados, e a publicação de `OrganizerDeleted`.
- **Reação a `AccountDeleted` (Q7):**
  - as participações da pessoa viram ex-membro;
  - a posse passa ao membro ativo mais antigo e, sem outros membros, o organizador é apagado;
  - o espaço pessoal é apagado.
- **Autor:** o autor do lançamento aparece em organizadores compartilhados, e "ex-membro" quando for o caso (FR2.5, AC6.2.2).
- **Telas:**
  - T12 (Membros);
  - a aba Membros;
  - o OrganizerSwitcher;
  - o autor na TransactionRow;
  - os diálogos de confirmação (ConfirmDialog) para sair, remover e apagar.
- **Isolamento entre membros (FR6.8, AC4.8.1):** quem não é membro recebe "não encontrado" ao abrir, listar ou alterar qualquer dado do organizador, com testes de não membro em todas as tabelas de Organizers (NFR3).

**Notas de implementação:**
- **Provedor de email:** o provedor do email de convite e o seu limite no plano gratuito precisam ser escolhidos aqui (R-06 da revisão do Domain Design; `requirements.md`, perguntas em aberto).
- **Nome de exibição:** o Functional Design desta unidade diz qual cópia do nome de exibição é a fonte da verdade (R-06).

---

## U4 — Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

**Descrição:** tudo o que o componente Ledger faz além do caminho mínimo da U1, mais os cartões que os parcelados usam (Q9).

**Limites:**
- A marca "dividida/individual" e a escolha entre as duas são da U6.
- O resumo do mês e a exportação são da U5.

**Responsabilidades:**
- **Registro completo:**
  - registrar receita (FR2.1, AC2.2.1);
  - mudar data, descrição (até 140 caracteres) e organizador na linha "Hoje · Casa" (US2.3).
- **Desfazer (FR2.3):** o toast com "Desfazer" por 5 segundos.
- **Editar e excluir (FR2.4):**
  - a tela própria (T6), com "Descartar alterações?";
  - a confirmação de exclusão (ConfirmDialog).
- **Não duplicar e não perder (FR2.6, FR2.7):**
  - a chave de idempotência gerada pelo formulário;
  - "Salvando…" durante o envio;
  - a manutenção do que foi digitado, com "Tentar de novo".
- **Recorrentes (FR4.1–FR4.5):**
  - "Repetir todo mês";
  - as ocorrências no dia efetivo do mês;
  - "só este mês" e "este e os próximos";
  - encerrar a partir de um mês;
  - a marca "recorrente" na lista;
  - a lista de recorrentes (T11), aberta pelo Perfil.
- **Garantir o mês:** um caso de uso explícito do Ledger que grava, de forma idempotente e segura contra dois membros abrindo o mesmo mês ao mesmo tempo, as ocorrências recorrentes de um mês (ADR-003).
  - Quem o chama: a lista do mês, o resumo e a exportação (U5) e a divisão (U6). O Functional Design desta unidade define o intervalo de meses que a exportação garante (R-01 da revisão do Domain Design).
- **Cartões (FR5.1, Q9):**
  - a entidade `Card` no componente Account, por pessoa;
  - o cadastro com nome e dia de fechamento de 1 a 31;
  - a tela T9, aberta pelo Perfil e por cima do registro (AC2.12.4);
  - nenhum outro membro vê os cartões de alguém.
- **Parcelados (FR5.2–FR5.7):**
  - de 2 a 24 vezes;
  - o mês da primeira parcela pelo fechamento do cartão;
  - o valor arredondado para baixo, com a sobra na última parcela;
  - a marca "n/N";
  - a prévia "10 parcelas de R$ 150,00, de nov/2026 a ago/2027";
  - a edição e a exclusão de todas as parcelas.
- **SharedKernel:** o dia efetivo no mês e a divisão exata de um valor em partes.
- **Reações (Q7):**
  - apagar lançamentos, séries e compras ao receber `OrganizerDeleted`;
  - apagar os cartões da pessoa ao receber `AccountDeleted`.
- **Telas:**
  - T4 com "Entrada", a linha "Hoje · Casa", "Mais opções" (descrição, "Repetir todo mês", "Parcelar no cartão") e a prévia;
  - T5 com as marcas "recorrente" e "n/N";
  - T6 com as variações de recorrente e de parcelada;
  - T9 e T11;
  - os itens "Cartões" e "Lançamentos recorrentes" no Perfil.

**Notas de implementação:**
- **Cartão apagado:** o Functional Design desta unidade decide se um cartão em uso pode ser apagado ou arquivado, e como a edição de uma compra parcelada se comporta sem ele (R-05 da revisão do Domain Design).
- **Testes de "Hoje · Casa":** a escolha de organizador só aparece com mais de um organizador. Os testes criam o segundo organizador direto nas tabelas da U1, sem depender da U3.
- **Isolamento:** testes de não membro para lançamentos, séries e compras, e testes por pessoa para os cartões (NFR3).

---

## U5 — Resumo do mês e exportação (`u5-monthly-overview`)

**Descrição:** o componente MonthlyOverview, que só lê, com o saldo, os gastos por categoria, os 6 meses, o saldo no seletor e a exportação CSV.

**Limites:** não grava nada além do que "garantir o mês" (U4) grava antes de ler. Nunca chama IncomeSplit (ADR-005).

**Responsabilidades:**
- **Totais do mês (FR7.1–FR7.4):**
  - saldo, entradas (+) e saídas (−) do mês, com o BalanceCard no início (T3) e no Resumo;
  - os gastos por categoria, com percentuais que somam 100% e a sobra em "Outras" (CategoryBars);
  - entradas e saídas dos últimos 6 meses, com a tabela equivalente (MonthlyBars);
  - a navegação entre meses (MonthNav) no Resumo e na lista.
- **Saldo no seletor (FR6.7):** o saldo do mês de cada organizador, mostrado no OrganizerSwitcher.
- **Exportação CSV (FR9.1):**
  - os lançamentos de todos os organizadores da pessoa, com data, organizador, tipo, categoria, valor, descrição e quem registrou;
  - nenhuma renda no arquivo;
  - as células que começam por "=", "+", "-" ou "@" ficam como texto (AC6.1.3);
  - o item "Exportar meus dados (CSV)" no Perfil.
- **Desempenho (NFR1):** os totais vêm de consultas agregadas no banco, sob Row Level Security.
- **Telas:**
  - T7 (Resumo) e a aba Resumo;
  - o BalanceCard em T3;
  - a MonthNav em T5;
  - o saldo no OrganizerSwitcher.

**Notas de implementação:**
- **Leitor de tela:** o gráfico por categoria é lido com nome, valor e percentual (AC3.2.3).
- **Isolamento:** testes de não membro para as leituras e para a exportação (AC4.8.1, AC6.1.1).

---

## U6 — Divisão proporcional à renda (`u6-income-split`)

**Descrição:** o componente IncomeSplit e a aba Divisão: renda do mês, visibilidade, despesas divididas ou individuais e cotas.

**Limites:** só existe em organizadores com 2 ou mais membros ativos (FR8.9).

**Responsabilidades:**
- **Renda do mês (FR8.1, FR8.2, FR8.8):**
  - a renda maior que zero, com a do mês anterior sugerida (IncomeDialog);
  - o aviso dentro do produto de quem ainda não informou.
- **Visibilidade (FR8.3, NFR7):**
  - "só a proporção" como padrão, ou o valor;
  - o aviso de dedução quando há exatamente 2 membros;
  - o registro da base legal do uso da renda.
- **Dividida ou individual (FR8.4):**
  - a escolha no QuickAdd ("Mais opções") e na edição (T6), com "dividida" como padrão em organizador compartilhado;
  - a marca na lista (T5).
- **Cotas (FR8.5–FR8.7):**
  - proporção e cota exatas em centavos, com a sobra no membro de maior proporção e, no empate, em quem informou primeiro;
  - nenhuma cota enquanto falta a renda de alguém, mostrando quem falta;
  - o aviso antes de mudar a renda de um mês passado.
- **Acesso restrito às rendas (ADR-005):** o único caminho privilegiado, que lê as rendas do organizador só para o cálculo e devolve proporções, "informada" ou "falta", cotas e o valor de quem escolheu mostrar.
  - A renda escondida nunca sai do servidor e nunca entra em logs nem na exportação (NFR7, NFR13).
- **Reações (Q7):** apagar a renda e a preferência da participação ao receber `MembershipEnded` ou `OrganizerDeleted`.
- **Telas:**
  - T8 e a aba Divisão;
  - o IncomeDialog;
  - a faixa de renda pendente;
  - a opção "Dividida / Individual" em T4 e T6;
  - a marca "dividida/individual" em T5.

**Notas de implementação:**
- **Divisão de meses passados:** o Functional Design desta unidade decide se a divisão de meses encerrados é guardada como resultado quando um membro sai, e qual componente é dono desse dado (R-03 da revisão do Domain Design).
- **Testes de vazamento:** testes automatizados mostram que um membro nunca recebe a renda escondida de outro.
- **Forma do acesso:** a forma do acesso restrito fica para o NFR Design.

---

## U7 — Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Descrição:** o resto do componente Account e das telas de entrada e de Perfil, incluindo a exclusão da conta.

**Limites:** os cartões ficaram na U4 (Q9). Pessoas de fora só criam conta em produção quando esta unidade, e com ela todas as outras, estiver pronta, porque o aceite da política está aqui (Q4, Q10).

**Responsabilidades:**
- **Acesso completo:**
  - entrar com Google, tratando o mesmo email como a mesma pessoa (FR1.2);
  - recuperar a senha por link de uso único (FR1.3, T2);
  - a sessão de até 30 dias sem uso, e sair, que invalida a sessão no aparelho (FR1.4, FR1.5, NFR14).
- **Política e termos (FR9.3):** acessíveis antes de criar a conta, sem perder o que foi digitado, com o aceite registrado com data e versão. Sem o aceite, a conta não é criada.
- **Perfil (T13):**
  - Tema (Automático, Claro, Escuro);
  - "Privacidade e dados", com a política, os termos, o email para pedidos de titulares e o prazo de resposta (FR9.4);
  - Sair;
  - Excluir minha conta.
- **Exclusão da conta (FR9.2):**
  - a confirmação que lista o que será apagado e exige digitar "EXCLUIR";
  - apagar o perfil e os aceites;
  - publicar `AccountDeleted`;
  - a ordem da exclusão e a garantia de que ela só termina quando todas as reações terminarem (ADR-009, R-02 da revisão do Domain Design).
- **Teste de ponta a ponta da exclusão (Q7, Q9):** depois de excluir a conta, não sobra perfil, aceite, cartão, renda, espaço pessoal nem dado do espaço pessoal, e os lançamentos em organizadores compartilhados aparecem como "ex-membro" com os totais iguais (AC6.2.2, AC6.2.3).
- **Telas:**
  - T1 com "Entrar com Google" e a caixa de aceite;
  - T2;
  - os itens de T13 listados acima.

**Notas de implementação:**
- **Lista de reações:** o teste de ponta a ponta usa as reações da U2, da U3, da U4 e da U6. A lista de quem reage a cada evento fica registrada no Contract Design.
- **Fonte do email:** o email de Account vem do provedor de autenticação; o Functional Design diz qual cópia do nome e do email é a fonte da verdade (R-06).

---

## O que cada unidade não leva

- **Teste de uso:** NFR2 (registrar em menos de 10 segundos) é uma hipótese validada em teste de uso com pessoas antes do lançamento. A U1 e a U4 constroem o caminho, mas a medida não é feita dentro de uma unidade.
- **Escala, qualidade e backup:** NFR10, NFR11 e NFR12 valem para todas as unidades e são tratados nas etapas de requisitos não funcionais, de CI e de operação.
- **Acessibilidade:** NFR8 (WCAG 2.1 AA) vale para as telas de todas as unidades.
