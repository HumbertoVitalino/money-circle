# Requisitos: teclado, data do gasto e vírgula automática

## Intenção

Tornar o registro de valores no celular fácil e sem tropeços, em três pontos que a pessoa encontra toda vez que registra um gasto:

1. **Teclado:** no iPhone, ao abrir uma folha (por exemplo "Novo gasto"), a folha sobe e o teclado cobre o que está sendo digitado. A correção vale para todas as folhas do app (Q1 A, Q2 A).
2. **Data:** a data do gasto fica escondida atrás do botão "Hoje · Casa", que mistura data e organizador. Ela precisa ficar à vista e ser fácil de trocar, do mesmo jeito em todos os campos de data do app (Q4 A, Q5 A).
3. **Vírgula:** no campo de valor, a vírgula é digitada à mão. O campo deve funcionar como nos apps de banco, com os dígitos entrando pela direita nos centavos, nos nove lugares que usam esse campo (Q6 A, pedido na mensagem e06e3786).

Origem: o pedido inicial da intenção (problemas 1 e 2), o mapeamento do código (`aidlc/spaces/default/codekb/money-circle/` e `inception/reverse-engineering/developer-scan.md`) e as respostas em `requirements-analysis-questions.md`.

## Requisitos funcionais

### FR1: o teclado não cobre o que está sendo digitado (todas as folhas)

- **FR1.1** No iPhone (Safari e app instalado na tela de início), com o teclado aberto, a borda de baixo da folha fica logo acima do teclado. O campo em foco fica inteiro à vista entre o topo da folha e o teclado.
  - Dado a folha "Novo gasto" aberta num iPhone, quando a pessoa toca no campo de valor e o teclado abre, então o campo e o que está sendo digitado ficam visíveis acima do teclado.
  - Dado uma folha com mais campos do que cabem acima do teclado, quando a pessoa passa para um campo de baixo, então o corpo da folha rola por dentro até o campo ficar visível, e o cabeçalho da folha continua no lugar.
- **FR1.2** Abrir o teclado não desloca a página inteira nem tira a folha da tela: a rolagem acontece só dentro do corpo da folha.
- **FR1.3** Quando o teclado fecha, a folha volta a ficar presa à base da tela, sem espaço vazio embaixo.
- **FR1.4** No Chrome do Android, o comportamento que já funciona continua funcionando: a tela encolhe e a folha cabe acima do teclado.
- **FR1.5** A correção é feita na folha comum, então vale para todas as folhas que a usam: gasto, editar, caixinhas, VR/VA, fatura e as demais.

### FR2: a folha de "Novo gasto" abre sem o teclado (Q3 B)

- **FR2.1** Ao abrir a folha de "Novo gasto", nenhum campo recebe o foco sozinho, e o teclado continua fechado.
  - Dado a Início ou o Painel, quando a pessoa toca no (+), então a folha sobe com o teclado fechado e todos os campos visíveis.
- **FR2.2** Para quem usa leitor de tela, o foco vai para a própria folha (o título "Novo gasto"), para que ela seja anunciada ao abrir.
- **FR2.3** Tocar no campo de valor abre o teclado de números.

### FR3: a linha "Quando" na folha de "Novo gasto" (Q4 A)

- **FR3.1** A data fica numa linha própria, "Quando", sempre visível, sem precisar tocar em nada antes. Ela já começa em hoje.
- **FR3.2** A linha tem os atalhos "Hoje" e "Ontem": um toque escolhe a data, e o atalho escolhido aparece marcado.
- **FR3.3** "Outra data" abre o calendário do próprio celular. Escolhida a data, a linha mostra a data escrita (por exemplo "seg., 14 de dez.") e nenhum atalho fica marcado.
  - Dado "Outra data", quando a pessoa escolhe 10 de dezembro, então a linha mostra essa data e o gasto é salvo nela.
  - Dado "Outra data", quando a pessoa apaga a data no calendário, então a linha volta para a data que estava escolhida antes; o gasto nunca fica sem data.
- **FR3.4** Os limites atuais continuam: até 12 meses à frente, sem limite para trás.
- **FR3.5** O organizador ("Casa") sai do botão da data e passa a ter um controle próprio, que não mistura data e organizador.

### FR4: o mesmo campo de data em todo o app (Q5 A)

- **FR4.1** Um campo de data comum, com a linha da FR3 (atalhos "Hoje", "Ontem" e "Outra data"), substitui os seis campos de data de hoje: novo gasto, editar gasto, fatura, entrada avulsa, caixinhas e recargas de VR/VA.
- **FR4.2** Cada lugar mantém os próprios limites de data e o próprio rótulo, quando ele é diferente de "Quando".
- **FR4.3** Um atalho só aparece quando a data dele está dentro dos limites daquele campo. Por exemplo, se um campo não aceita datas passadas, "Ontem" não aparece.
- **FR4.4** O que cada tela salva não muda: a mesma data, no mesmo formato.

