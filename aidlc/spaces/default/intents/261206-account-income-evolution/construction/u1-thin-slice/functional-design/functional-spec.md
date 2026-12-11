# Especificação funcional — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U1, e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/user-stories/stories.md` (stories): esta unidade implementa US1.1, US1.2 e US1.5, e a parte dela em US7.1 e US7.2;
- `inception/requirements-analysis/requirements.md` (requirements): FR1, FR4, FR5 e FR17;
- `inception/refined-mockups/mockups.md`: R3 (parte das fontes), R8 (aba Divisão) e R9 (registro rápido só com gasto);
- `inception/domain-design/components.md` (components): ADR-016, ADR-017 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 2, 10, 11 e 16;
- `entities.md` e `rules.md` deste desenho, que são a fonte da verdade dos dados e das regras;
- respostas Q1 a Q4 de `functional-design-questions.md`.

Este documento é a fonte da verdade dos fluxos e das mudanças de estado. O diagrama de entidades e o resumo das regras no fim são vistas derivadas.

## O que U1 entrega

A menor fatia que liga a mudança de ponta a ponta no produto que já existe:
- a pessoa informa as fontes de rendimento em Perfil > Rendimentos;
- a Divisão de um organizador compartilhado passa a usar essa renda;
- a migração única descarta a renda por vínculo e as entradas;
- os organizadores passam a oferecer só gastos;
- tudo é publicado em homologação e conferido ponta a ponta.

**Contratos que U1 cria ou muda:**
- `PersonalIncomePortV1`, só com as operações de U1: `listMySources`, `createSource`, `changeSourceDefault`, `endSource`, `getMonthIncome` e `getMonthlyIncomeTotals`. A operação de exclusão (Q2) entra como acréscimo, `deleteSource`.
- `LedgerPortV2`, sem entradas, ao lado da `LedgerPortV1`. Os consumidores da V1 trocam para a V2 nesta unidade.
- O corpo de `app.month_split` e de `app.freeze_split_on_exit`, com as mesmas assinaturas (contrato 11).
- A marca do `app.end_membership` (contrato 16).

## Fluxos

### F1. Criar uma fonte (US1.1; BR1.1 a BR1.4)

1. A pessoa abre Perfil > Rendimentos e toca em [+ Adicionar fonte].
2. O formulário pede nome, valor padrão e mês de início, que vem no mês atual.
3. A pessoa salva.
4. O servidor valida: nome (BR1.1), valor (BR1.2), mês de início (BR1.3) e o limite de 20 fontes abertas (BR1.4).
5. Em uma transação, grava a fonte e a primeira linha de valor, com `fromMonth` igual ao mês de início.
6. A lista mostra a fonte com "desde [mês/ano]" e o total por mês.

**Erros:**
- Um campo inválido mantém o que foi digitado e mostra a mensagem do campo (AC1.1.3).
- Uma falha ao gravar mostra o aviso com [Tentar de novo] e mantém os campos.

### F2. Mudar o valor padrão (US1.1; BR1.6)

1. No menu [...] da fonte, a pessoa escolhe "Mudar valor a partir deste mês".
2. O formulário mostra o valor atual e diz "Vale de [mês atual] em diante. Os meses anteriores continuam com o valor que tinham."
3. O servidor valida o valor (BR1.2) e grava ou substitui a linha (fonte, mês atual).
4. A Divisão dos meses abertos a partir do mês atual passa a usar o valor novo. Os meses anteriores e os congelados não mudam (AC1.1.4; BR2.6).

**Caso de borda.** Uma fonte encerrada antes do mês atual não aceita valor novo (VALIDATION). O caminho é criar uma fonte nova.

### F3. Encerrar uma fonte (US1.1; BR1.7)

1. A pessoa escolhe "Encerrar a partir de um mês" e informa o mês.
2. O servidor exige que o mês seja maior que o mês de início. Grava `endMonth` como o mês anterior ao informado.
3. A fonte vai para a seção recolhida "Encerradas", com o mês do fim.
4. Aquele mês e os seguintes não contam a fonte. Os anteriores continuam (AC1.1.5).

Encerrar de novo muda o fim. O mês "a partir de" pode ser passado ou futuro.

### F4. Excluir uma fonte (BR1.8; Q2)

1. A pessoa escolhe "Excluir fonte".
2. O aviso diz: "A fonte sai de todos os meses. A Divisão dos meses que não estão congelados muda. Os meses congelados ficam como estão."
3. A pessoa confirma.
4. O servidor apaga os valores e a fonte numa transação.

### F5. Ver a renda de um mês (US1.1; BR1.5, BR1.9)

