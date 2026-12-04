# Alocação por Bolt — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `bolt-plan.md` (B1–B7), `inception/units-generation/unit-of-work.md`, `inception/practices-discovery/team-practices.md` (projeto solo) e as respostas Q2 e Q3 de `delivery-planning-questions.md`.

**Termos usados aqui:**
- **Bolt:** uma passada de construção sobre um pedaço do trabalho, que termina em algo que roda, com testes e com a sua aprovação.
- **Mob:** o grupo que constrói um Bolt junto.

**Quem constrói:** o escopo `mvp` não tem a etapa de formação de equipe, e o projeto é solo. Por isso, todo Bolt é construído pelo agente de desenvolvimento (aidlc-developer-agent) e conduzido por você. Você responde às perguntas, aprova os planos de código e aprova cada unidade no checkpoint.

**Revisão:** como não há revisão de código por outra pessoa, a revisão automatizada fica com a proteção de `develop` e `main` e com o CI (Prettier, ESLint, TypeScript estrito e cobertura de pelo menos 80%).

| Bolt | Unidade | Mob planejado | Quem aprova | Observação |
|---|---|---|---|---|
| B1 Fatia fina | U1 | aidlc-developer-agent | Você, no checkpoint da fatia fina | Inclui a configuração das contas Supabase, Vercel e GitHub, que você faz com as suas credenciais |
| B2 Categorias | U2 | aidlc-developer-agent | Você | — |
| B3 Registro completo | U4 | aidlc-developer-agent | Você | O maior Bolt (XL) |
| B4 Organizadores compartilhados | U3 | aidlc-developer-agent | Você | Inclui escolher o provedor de email de convite |
| B5 Resumo e exportação | U5 | aidlc-developer-agent | Você | — |
| B6 Divisão | U6 | aidlc-developer-agent | Você | — |
| B7 Conta, Perfil e exclusão | U7 | aidlc-developer-agent | Você | Depende dos textos legais que você escreve |

**Um Bolt de cada vez (Q3):** só há um Bolt em construção por vez. Por isso não há quadro de programa entre equipes. Se mais pessoas entrarem no projeto, U2, U3 e U4 podem ser construídas em paralelo, porque não dependem umas das outras.
