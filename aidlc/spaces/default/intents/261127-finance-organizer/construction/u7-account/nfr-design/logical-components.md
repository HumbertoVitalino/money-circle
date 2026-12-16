# Componentes Lógicos — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** os requisitos não funcionais da U7 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Componente | O que a U7 acrescenta | Requisitos |
|---|---|---|
| Account, domínio | Catálogo dos textos legais e versão atual, regra do aceite atual, texto "EXCLUIR" | BR21.1–BR21.5, BR21.16, BR21.23 |
| Account, aplicação | Ativar com aceite, aceitar versão nova, desistir, pedir link, salvar senha, sair, excluir a conta | NFR9.29–NFR9.33 |
| Account, infraestrutura | Repositório de aceites, chamadas a `app.delete_my_account()` e `app.delete_my_unactivated_account()`, adaptador do Supabase Auth (Google, recuperação, senha, sair) | NFR3.30, NFR3.31, NFR14.10, NFR14.12, NFR14.13 |
| Plataforma, autenticação | `Identity` com `sessionId`; cookie assinado `session_meta`; regras novas no `proxy.ts` (aceite, 30 dias, páginas novas) | NFR14.8, NFR14.15, NFR10.16 |
| Plataforma, banco | `withPersonTransaction` com `private.assert_live_session()` no comando de abertura | NFR14.15, NFR1.24 |
| Plataforma, registro | Prefixos e códigos novos | NFR13.15 |
| Telas | T1 com Google e caixa de aceite, diálogo de leitura dos textos, "Antes de começar", T2, "Criar nova senha", itens de T13 (Tema, Privacidade e dados, Sair, Excluir minha conta), ConfirmDialog com "EXCLUIR", páginas públicas dos textos | NFR8.7, NFR2.6 |
| Banco | Uma migração gerada (`policy_acceptance`, `account_deletion_log`, `recovery_link_use`, `private.job_run_log`) e uma escrita à mão (Row Level Security, `assert_live_session`, `lock_my_account`, `delete_my_account`, `delete_my_unactivated_account`, extensão pg_cron e as quatro tarefas) | NFR3.30–NFR3.32, NFR12.3, NFR14.15 |
| Provedor de autenticação (configuração) | Google, SMTP próprio da Resend, duração do token, expiração do link, detecção de reuso, limite de emails, endereços de volta | NFR14.12, NFR14.16, NFR4.7 |
| Operação | Roteiro de backup com retenção por data e exportação da lista de exclusões; roteiro de restauração com o script `ops:redelete`; consulta diária | NFR12.2, NFR12.3, NFR13.16 |
| Testes | `withPersonTransaction` com a identidade e a sessão em todos os chamadores; `liveIdentity` no apoio dos testes de integração | NFR14.15, NFR11.10 |

**Acessibilidade (NFR8.7):**
- As telas novas usam os componentes shadcn/ui do Orçabeto que já passam no axe: `Checkbox` com `Label` e a mensagem de erro ligada por `aria-describedby`; `Dialog` e `AlertDialog` (Radix) para a leitura dos textos e o ConfirmDialog, que prendem o foco e o devolvem ao gatilho; `RadioGroup` com rótulo para o Tema.
- "Excluir conta" usa `aria-disabled` com o motivo lido pelo leitor de tela.
- Os testes do Playwright rodam o axe em T1, "Antes de começar", T2, "Criar nova senha", Perfil e o ConfirmDialog. Um teste faz o caminho criar conta com aceite, trocar o tema e excluir a conta só com o teclado.

**Falhas e alcance:**
- Uma falha na exclusão desfaz tudo e afeta só aquela pessoa.
- O provedor fora do ar impede entrar, recuperar e excluir, mas não afeta quem já tem sessão e só lê ou grava (a sessão viva é conferida no banco).
- Uma tarefa agendada que falha só atrasa a limpeza ou a revogação por um dia e aparece na consulta diária.
- `SESSION_META_SECRET` trocado invalida os cookies `session_meta`; cada pessoa refaz uma consulta na próxima página, sem sair.

**Infraestrutura nova:** a extensão pg_cron no banco e as configurações do Supabase Auth listadas acima; nenhum serviço novo.
