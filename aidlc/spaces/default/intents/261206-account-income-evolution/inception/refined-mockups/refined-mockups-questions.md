# Esboços Refinados — Perguntas

Entradas:
- `ideation/rough-mockups/wireframes.md` (T1 a T11) e `ideation/rough-mockups/user-flow.md` (F1 a F9), com a revisão dos esboços (R-01 a R-07);
- `inception/user-stories/stories.md` (US1.1 a US7.2);
- `inception/requirements-analysis/requirements.md` (FR1 a FR17, NFR1 a NFR10);
- `inception/practices-discovery/team-practices.md`;
- o design system Orçabeto que já existe em `src/ui-kit/`.

## Já definido (não perguntado de novo)

- Celular primeiro; no computador, a mesma coluna centralizada com até 480 px de largura útil. WCAG 2.1 AA. Interface em português do Brasil e valores em BRL. Tema claro e escuro, como na primeira entrega (esboços, Regras que valem para todas as telas).
- A navegação e a ordem do painel: o painel é a primeira tela; o saldo vem no topo, depois os gastos por organizador e por categoria, depois cartões, investimentos e VR/VA (esboços, Q1 e Q5).
- Rendimentos e patrimônio num item do Perfil, com boas-vindas na primeira vez; o ajuste do mês no painel; cartões, investimentos e VR/VA como blocos do painel (esboços, Q2, Q3, Q6 e Q7).

**Correções que os esboços recebem por causa dos requisitos aprovados** (sem pergunta, porque os requisitos já decidiram):
- O exemplo do painel passa a fechar: cada linha de "Gastos por organizador" mostra a minha parte, com esse rótulo, e as linhas somam a "minha parte nas saídas" do topo (revisão dos esboços R-01; FR8.3).
- As entradas de dezembro são as mesmas no painel e no diálogo de entradas do mês (R-03).
- A aba Divisão ganha o estado "esperando" com quem falta, e o saldo do mês fica marcado "parcial" (R-05; FR5.3; premissa da Divisão em espera).
- O aceite dos textos legais vem antes das boas-vindas (R-06; FR3.3).
- O patrimônio não tem mais o campo "A partir de": o saldo começa no mês em que a pessoa informa o patrimônio (FR2.2). Patrimônio negativo deixa de ser aceito (premissa do patrimônio).
- O convite de cartão não vence: some o estado "Convite expirado", que não está nos requisitos.
- O benefício é alimentado por recargas lançadas à mão (FR15.1), e "Onde gastei" mostra organizador e categoria (FR15.3), no lugar do local.
- Aplicar numa caixinha mais do que o saldo é permitido e deixa o saldo negativo em destaque (esboços, F8; FR7.4).
- Novas telas: o diálogo de compartilhar um cartão (R-04; FR11.1), e o aviso a quem lançou um gasto recusado (R-02 dos esboços; FR6.5).

## Q1. [Design] Onde fica a lista de gastos do mês, que mostra o organizador e a categoria de cada gasto?

Essa lista é a métrica de sucesso do painel (FR8.5), e os esboços não a mostravam.

A. No painel, os 5 gastos mais recentes do mês, com "Ver todos" abrindo a lista completa do mês, com filtros por organizador e por categoria
B. Só numa tela própria, aberta por um botão "Ver gastos do mês" no painel
C. A lista completa direto no painel, no fim da tela, depois de VR/VA
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Design] Onde quem lançou decide o que fazer com um gasto recusado?

Um gasto recusado aparece no painel de quem lançou até ele decidir entre Só minha, Dividida ou apagar (FR6.5, FR6.6).

A. Numa tela única "Pendências", aberta pelo painel, com duas seções: "Para confirmar" (o que lançaram para mim) e "Recusados" (o que eu lancei e foi recusado), cada item com as suas ações
B. Duas telas separadas, uma para cada tipo, cada uma com a sua linha no painel
C. Tocar no aviso abre o próprio lançamento no organizador, onde aparecem as três escolhas
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q3. [Design] Onde a pessoa lança uma entrada avulsa (um freela, uma venda)?

Os requisitos dizem "no Perfil" (FR1.6); os esboços punham "Entrada só deste mês" no diálogo de entradas do mês, aberto pelo painel.

A. Nos dois lugares: no diálogo de entradas do mês, no painel, e em Perfil > Rendimentos e patrimônio; as duas abrem o mesmo formulário
B. Só no diálogo de entradas do mês, no painel ("no Perfil" quer dizer "no nível da pessoa", não na tela do Perfil)
C. Só em Perfil > Rendimentos e patrimônio
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Num organizador compartilhado, como "pago com VR/VA" convive com Dividida, Só minha e Só de [nome]?

A revisão dos requisitos deixou isso em aberto (R-02), e o formulário de lançamento precisa de uma resposta. O gasto pago com VR/VA não desconta do saldo nem entra na Divisão (FR15.2).

A. Pago com VR/VA vale só para um gasto "Só minha" (ou no Pessoal): ao escolher VR ou VA, o "de quem é" fica travado em Só minha, com uma frase explicando
B. Qualquer opção pode ser paga com VR/VA; o benefício de quem pagou cobre o valor inteiro, e a Divisão e a confirmação não se aplicam a esse gasto
C. Deixar para o desenho funcional; a tela mostra as três opções normalmente
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- O painel mostra os 5 gastos mais recentes do mês, cada um com organizador e categoria; "Ver todos" abre a lista do mês com filtros por organizador e por categoria (Q1).
- Uma tela "Pendências", aberta pelo painel, junta "Para confirmar" (o que lançaram para mim) e "Recusados" (o que eu lancei e foi recusado, com Só minha, Dividida ou apagar) (Q2).
- A entrada avulsa é lançada no diálogo de entradas do mês, no painel, e em Perfil > Rendimentos e patrimônio, com o mesmo formulário (Q3).
- Pago com VR/VA vale só para um gasto "Só minha" ou no Pessoal: no registro rápido, um campo "Pago com" (Conta ou cartão / VR / VA); ao escolher VR ou VA num organizador compartilhado, o "de quem é" trava em Só minha, com uma frase explicando. O botão "Lançar" da tela de VR/VA abre o mesmo registro rápido, já com o benefício escolhido (Q4).
- Os esboços recebem as correções da seção "Já definido": exemplos que fecham, Divisão em espera e saldo "parcial", aceite legal antes das boas-vindas, patrimônio sem "A partir de" e não negativo, convite sem vencimento, recargas de VR/VA, diálogo de compartilhar cartão e aviso de gasto recusado.
- Ao editar um gasto "Só de [nome]" já confirmado mudando valor, data ou dono, o formulário avisa antes de salvar que a pessoa vai precisar confirmar de novo (FR6.7).
- Continuam: celular primeiro com coluna de até 480 px, WCAG 2.1 AA, temas claro e escuro, e o design system Orçabeto, com componentes novos só onde ele não cobre.

- Looks correct
- Request changes

[Answer]: Looks correct