1. A porta `getMonthIncome(mês)` devolve, só da pessoa conectada, cada fonte vigente no mês com o valor em vigor, e a soma.
2. Em U1 a lista de entradas avulsas é vazia, e a renda que conta na Divisão é igual à renda total.

Exemplos:
- Duas fontes de R$ 3.000,00 e R$ 2.000,00 somam R$ 5.000,00 (AC1.1.2).
- Uma fonte criada em dezembro aparece em fevereiro sem lançamento novo (AC1.1.1).

### F6. Dar o consentimento num organizador (US1.2; BR3.1, BR3.2)

1. Na aba Divisão de um organizador compartilhado, quem ainda não consentiu vê o `SplitPanel` com o texto novo (AC1.2.5) e o aceite.
2. Ao aceitar, o servidor confere que a pessoa é membro ativo. Ele cria o consentimento com a visibilidade "só a proporção" e o horário do servidor.
3. A Divisão é lida de novo.

Quem não tem fonte vigente vê também "Você ainda não tem renda no perfil para [mês]", com um link para Perfil > Rendimentos.

### F7. Abrir a Divisão de um mês (US1.2; BR2.1 a BR2.5)

1. A tela pede a Divisão do organizador e do mês.
2. A função restrita confere que quem chama é membro ativo (BR5.2).
3. Se o mês está congelado, devolve as proporções e cotas guardadas.
4. Se não, para cada membro ativo:
   - calcula a renda do perfil no mês (BR2.1);
   - marca o que falta: renda, consentimento ou os dois (BR2.2).
5. Aplica a ordem de estados: congelada, esperando, sem divisão, calculada (BR2.3).
6. Calculada: devolve proporções e cotas, com os centavos que sobram desempatados pelo consentimento mais antigo (BR2.4).
7. Para cada membro, devolve o valor da renda só se ele escolheu mostrar o valor, e só o total (BR2.5).

**O que a tela mostra:**
- Calculada: "Rafa 60% R$ 600,00, Ana 40% R$ 400,00" (AC1.2.1).
- Esperando: a lista "a renda de Ana em dezembro" ou "o consentimento de Ana", e a frase "Os gastos continuam sendo registrados." (AC1.2.2, AC1.2.3).
- Com visibilidade por proporção: só a porcentagem. A resposta do servidor não leva o valor (AC1.2.4).

### F8. Escolher a visibilidade (BR3.2)

1. Em "[Minha visibilidade: proporção v]", o membro escolhe "só a proporção" ou "o valor".
2. O servidor grava só no vínculo da pessoa conectada.
3. Com exatamente 2 membros ativos, o aviso de hoje continua: "Com 2 pessoas, a outra pode calcular sua renda a partir da proporção."

### F9. Retirar o consentimento (BR3.3, BR2.7)

1. O membro escolhe "Parar de usar minha renda nesta Divisão".
2. A função restrita congela os meses fechados prontos, com o motivo `consent-withdrawn`, e apaga o consentimento e a visibilidade do vínculo.
3. Os meses abertos passam a mostrar "falta o consentimento de [nome]".

### F10. Sair, ser removido ou excluir a conta (BR2.7, BR2.8, BR5.4 a BR5.6)

1. O `app.end_membership` grava a marca da transação com a pessoa do vínculo e então limpa a pessoa do vínculo.
2. O Organizers publica `MembershipEnded`.
3. O IncomeSplit reage e chama o congelamento, que:
   - separa os três casos do BR2.7: válido, repetição (devolve 0) e recusa;
   - lê a pessoa que saiu pela marca;
   - toma as travas das pessoas participantes, em ordem crescente de id (BR2.8);
   - lê numa única instrução as rendas dos meses candidatos, do mês de criação do organizador até o atual;
   - congela só os meses ainda abertos, com gasto dividido e com todos prontos;
   - apaga o consentimento e a visibilidade do vínculo.

Um `MembershipEnded` entregue de novo na mesma exclusão de conta encontra o vínculo sem consentimento e devolve 0, sem desfazer nada.
4. Na exclusão de conta, a ordem do ADR-018 é fixa:
   1. o Organizers encerra todos os vínculos, cada um com a sua marca e o seu congelamento;
   2. o PersonalIncome apaga as fontes e os valores da pessoa.
5. Qualquer falha desfaz tudo (BR5.5; AC7.2.3).

### F11. Registrar e editar gastos (US1.5; BR4.1, BR4.2)

1. O registro rápido não tem mais a escolha entre entrada e saída. Ele lança sempre um gasto, só com categorias de gasto (AC1.5.1).
2. A edição de um lançamento não oferece transformar em entrada (AC1.5.2).
3. O servidor recusa um pedido de entrada com VALIDATION, e o banco recusa pelo check de `kind`.
4. As telas do organizador deixam de mostrar entradas.
5. O `IncomeDialog` e a faixa de renda pendente saem.

