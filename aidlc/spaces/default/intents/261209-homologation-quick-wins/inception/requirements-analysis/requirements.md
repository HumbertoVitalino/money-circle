# Requisitos: ajustes rápidos da homologação

Intenção `261209-homologation-quick-wins`, escopo `express`, profundidade Minimal. Produto existente (brownfield).

## Análise da intenção

Você e sua esposa estão usando o Orçabeto em homologação e pediram ajustes que tragam mais valor em menos tempo do que a próxima fatia (cartões compartilhados, pausada em U5).

Objetivos:

- **Identidade visual.** O verde atual não agrada. O app passa a usar a paleta "Grafite e coral", nos temas claro e escuro, escolhida na página de comparação.
- **Modais e teclado.** As janelas com campos de texto ficam escondidas pelo teclado do celular, e às vezes o botão de salvar também.
- **Planejar o futuro.** Poder avançar para os meses seguintes para ver o que vem por aí (parcelas e contas fixas) e lançar contas que começam no futuro.
- **Valor da parcela.** Poder informar a compra parcelada pelo valor de cada parcela, e não só pelo total (pedido em `melhorias.txt`).

## Requisitos funcionais

### FR1: Nova identidade visual "Grafite e coral"

- **FR1.1.** Os tokens de cor do tema claro trocam o verde pela paleta escolhida:
  - fundo `#f5f4f2`;
  - texto `#1c1c1e`;
  - superfície `#ffffff`;
  - cor principal grafite `#26262a`;
  - destaque coral (botão de lançar e destaques) `#c2492a`;
  - fundo de destaque `#fbe7e0`, com texto `#a63e22`;
  - texto secundário `#5f5e5b`;
  - bordas `#e2dfda`.
  
  As cores de categorias, gráficos, receitas e erros são revistas para combinar com a paleta.
- **FR1.2.** O tema escuro troca o verde pela versão escura da mesma paleta:
  - fundo `#141416`;
  - superfície `#1d1d20`;
  - texto `#f2f1ee`;
  - cartão de saldo `#2c2c31`;
  - coral `#ff8a65`;
  - fundo de destaque `#3a221b`, com texto `#ffb59d`;
  - texto secundário `#a5a39f`;
  - bordas `#2e2e33`.
  
  A troca vale nos dois caminhos do tema escuro: o do aparelho e a escolha "Escuro".
- **FR1.3.** A cor da barra do navegador (`themeColor` em `layout.tsx`) acompanha o fundo novo nos dois temas.
- **FR1.4.** O que usa cor de marca fora dos tokens também passa para a paleta nova: o logo do `AppShell`, a variante `gold` do botão e o texto dourado do cartão de saldo da pessoa. Nenhuma tela do app continua verde.
- **Verificação.** As telas aprovadas na verificação de acessibilidade continuam aprovadas, com contraste de texto de pelo menos 4,5:1 nos dois temas. Uma busca pelos verdes antigos (`#0f5a47`, `#4cc29a`, `#0b3d31`) em `src/` não encontra nada.

### FR2: Janelas com campos visíveis com o teclado aberto

- **FR2.1.** Com o teclado do celular aberto, o campo em foco e o botão de salvar de cada janela com campos continuam visíveis ou alcançáveis com rolagem. Vale para:
  - o lançamento rápido (`QuickAdd`);
  - a edição de lançamento;
  - a renda do mês;
  - as fontes de renda;
  - a renda avulsa;
  - o patrimônio inicial;
  - o cartão;
  - o convite;
  - a categoria;
  - a criação de organizador.
- **FR2.2.** Toda janela com campos tem altura limitada à área visível da tela e rola por dentro quando o conteúdo não cabe. Hoje `CardDialog`, `InviteDialog`, `CategoryDialog` e a folha de criação do `OrganizerSwitcher` não rolam.
- **FR2.3.** A página declara que o teclado redimensiona a área visível (`interactiveWidget: "resizes-content"` no `viewport`). Onde o navegador não respeitar isso, o campo focado é rolado para a área visível.
- **Verificação.**
  - Um teste de ponta a ponta reduz a altura da tela como o teclado faz (por exemplo, 412×400) e confere, nas janelas principais, que o campo em foco e o botão de salvar estão visíveis ou alcançáveis rolando.
  - Você confere em homologação, no seu celular, em pelo menos o lançamento rápido e a renda do mês.

### FR3: Meses futuros na Início e no Resumo

