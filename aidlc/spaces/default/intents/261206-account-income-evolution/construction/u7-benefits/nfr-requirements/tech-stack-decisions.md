# Decisões de stack — U7 (VR/VA e textos legais)

**Entradas:** `codekb/money-circle/technology-stack.md`, os requisitos desta etapa e as decisões de stack de U6.

U7 não traz biblioteca, serviço nem variável nova. Tudo usa o que o projeto já tem.

| Tema | Escolha | Por quê | Alternativa descartada |
|---|---|---|---|
| Dados | PostgreSQL do Supabase (`sa-east-1`), com duas tabelas novas, uma coluna nova em `app.transaction` e outra em `app.recurring_series` | O mesmo banco e o mesmo isolamento por RLS de U1 a U6 (NFR2.44, NFR2.45, NFR4.7) | Guardar o saldo do benefício numa coluna: exigiria manter a soma em cada gasto, em todos os organizadores |
| Saldo e uso | Leituras restritas no banco (SECURITY DEFINER) | Passam por cima da RLS do organizador só para os benefícios da própria pessoa, incluindo os organizadores que ela deixou (NFR2.47) | Somar pela RLS do gasto: perderia os organizadores deixados (revisão 1, R-02) |
| Conferência do benefício | Gatilho no banco (ADR-015), além da conferência no servidor | O banco é a última linha de defesa, como nas outras regras de dono | Só no servidor: uma chamada direta à API passaria |
| Textos legais | Uma versão nova no catálogo de `src/account/legal/`, em Markdown | O catálogo, o aceite versionado e o `proxy` já existem | Uma tabela de versões no banco: nada no produto pede isso |
| Telas | Next.js App Router com componentes do servidor e o UiKit (`CategoryBars`, `MonthNav`, `AmountField`, `ConfirmDialog`, `States`) | O mesmo padrão de R13 | — |
| Testes | Vitest (unidade, componentes e integração no Supabase local), Playwright com axe e Lighthouse | `team.md`, Testing Posture | — |
