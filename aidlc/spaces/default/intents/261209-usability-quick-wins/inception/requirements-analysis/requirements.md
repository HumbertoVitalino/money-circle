# Requisitos — Pacote de usabilidade (valor rápido)

## Análise da intenção

**Origem.** Revisão de usabilidade de 2026-12-09, feita no app local num celular emulado (Pixel 7, pt-BR), como uma pessoa nova e como um casal num organizador compartilhado. Os prints estão em `.ux-review/shots/`. Você escolheu os itens 1, 3, 4, 5, 6, 7 e 9 para este primeiro pacote, e "sim, implemente de maneira agil" foi a sua resposta a essa proposta [desc].

**Objetivo.** Deixar o uso do dia a dia sem atrito, com mudanças de tela sobre o que já existe, sem regra nova de dinheiro e sem migração:
- lançar um gasto de qualquer tela principal;
- nunca ficar sem saber para onde ir;
- nunca achar que uma compra sumiu;
- entender por que um botão está apagado.

**Tipo e tamanho.** Melhoria em produto existente, várias telas, complexidade padrão, plano `express` [scope].

**Como medir.** Cada requisito tem um critério de aceite verificável por teste de componente ou ponta a ponta. Os fluxos refeitos na revisão passam a ter estes resultados:
- lançar um gasto a partir do painel em 1 toque até o formulário;
- da tela Cartões, voltar a qualquer destino principal em 1 toque;
- depois de uma compra no cartão, chegar à fatura dela em 1 toque.

## Requisitos funcionais

### FR1. Aviso de compra no cartão leva até a fatura (item 1) [Q1]

- **FR1.1.** Ao registrar um gasto com cartão, parcelado ou não, o aviso diz em qual fatura a compra entrou: "Compra lançada na fatura de jan/2027." Com parcelas, diz onde começam: "3 parcelas a partir da fatura de jan/2027."
- **FR1.2.** O aviso oferece "Ver fatura", que abre a fatura daquele cartão naquele mês (`/cartoes/<id>/fatura?mes=AAAA-MM`). O "Desfazer" continua disponível no mesmo aviso.
- **FR1.3.** Um gasto sem cartão mantém o aviso de hoje ("Gasto registrado." com "Desfazer").

Critérios de aceite:
- **Dado** o cartão Nubank, que fecha no dia 5, e hoje 09/12/2026, **quando** a pessoa registra R$ 600,00 em 3x nele, **então** o aviso diz "3 parcelas a partir da fatura de jan/2027." e "Ver fatura" abre a fatura de janeiro de 2027 com a parcela de R$ 200,00.
- **Dado** o mesmo aviso, **quando** a pessoa toca em "Desfazer", **então** a compra e as parcelas são desfeitas, como hoje.
- **Dado** um gasto sem cartão, **quando** é registrado, **então** o aviso continua sendo "Gasto registrado." e não mostra "Ver fatura".

### FR2. Barra de navegação fixa embaixo (item 4) [Q2]

- **FR2.1.** As telas principais mostram embaixo uma barra fixa com quatro destinos: Painel (`/painel`), Lançamentos (`/inicio`, no organizador em uso), Cartões (`/cartoes`) e Perfil (`/perfil`).
- **FR2.2.** O destino da tela atual fica marcado, também para leitores de tela (`aria-current="page"`). Lançamentos fica marcado também em Resumo, Divisão e Membros. Cartões fica marcado também na fatura. Perfil fica marcado também nas subpáginas do Perfil.
- **FR2.3.** A barra fica fora de: entrar, criar conta, recuperar senha, "Antes de começar", boas-vindas, convite, textos legais, e o detalhe de um lançamento, que tem o seu próprio "Voltar".
- **FR2.4.** O botão "+", o aviso, as folhas (formulários que sobem de baixo) e o rodapé fixo de "Gastos do mês" não ficam escondidos atrás da barra. Uma folha aberta fica por cima dela.

