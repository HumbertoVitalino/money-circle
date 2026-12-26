# Checklist de Acessibilidade (WCAG 2.1 AA)

**Entradas:** `mockups.md` (R1 a R14), `interaction-spec.md`, `inception/requirements-analysis/requirements.md` (NFR6: WCAG 2.1 AA, teclado, saldo negativo, pendências e situação da fatura nunca só pela cor) e `inception/practices-discovery/team-practices.md` (team-practices: testes ponta a ponta com verificação do axe).

Vale para todas as telas novas e para os componentes que mudam. A primeira entrega já cumpre esta lista nas telas que ela tinha.

## Perceptível

- [ ] Texto com contraste mínimo de 4,5:1 e componentes de interface com 3:1, nos temas claro e escuro.
- [ ] Saldo negativo (pessoa e benefício) com "−", a palavra "negativo" e o token de destaque; nunca só a cor (NFR6).
- [ ] Saldo parcial com a palavra "parcial" no título e a frase do motivo.
- [ ] Marcas "aguardando sua confirmação", "aguardando confirmação de [nome]", "recusado por [nome]" e "pago com VR/VA" sempre em texto.
- [ ] Situação da fatura ("em aberto", "paga em parte", "paga") em texto (NFR6).
- [ ] Entradas com "+" e saídas com "−"; valores com algarismos tabulares.
- [ ] Barras de "Gastos por categoria" e "Onde gastei" com o valor em texto ao lado.
- [ ] A linha somada do Pessoal do outro na fatura diz que é uma soma ("somado").
- [ ] Nada depende de imagem; ícones decorativos com `aria-hidden`.

## Operável

- [ ] Tudo funciona por teclado: painel, pendências, registro rápido, diálogos, fatura, caixinhas e VR/VA.
- [ ] `OwnershipChoice` e `PaidWithField` como `radiogroup`, com setas para mudar a opção.
- [ ] Diálogos e drawers prendem o foco, fecham com Esc e devolvem o foco ao botão que os abriu.
- [ ] Foco visível em todo elemento interativo (token `ring`).
- [ ] Áreas de toque de pelo menos 44 × 44 px, inclusive os botões de cada pendência e de cada caixinha.
- [ ] Primeiro foco definido: o seletor de mês no painel; o link de voltar nas outras telas; o primeiro campo nos diálogos.
- [ ] Nenhuma ação tem tempo limite; uma pendência espera sem prazo (FR6.6).

## Compreensível

- [ ] Toda tela tem um `h1` próprio e blocos com `h2`.
- [ ] Rótulos visíveis em todos os campos; os rótulos acessíveis dos botões repetidos incluem o item ("Aplicar em Reserva", "Confirmar Conserto bicicleta").
- [ ] Erros abaixo do campo, ligados por `aria-describedby`, com o que foi digitado mantido.
- [ ] Avisos antes de salvar (Divisão recalculada, reconfirmação, saldo que vai ficar negativo, patrimônio que recalcula os meses) ligados ao botão de salvar.
- [ ] A trava de "De quem é" em Só minha, ao pagar com VR/VA, é explicada por uma frase lida junto com o grupo.
- [ ] A navegação é a mesma em todas as telas: painel como origem e voltar no topo.

## Robusto

- [ ] Regiões `header`, `main` e, no organizador, `nav` para as abas.
- [ ] Resultado de cada ação anunciado numa região `aria-live="polite"` ("Gasto confirmado.", "Convite enviado para Ana.").
- [ ] Compras da fatura em `table` com cabeçalhos.
- [ ] Componentes do shadcn/ui usados com os papéis ARIA corretos (`dialog`, `radiogroup`, `listbox`, `tablist`).

## Testes previstos na construção

- Verificação automática do axe nos testes ponta a ponta de cada tela nova (R1 a R14), como na primeira entrega.
- Teste de teclado para o registro rápido com `OwnershipChoice` e `PaidWithField`, para R7 e para os diálogos de R11 e R12.
- Testes de componente que conferem as marcas em texto (negativo, parcial, aguardando, recusado, situação da fatura).
- Conferência de contraste dos estados novos nos temas claro e escuro.
