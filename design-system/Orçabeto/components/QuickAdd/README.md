# QuickAdd

O coração do Orçabeto: **registrar em dois toques**, digitar o valor e escolher a categoria. Todo o resto (descrição, data, organizador) tem um padrão sensato e é opcional.

- Abre num `Drawer` do shadcn (mobile) ou `Dialog` (desktop), a partir do botão flutuante `radius-full`.
- O campo de valor recebe o foco ao abrir, com teclado numérico (`inputMode="decimal"`), em `amount-xl` e sublinhado `primary`. Formate como BRL enquanto a pessoa digita.
- O toggle Saída/Entrada usa `Tabs` ou `ToggleGroup`, com Saída como padrão.
- As categorias são chips `ToggleGroup`: as 5 mais usadas pela pessoa primeiro, e "Mais" abre a lista completa.
- Data = hoje, organizador = o último usado; ambos editáveis numa linha discreta abaixo dos chips.
- Ao registrar, fecha e mostra um `Sonner` toast: "Gasto registrado." com a ação "Desfazer".