### F12. A migração única (US1.5; BR4.3, BR4.4)

Uma migração, numa transação só:
1. apaga as ocorrências e as séries recorrentes de entrada;
2. apaga os lançamentos de entrada;
3. apaga as categorias de entrada;
4. apaga todos os consentimentos e escolhas de visibilidade (Q4);
5. troca os checks de `kind` de lançamentos, séries e categorias para só gasto;
6. cria as tabelas de fontes e de valores, com RLS ligada e forçada;
7. troca os corpos de tudo o que lia ou escrevia a renda por vínculo:
   - `app.month_split`, para a renda do perfil;
   - `app.freeze_split_on_exit`, para a renda do perfil, com os três casos do BR2.7 e sem apagar renda;
   - `app.delete_organizer_income_split`, para apagar só cotas, meses congelados e consentimentos do organizador;
   - `app.end_membership`, com a marca;
8. tira o gatilho `monthly_income_frozen_month` e a função `app.refuse_income_in_frozen_month`, que só existiam para a renda por vínculo;
9. por fim, apaga as rendas por vínculo e a tabela delas.

Depois da migração, nenhuma função do banco cita a tabela apagada. Um teste de integração confere isso pelo catálogo do banco e exclui um organizador compartilhado (reação a `OrganizerDeleted`).

**Código que sai junto:** o repositório de renda por vínculo (`income-repository.ts`), os casos de uso de gravar renda do mês, o `IncomeDialog` e os testes deles. Os dublês em memória perdem a renda por vínculo.

**O que fica:** os gastos, com os mesmos valores (AC1.5.3), e os meses congelados com as cotas guardadas.

**Banco vazio:** num banco sem dados, como o de produção, a migração termina sem erro e deixa a mesma estrutura (AC1.5.4).

**Antes do merge** (risco B do plano de entrega): um teste de integração aplica a migração sobre dados de demonstração com rendas, receitas, séries de entrada, consentimentos e gastos. Ele confere o que some e o que fica.

## Estados

### Fonte de rendimento

```mermaid
stateDiagram-v2
  [*] --> Aberta: criar (F1)
  Aberta --> Aberta: mudar valor (F2)
  Aberta --> Encerrada: encerrar a partir de um mês (F3)
  Encerrada --> Encerrada: encerrar de novo, muda o fim (F3)
  Aberta --> [*]: excluir (F4)
  Encerrada --> [*]: excluir (F4)
```

Texto alternativo:
- Uma fonte nasce aberta e pode mudar de valor.
- Encerrar leva a "encerrada", e encerrar de novo só muda o fim.
- Excluir apaga a fonte em qualquer estado.
- "Encerrada" aqui é a fonte com mês de fim. Ela continua contando nos meses antes do fim.

### Divisão de um mês

```mermaid
stateDiagram-v2
  [*] --> Esperando: falta renda ou consentimento
  [*] --> SemDivisao: todos prontos, nada dividido
  [*] --> Calculada: todos prontos, há gasto dividido
  Esperando --> Calculada: o último membro fica pronto
  Calculada --> Esperando: um membro perde a renda do mês ou retira o consentimento
  SemDivisao --> Calculada: entra um gasto dividido
  Esperando --> Congelada: congelamento (todos prontos no instante)
  Calculada --> Congelada: congelamento
  Congelada --> [*]
```

Texto alternativo:
- O estado é recalculado a cada leitura, menos quando o mês está congelado.
- "Esperando" vira "calculada" quando todos têm renda e consentimento.
- Só os meses fechados em que todos estavam prontos são congelados, e um mês congelado não muda mais.

## Diagrama de entidades (derivado de `entities.md`)

```mermaid
erDiagram
  PERSON ||--o{ INCOME_SOURCE : tem
  INCOME_SOURCE ||--|{ INCOME_SOURCE_AMOUNT : "valores por mês"
  MEMBERSHIP ||--o| INCOME_SHARING_SETTINGS : consentimento
  ORGANIZER ||--o{ MEMBERSHIP : membros
  ORGANIZER ||--o{ SPLIT_SNAPSHOT : "meses congelados"
  SPLIT_SNAPSHOT ||--|{ SPLIT_SNAPSHOT_SHARE : cotas
  ORGANIZER ||--o{ TRANSACTION : "só gastos"
```

Texto alternativo:
- Uma pessoa tem fontes, e cada fonte tem um ou mais valores por mês.
- Cada vínculo de um organizador pode ter um consentimento.
- Cada organizador tem meses congelados, com as cotas guardadas, e lançamentos que agora são só gastos.

