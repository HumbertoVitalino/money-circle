# Desenho de Desempenho — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** os requisitos não funcionais da U7 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Requisito | Solução |
|---|---|
| NFR1.24 | O aceite atual e o último uso vêm do cookie assinado `session_meta` (security-design §2); a conferência é um HMAC em memória, sem banco. A sessão viva vai no mesmo comando que abre a transação (§1), sem ida a mais. A medição antes e depois roda no roteiro de medição de homologação com 50 pedidos à página Início. |
| NFR1.25 | "Antes de começar", T2, "Criar nova senha" e "Privacidade e dados" são páginas do servidor sem consulta pesada: no máximo uma leitura (o aceite mais recente em "Privacidade e dados"). Os textos legais são Markdown do próprio pacote, sem banco. |
| NFR1.26 | A exclusão é uma transação só, com as reações que já existem; os comandos em lote das reações (U3, U4, U6) são usados como estão. O teste de integração monta 10.000 lançamentos, 5 compartilhados e 24 meses e mede a transação abaixo de 3 s, sob o `statement_timeout` de 5 s de `app_server`. A página do Perfil que hospeda a ação declara `maxDuration = 30`. |
| NFR2.6 | Quem já aceitou não passa por nenhuma tela nova: o `proxy.ts` só redireciona quando as versões do cookie diferem das atuais. |