Critérios de aceite:
- **Dado** a pessoa em Cartões, **quando** toca em "Painel" na barra, **então** vai para o painel.
- **Dado** a pessoa na fatura de um cartão, **então** "Cartões" aparece marcado na barra.
- **Dado** o formulário de gasto aberto, **então** ele cobre a barra, e o botão "Registrar" fica visível e tocável.
- **Dado** a tela de entrar, **então** a barra não aparece.

### FR3. "+" no painel (item 3) [Q3]

- **FR3.1.** O painel tem o botão "+" ("Registrar lançamento"), que abre o mesmo formulário de gasto da Início.
- **FR3.2.** O formulário abre no último organizador em que a pessoa lançou, com a troca de organizador que ele já oferece.
- **FR3.3.** Depois de registrar, a pessoa continua no painel, vê o aviso, e os números do painel passam a contar o gasto.

Critérios de aceite:
- **Dado** a pessoa no painel, que lançou por último em "Casa", **quando** toca em "+", **então** o formulário abre com "Hoje · Casa".
- **Dado** o formulário aberto no painel, **quando** ela registra R$ 30,00 em Transporte no Pessoal, **então** continua no painel, e "Gastos do mês" e "Gastos por organizador" passam a mostrar os R$ 30,00.
- **Dado** uma pessoa que nunca lançou, **quando** toca em "+" no painel, **então** o formulário abre no Pessoal.

### FR4. Boas-vindas para quem acabou de chegar (item 5) [assumption]

- **FR4.1.** A tela de boas-vindas troca o texto de migração por um texto para quem é novo:
  - título "Bem-vindo ao Orçabeto";
  - texto "Conte como você recebe e quanto você tem hoje para ver quanto sobra no mês. Leva 1 minuto.";
  - os mesmos botões, "Configurar rendimentos" e "Fazer depois".

Critério de aceite:
- **Dado** uma conta recém-confirmada, **quando** chega às boas-vindas, **então** não vê "novo Orçabeto" nem "Agora sua renda…", e vê o título e o texto acima.

### FR5. O formulário diz o que falta para registrar (item 6) [Q4]

- **FR5.1.** Nenhuma categoria vem marcada, como hoje.
- **FR5.2.** Enquanto "Registrar" está apagado, a linha de ajuda logo acima dele diz o primeiro item que falta, nesta ordem: "Digite um valor"; "Escolha uma categoria"; "Escolha o cartão das parcelas" (quando "Parcelar no cartão" está marcado sem cartão).
- **FR5.3.** A linha de ajuda é anunciada a leitores de tela e fica ligada ao botão (`aria-describedby`).

Critérios de aceite:
- **Dado** o formulário com R$ 45,90 e nenhuma categoria, **então** "Registrar" está apagado e a ajuda diz "Escolha uma categoria".
- **Dado** que a pessoa escolhe "Alimentação", **então** a ajuda some e "Registrar" fica ativo.
- **Dado** o formulário vazio, **então** a ajuda diz "Digite um valor".

### FR6. Cartão visível no formulário (item 7) [Q5]

- **FR6.1.** Quando a pessoa tem pelo menos um cartão ativo que pode usar, o formulário mostra o cartão como um chip visível, ao lado de "Hoje · <organizador>", sem abrir "Mais opções". Os valores são "Sem cartão" ou o nome do cartão.
- **FR6.2.** O chip começa na última escolha da pessoa naquele aparelho (um cartão ou "Sem cartão"). Se o cartão lembrado não puder mais ser usado (arquivado, compartilhamento encerrado), o chip começa em "Sem cartão".
- **FR6.3.** Quem não tem cartão não vê o chip.
- **FR6.4.** "Parcelar no cartão" e as parcelas continuam em "Mais opções" e usam o cartão do chip.

Critérios de aceite:
- **Dado** a pessoa com o cartão Nubank, que registrou o último gasto nele, **quando** abre o formulário, **então** o chip mostra "Nubank", sem abrir "Mais opções".
- **Dado** que ela troca para "Sem cartão" e registra, **quando** abre o formulário de novo, **então** o chip mostra "Sem cartão".
- **Dado** que o Nubank foi arquivado, **quando** ela abre o formulário, **então** o chip mostra "Sem cartão".
- **Dado** a pessoa sem cartões, **então** não há chip de cartão.