## Resumo das regras (derivado de `rules.md`)

| Grupo | Regras | O que garante |
|---|---|---|
| Fontes | BR1.1 a BR1.9 | Nome, valor, início, limite, valor do mês, mudar, encerrar, excluir e renda do mês |
| Divisão | BR2.1 a BR2.8 | Renda do perfil, quem falta, estados, cotas exatas, privacidade do valor, meses congelados e o congelamento |
| Consentimento | BR3.1 a BR3.3 | Texto novo por organizador, só o próprio membro e a retirada |
| Só gastos e migração | BR4.1 a BR4.4 | Banco e telas só com gastos, e a migração única |
| Privacidade e exclusão | BR5.1 a BR5.6 | RLS das fontes, renda dos outros só na Divisão, logs sem valores, ordem e tudo ou nada da exclusão, marca por vínculo |

## Telas e componentes

- **R3, parte das fontes.**
  - "Como você recebe", com a lista de fontes, "desde [mês]", o total por mês, [+ Adicionar fonte], o menu [...] e a seção "Encerradas".
  - Estados vazio, carregando, erro de campo e erro ao salvar, como em R3.
  - Patrimônio e entradas avulsas não aparecem em U1: chegam em U4 e U2.
- **R8, aba Divisão.**
  - Estados calculada, esperando e congelada.
  - `SplitPanel` com o texto novo do consentimento e a escolha de visibilidade.
  - Saem o `IncomeDialog` e a faixa de renda pendente.
- **R9.** O registro rápido e a edição sem a escolha entre entrada e saída.
- **Acessibilidade.** Os estados são ditos em texto, nunca só por cor. Os testes ponta a ponta das telas novas passam pelo axe.

## O que os testes cobrem

- **Unidade:**
  - valor do mês (BR1.5);
  - mudar, encerrar e excluir;
  - limites;
  - estado da Divisão;
  - cotas com desempate (BR2.4).
- **Equivalência:** a renda do mês (BR1.9) e as cotas (BR2.4) dão o mesmo resultado em TypeScript e em SQL.
- **Integração contra o Supabase local:**
  - RLS das fontes por pessoa, membro e não membro (AC7.1.1, AC7.1.2);
  - `month_split` nos três estados e sem valor com visibilidade por proporção (AC1.2.4);
  - o congelamento com renda só no perfil, pelos quatro motivos, nos três casos do BR2.7 e na repetição dentro e fora da transação;
  - o intervalo do congelamento: com uma fonte iniciada em 2000-01, só os meses desde a criação do organizador e com gasto dividido viram congelados;
  - a concorrência: uma fonte criada enquanto um congelamento roda (BR2.8), e duas criações simultâneas no limite de 20 (BR1.4);
  - a marca da transação: some numa transação nova, a de um vínculo não serve para outro, e há uma por vínculo com dois vínculos encerrados na mesma exclusão de conta (revisão dos contratos, R-06);
  - depois da migração, nenhuma função cita a tabela de renda por vínculo, e excluir um organizador compartilhado funciona;
  - a ordem de `AccountDeleted` (`subscribersOf`) e a exclusão com o mês aberto;
  - a migração sobre dados existentes e do zero (AC1.5.3, AC1.5.4);
  - a recusa de entrada pelo servidor e pelo banco (AC1.5.2).
- **Dublês em memória.** `src/testing/in-memory.ts` passa a ter as fontes, a soma do mês, a marca do `end_membership` e o congelamento pela renda do perfil (revisão dos contratos, R-07).
- **Ponta a ponta com o axe:**
  - criar, mudar e encerrar uma fonte (AC1.1.1 a AC1.1.5);
  - a Divisão calculada e esperando com duas contas (AC1.2.1 a AC1.2.3);
  - o registro rápido só com gasto (AC1.5.1).
- **Logs** (AC7.1.4): um teste confere que criar e mudar uma fonte e dar o consentimento registram só identificadores.

## Fora de U1

- Ajuste do mês, entrada avulsa e congelamento com ajuste: U2.
- "De quem é" e a Divisão somando só os gastos marcados como divididos: U3. Em U1 a Divisão soma os gastos marcados `split`, como hoje.
- A exportação sem dados da pessoa (AC7.1.3): U4.
- O fim do compartilhamento de cartão na exclusão de conta (AC7.2.2): U5.

## Suposições

- **Meses passados depois da migração.** Ficam "esperando" até cada membro criar uma fonte com início lá atrás (Q1). Isso vale só em homologação, porque a produção não tem dados.
- **O texto de quem falta** usa o nome que o organizador mostra para o membro. Um ex-membro aparece como "um membro", como hoje.
