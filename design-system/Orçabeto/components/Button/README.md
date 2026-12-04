# Button

O `Button` do shadcn com as cores do Orçabeto e uma regra: **uma ação `primary` por tela**.

- `primary`: a ação que a tela existe para fazer ("Registrar gasto", "Salvar", "Enviar convite").
- `secondary` e `outline`: ações de apoio. `outline` usa a borda `input` (3:1), não `border`.
- `ghost`: cancelar, fechar, ações de baixo peso.
- `gold`: variante própria, **só para o premium** (plano pago, meta concluída). No máximo um elemento dourado por tela. Para adicionar no shadcn, crie a variante em `buttonVariants`: `gold: "bg-[--ink-900] text-[--gold-300] border border-[--gold-500]"`.
- `destructive`: excluir lançamento ou sair de um organizador. Prefira o estilo contornado e confirme a ação com um `AlertDialog`.

Rótulos são verbos no infinitivo ou imperativo curto, sem ponto final. Altura padrão de 40px. No mobile, a ação principal ocupa a largura toda.