### FR7. Gasto fora da parte da pessoa mostra o valor de verdade (item 9) [assumption]

- **FR7.1.** Em "Gastos do mês" do painel, e na lista completa (`/painel/gastos`), um gasto aguardando confirmação ou recusado mostra o valor do gasto em vez de "R$ 0,00", em cor apagada, com a situação escrita ("aguardando confirmação de Rafa", "aguardando sua confirmação", "recusado").
- **FR7.2.** As somas (minha parte, por organizador, por categoria) não mudam: esses gastos continuam fora delas.

Critérios de aceite:
- **Dado** "Remédio do Rafa", de R$ 150,00, aguardando a confirmação de Rafa, **então** o painel de Ana mostra "R$ 150,00" apagado com "aguardando confirmação de Rafa", e "Minha parte nas saídas" continua R$ 1.980,00.
- **Dado** o mesmo gasto recusado, **então** ele mostra "R$ 150,00" apagado com "recusado", fora das somas.

## Requisitos não funcionais

- **NFR1. Acessibilidade.** As telas mudadas continuam sem violações do axe nos testes ponta a ponta. A barra é um `nav` com nome acessível ("Navegação principal"), e os alvos de toque têm pelo menos 44 × 44 px.
- **NFR2. Desempenho.** Os limites do Lighthouse que o CI já confere no painel e na fatura continuam passando. O formulário de gasto continua carregando sob demanda no painel, sem entrar na primeira parte da página.
- **NFR3. Sem mudança de dados.** Nenhuma migração, nenhuma função SQL nova e nenhuma regra de dinheiro mudam neste pacote. A última escolha de cartão (FR6.2) fica guardada só no aparelho.
- **NFR4. Qualidade.** O piso de 80% de cobertura de linhas continua valendo. `npm run verify` passa inteiro, na sua máquina e no CI. Os testes que conferem os textos e caminhos mudados são atualizados no mesmo pull request: a conferência de homologação (`e2e/homologacao/entrega.spec.ts`), `e2e/u5-cards/purchase.spec.ts` e `e2e/u4-balance/welcome.spec.ts`.

## Restrições

- Fluxo de sempre: branch curta a partir de `develop`, PR com `ci` verde e merge feito por você. Publicado em homologação pela `deliver.yml`, com `entrega-homologacao` verde.
- Textos da interface em pt-BR; código, identificadores e commits em inglês.
- Valores formatados com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`; nada de ponto flutuante para dinheiro.

## Premissas

- **Boas-vindas sem distinguir conta nova de antiga (FR4).** A produção nunca foi publicada, então só contas de homologação viram o texto antigo [assumption].
- **Situação escrita no painel (FR7).** Os textos de situação já existem na lista do organizador e são reaproveitados [assumption].
- **Última escolha de cartão por aparelho (FR6.2).** Guardar no navegador basta para o uso solo ou a dois. Guardar no servidor exigiria migração, fora deste pacote [assumption].

## Fora do escopo

- Mostrar no cartão a fatura aberta de verdade e o total comprometido nos próximos meses (a outra parte do item 1): exige migração e fica para um trabalho seguinte [Q1].
- Navegar o painel para meses futuros (ADR-012).
- O acerto "quem deve quanto a quem" (item 2), que terá um desenho próprio.
- Os itens de baixo impacto da revisão: o total que demora a atualizar e o texto "Situação: em aberto".
- Caixinhas e VA/VR, que ficam pausados no trabalho `261206-account-income-evolution`.
- Publicar em produção (a decisão D-21 continua sua).

## Perguntas em aberto

Nenhuma. As cinco perguntas foram respondidas (todas na opção A).

## Sources

- Initial description: "sim, implemente de maneira agil" [desc]
- Workflow-selected scope: express [scope]
- [Q1] a [Q5]: `requirements-analysis-questions.md`
- Revisão de usabilidade de 2026-12-09 (`.ux-review/shots/`) e mapa do código `aidlc/spaces/default/codekb/money-circle/` (`business-overview.md`, `architecture.md`, `code-structure.md`)