### FR5: valor como nos apps de banco (Q6 A)

- **FR5.1** O campo de valor abre o teclado só de números, sem vírgula.
- **FR5.2** Cada dígito entra pela direita, nos centavos.
  - Dado o campo vazio, quando a pessoa digita 1, 2, 5 e 0, então o campo mostra 0,01, depois 0,12, depois 1,25 e por fim 12,50.
  - Dado "12,50", quando a pessoa apaga uma vez, então o campo mostra 1,25.
- **FR5.3** Os milhares ganham ponto (1.250,00). O máximo continua R$ 9.999.999,99, e dígitos além disso são ignorados.
- **FR5.4** Com o campo vazio, ele mostra "0,00" apagado como hoje. A validação continua como está: valor zero não é aceito onde hoje não é.
- **FR5.5** Um valor que já vem preenchido (editar gasto, renda, patrimônio inicial) aparece formatado e muda do mesmo jeito: digitar acrescenta à direita, apagar tira o último dígito.
- **FR5.6** Texto colado no campo entra pelos dígitos que ele tem, pela mesma regra (colar "12,50" dá 12,50).
- **FR5.7** O cursor fica sempre no fim do número.
- **FR5.8** Vale para os nove lugares que usam o campo de valor: novo gasto, editar gasto, fatura, entrada avulsa, renda, patrimônio inicial, caixinhas e recargas de VR/VA.

## Requisitos não funcionais

- **NFR1** Valores continuam em centavos inteiros, com aritmética de inteiros e texto, nunca ponto flutuante (regra do projeto).
- **NFR2** Acessibilidade:
  - os testes de ponta a ponta continuam sem nenhuma violação do axe;
  - os campos mantêm os nomes acessíveis de hoje (por exemplo "Valor em reais");
  - os atalhos de data têm alvos de toque de pelo menos 44 × 44 px e dizem se estão escolhidos (`aria-pressed`).
- **NFR3** Testes:
  - um teste de ponta a ponta reproduz o teclado do iPhone, com a área visível encolhendo sem a página encolher, e confere que o campo em foco fica acima do teclado em pelo menos duas folhas;
  - testes de unidade cobrem a regra dos centavos (FR5) e a linha "Quando" (FR3, FR4);
  - os testes que fixam o comportamento antigo (foco no primeiro campo, data atrás de "Hoje · Casa", vírgula digitada à mão) são atualizados para o comportamento novo;
  - a suíte inteira continua verde, com cobertura de linhas de pelo menos 80%.
- **NFR4** Conferência num iPhone de verdade, em homologação, feita por você, antes de a intenção ser dada como pronta: abrir "Novo gasto", tocar no valor, digitar e ver o que está sendo digitado. A mesma conferência vale para outras duas folhas.
- **NFR5** Desempenho: os limites do Lighthouse do `deliver.yml` (painel, fatura e `/`) continuam passando.

## Restrições

- Nada muda no banco: nenhuma migração, nenhuma variável de ambiente nova e nenhuma mudança nos cabeçalhos de segurança.
- Nenhuma biblioteca nova sem necessidade. O calendário é o do próprio celular (`<input type="date">`).
- Textos da interface em português do Brasil e no tom da identidade "Aconchego". O nome da gata mascote nunca aparece em texto.
- A entrega segue o fluxo do time: branch curta a partir de `develop`, pull request com `ci` verde, merge feito por você, publicação em homologação.

## Suposições

- **Só a "Novo gasto" deixa de abrir o teclado sozinha (FR2).** As outras folhas continuam pondo o foco no primeiro campo como hoje, agora com o teclado sem cobrir nada (FR1). A Q3 perguntou só sobre "Novo gasto".
- **O problema do teclado é do iPhone.** A hipótese do mapeamento: o Safari ignora o `resizes-content`, e a folha fica presa à base da área de layout, atrás do teclado. Você confirmou que vê o problema no iPhone (Q1 A). A confirmação final é a do NFR4.
- **Colar um valor usa só os dígitos (FR5.6).** É o comportamento dos apps de banco.

## Fora do escopo

- Mudar o que é guardado (datas e centavos ficam iguais).
- Campos que não são de valor nem de data.
- Computador: as folhas no computador continuam como estão, só passando a usar os mesmos campos de data e de valor.

## Perguntas em aberto

Nenhuma.
