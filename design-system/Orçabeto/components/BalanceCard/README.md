# BalanceCard

O cartão de topo de um organizador: nome em Fraunces, membros, saldo do mês, entradas e saídas, e no máximo uma meta.

- Monte com `Card` do shadcn + `Avatar` (os membros, até 3 visíveis e "+N").
- O saldo usa `amount-xl` com `tabular-nums`. Saldo negativo continua em `foreground` com o sinal −, sem vermelho.
- Entradas em `income` com +; saídas em `expense` com −.
- A barra de meta é o único ouro da tela (`gold-500` na barra, `gold-ink` no texto). Sem meta, a barra não aparece.
- O consumidor fornece: nome do organizador, membros, totais do mês já calculados e meta opcional.
