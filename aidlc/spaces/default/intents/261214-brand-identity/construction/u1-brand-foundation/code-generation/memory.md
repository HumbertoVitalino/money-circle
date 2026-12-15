<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T22:23:00Z — o botão de tema fica no cabeçalho de cada tela, e não no layout de `(app)`, para a ordem do foco seguir a ordem visual; ele também está nas telas de carregamento e de erro
- 2026-12-14T22:23:00Z — os nomes dos 28 ícones no código são em inglês (`dashboard`, `groceries`), como o resto dos identificadores; "Outras", que é categoria padrão de verdade, usa o ícone de reserva
- 2026-12-14T22:23:00Z — o mês entre as setas vale para todos os usos de `MonthNav`, não só para o Painel
- 2026-12-14T22:23:00Z — as barras de categoria contam como dado, não como destaque: no escuro, `--chart-1` aprovado é igual ao damasco, então o teste de destaque único as deixa de fora pelo `data-testid`

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T22:23:00Z — os sinais "+" e "−" do card do saldo passaram do rótulo para o valor, como no mockup, e "= Saldo final" perdeu o sinal; os testes antigos desses textos foram atualizados
- 2026-12-14T22:23:00Z — títulos de tela usam 28 px (`type-title`) para caberem ao lado do botão de tema a 360 px
- 2026-12-14T22:23:00Z — `e2e/support/cards.ts` passou a esperar um único botão de novo cartão, porque a tela em partes mostra duas cópias por um instante
- 2026-12-14T22:23:00Z — `ThemeSelector` não recebe mais `value` nem `onChange`: lê a escolha única do provedor

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T22:23:00Z — utilitários `type-*` em vez de `text-title` e afins, porque o `cn` descarta classes `text-*` que não conhece
- 2026-12-14T22:23:00Z — duas primitivas a mais (`--ink-400`, `--stone-600`) só para a borda sólida dos campos, decisão 2 do plano
- 2026-12-14T22:23:00Z — fontes variáveis mantidas, porque somam 110,7 KB e cabem no limite de 120 KB; o arquivo estático da Shantell Sans veio do Google Fonts e só gera imagens no build
- 2026-12-14T22:23:00Z — `--shadow-card` ficou transparente em vez de ser removido, para não mexer em telas que são da U4
- 2026-12-15T01:29:36Z — `adjustFontFallback: false` foi tentado para calar o aviso de fonte do build e desfeito, porque o Turbopack continuou avisando; `layout.tsx` ficou só formatado

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T22:23:00Z — no tema escuro a primeira barra de categoria tem o mesmo damasco do (+); vale decidir se a paleta de gráficos muda
- 2026-12-14T22:23:00Z — o build avisa que o Next não tem medidas da Atkinson Hyperlegible Next para a fonte de reserva; o build passa, e o efeito na troca de fonte precisa ser visto no Lighthouse de homologação
- 2026-12-14T22:23:00Z — as fotos do app na apresentação ainda mostram a identidade antiga; a U2 as refaz
- 2026-12-15T01:29:36Z — `prettier --check .` falha localmente só em `.ux-review/` (pasta da pessoa, fora do Git); o CI não vê, mas o `npm run verify` local para ali até a pessoa decidir o que fazer com a pasta
