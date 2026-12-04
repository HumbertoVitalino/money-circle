# TransactionRow

Uma linha da lista de lançamentos: ícone da categoria, descrição, metadados (quando e **quem registrou**) e valor.

- Ícones de traço do lucide em `accent-foreground` sobre `accent`, 36px, com `radius-md`. Nada de emoji.
- O metadado mostra quem registrou ("Beto", "Ana") só em organizadores compartilhados; em organizadores pessoais, só a data.
- O valor vai alinhado à direita, `amount`, `tabular-nums`, com sinal sempre explícito: `+ R$` em `income`, `− R$` (sinal de menos U+2212) em `expense`.
- As linhas são separadas por filete `border`, sem sombra. Toque na linha abre a edição num `Sheet` do shadcn.
- O consumidor fornece: categoria (ícone + nome), descrição, data, autor e valor com sinal.
