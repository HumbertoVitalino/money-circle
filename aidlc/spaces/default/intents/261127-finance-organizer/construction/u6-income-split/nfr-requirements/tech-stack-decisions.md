# Decisões de Stack — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `functional-spec.md` e `rules.md` da U6, NFR8 e NFR11 de `requirements`, `contract-summary` e `technology-stack`. A stack em uso é a que a U1 instalou.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Cálculo das cotas | Função pura do SharedKernel em inteiros (`BigInt` nos produtos), com a sobra centavo a centavo | NFR5; testável sem banco | Cálculo no banco, que duplicaria a regra |
| Leitura das rendas para o cálculo | Função restrita no banco que devolve só o que cada membro pode ver | ADR-005; a renda escondida não sai do banco | Ler tudo no servidor e filtrar, que traria a renda escondida para a aplicação |
| Congelamento | Função restrita no banco, chamada pela reação a `MembershipEnded` na mesma transação | A participação já está encerrada; precisa ler rendas sem membro ativo | Congelar antes de publicar o evento, que exigiria mudar a U3 |
| Telas | Componentes shadcn/ui e tokens do Orçabeto: IncomeDialog, painel da Divisão, faixa de renda pendente | Consistência | — |
| Testes | Vitest e Playwright com axe | Já fazem parte do `npm run verify` | — |

Nenhuma dependência nova.

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.6 | A aba Divisão, o IncomeDialog e a seção "Dividida / Individual" atendem WCAG 2.1 AA: botões de rádio com rótulo, o aviso de dedução e a caixa de consentimento lidos pelo leitor de tela, "informada" e "falta" em texto, não só por ícone, e o diálogo devolve o foco ao fechar. | O axe no Playwright não acha violação AA; um teste informa a renda e marca uma despesa como individual só com o teclado. | NFR8 |