- **FR3.1.** Na Início e no Resumo, a seta "Próximo mês" avança até o limite futuro, que é o mais distante entre dois meses: o mês seguinte ao atual, e o último mês que tem algum lançamento ou parcela do organizador. No limite, a seta fica desativada. (Q1 = A)
- **FR3.2.** Um mês futuro pedido pelo endereço (`?mes=AAAA-MM`) até o limite abre normalmente. Um mês além do limite, ou malformado, volta ao mês atual, como hoje.
- **FR3.3.** Painel e Divisão continuam limitados ao mês atual. Ao trocar de aba a partir de um mês futuro, eles abrem no mês atual, sem mostrar erro. (Q2 = A)
- **FR3.4.** Ao abrir um mês futuro na Início, as contas fixas (recorrentes) daquele mês aparecem, criadas como acontece hoje ao abrir um mês. (Q3 = A)
- **FR3.5.** O lançamento rápido aberto na Início em um mês futuro já vem com uma data desse mês: o mesmo dia de hoje, ou o último dia do mês quando ele for mais curto. A pessoa pode trocar a data, dentro do limite de datas que já existe (até 12 meses à frente).
- **FR3.6.** A exportação continua como hoje e traz tudo o que está lançado, inclusive com data futura. Isso inclui as parcelas futuras e as contas fixas criadas ao abrir meses futuros. A versão anterior deste requisito partia de uma premissa errada: dizia que a exportação nunca trazia meses futuros. Você escolheu manter o comportamento atual em 2026-12-09.
- **FR3.7.** Um mês futuro é identificado na tela, por exemplo com a marca "Futuro" ao lado do nome do mês, para não ser confundido com o mês atual.
- **Verificação.**
  - Testes de unidade cobrem o novo cálculo do limite: sem lançamentos futuros, com parcelas até um mês adiante, e com mês malformado.
  - Um teste de ponta a ponta lança uma compra em 3 parcelas, avança até o mês da última parcela e encontra a seta desativada nele.
  - Os testes existentes que exigem "Próximo mês" desativado continuam valendo onde a regra antiga continua: Painel, Divisão e Rendimentos. Isso inclui a conferência de homologação (`e2e/homologacao/entrega.spec.ts`). Os testes da Início e do Resumo são atualizados para a regra nova.

### FR4: Valor da parcela na compra parcelada

- **FR4.1.** No lançamento parcelado (lançamento rápido e edição), uma escolha "Valor total | Valor da parcela" define o que o campo de valor significa. A escolha começa em "Valor total", como hoje. (Q4 = A)
- **FR4.2.** Em "Valor da parcela", a tela mostra o total calculado (parcela × número de parcelas) antes de salvar e envia esse total. A conta é feita em centavos inteiros, nunca em ponto flutuante. O servidor e o banco continuam recebendo e guardando só o total.
- **FR4.3.** As validações existentes continuam sobre o total: valor máximo, e total pequeno demais para o número de parcelas. As mensagens dizem qual valor está errado.
- **FR4.4.** Cada campo de valor tem `id` e rótulo acessível próprios, para não repetir os fixos de hoje (`amount`, "Valor em reais").
- **Verificação.**
  - Teste de unidade da conversão: parcela × N em centavos, e os limites de valor.
  - Um teste de ponta a ponta lança "R$ 100,00 por parcela, 3 parcelas" e vê R$ 300,00 de total e R$ 100,00 em cada mês.

## Requisitos não funcionais

- **NFR1. Sem regressão.** `npm run verify` passa inteiro, com o piso de 80% de cobertura de linhas mantido, sem reduzir o piso.
- **NFR2. Acessibilidade.** As verificações do axe nos testes de ponta a ponta continuam aprovadas nos dois temas. A escolha total/parcela é um controle acessível pelo teclado e com rótulo.
- **NFR3. Desempenho.** Calcular o limite futuro não acrescenta mais de uma leitura ao banco por carregamento da Início ou do Resumo. A leitura usada é a que já existe, `getTransactionMonthRange`.
- **NFR4. Segurança.** Nenhuma regra de acesso (Row Level Security) muda. O mês do endereço continua validado no servidor, e um mês além do limite nunca grava nada.
- **NFR5. Dinheiro.** Os valores continuam em centavos inteiros. A conversão da parcela usa só inteiros.

## Restrições

- Valem as regras do projeto: nada de ponto flutuante para dinheiro, nada de segredos no código, dados em São Paulo e RLS em toda tabela.
- Branch `feature/homologation-quick-wins`, criada a partir de `develop`, com pull request para `develop`, CI verde e merge commit feito por você.
- Mensagens de commit em inglês, no formato Conventional Commits. A interface fica em português do Brasil.
- Nenhuma migração de banco é necessária. Se alguma surgir, ela só vai para a frente.

## Premissas

- A entrega vai para homologação, pelo merge em `develop`. A promoção para produção segue a regra da equipe: só no fim da fatia 4 da intenção 261206, a menos que você decida outra coisa.
- Os emails de convite e os modelos de email do Supabase (`supabase/templates/*.html`) continuam verdes nesta entrega. Eles mudam numa próxima.
- O logo continua o mesmo desenho, só com as cores novas.
- O problema do teclado ainda não foi reproduzido num aparelho. A causa provável vem da varredura: o teclado cobre a tela sem redimensionar o layout, e `dvh` não desconta o teclado.

## Fora do escopo

- Meses futuros no Painel (patrimônio e saldo) e na Divisão.
- Mudar como o banco divide o total entre as parcelas. O resto continua na última parcela.
- Os cartões compartilhados (U5 da intenção 261206), que estão pausados.
- Novas cores nos emails.

## Perguntas em aberto

- Nenhuma que bloqueie. Se a correção do teclado não resolver em algum aparelho específico, isso volta como um ajuste.
