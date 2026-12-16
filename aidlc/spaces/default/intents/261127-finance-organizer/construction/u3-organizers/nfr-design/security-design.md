# Desenho de Segurança — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- `security-requirements.md`, `performance-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` em `construction/u3-organizers/nfr-requirements/`.
- `functional-spec.md` da U3 (F1–F10 e os "Pontos para o NFR Design").
- `OrganizersPortV1`, os eventos e as perguntas em aberto em `contract-summary`.
- As migrações da U1 e da U2 em `supabase/migrations/`.

Os dois caminhos ao banco são os da U1: `withPersonTransaction`, com a identidade da pessoa, e `withServerCall`, só para a lista fechada de funções `private.*`. Nenhum caso de uso usa chave de serviço (NFR4.3).

## Mudanças no esquema

| Tabela | Mudança | Requisito |
|---|---|---|
| `app.membership` | `person_id` passa a aceitar vazio. Entram `display_name` e `ended_at`. Restrições: `active` exige pessoa e nome; `ended` exige os dois vazios, `last_used_at` vazio e `ended_at` preenchido | NFR7.9 |
| `app.membership` | Índice único parcial: no máximo uma `owner` `active` por organizador | NFR9.14 |
| `app.invitation` | Tabela nova: organizador, email, participação que convidou (chave composta com o organizador), resumo do código (único), `sent_at`, `expires_at`, `created_at`. Único por organizador e email. Row Level Security ligado e forçado | NFR3.12 |
| `private.invite_quota` | Contadores de envio por chave, sem dado pessoal: a chave é um HMAC do identificador da pessoa ou do convite | NFR3.16 |

## Regras de acesso diretas

| Tabela | Ler | Inserir | Alterar | Apagar |
|---|---|---|---|---|
| `invitation` | Membro ativo | Membro ativo, organizador compartilhado, `invited_by` é a própria participação ativa | Só `token_hash`, `sent_at` e `expires_at`, por membro ativo (reenvio) | Membro ativo (cancelar e limpar vencidos) |
| `membership` | Como na U1 | Nenhuma inserção nova direta | Só `last_used_at` da própria (U1) | Nenhum |
| `organizer` | Como na U1 | Só o Pessoal (U1) | Nenhum | Nenhum |

## Caminhos restritos

Todas as funções abaixo são `SECURITY DEFINER`, com `search_path` vazio. Como o dono delas ignora o Row Level Security, como `app.is_active_member` na U1, cada uma confere quem pede antes de escrever. As funções `app.*` só podem ser executadas por `authenticated` e leem a pessoa de `auth.uid()`. Uma recusa levanta erro e desfaz a transação (NFR3.13).

| Função | Quem pode | O que faz |
|---|---|---|
| `app.create_shared_organizer(nome)` | qualquer pessoa ativa | Cria o organizador `shared` e a participação de dona, com o nome do perfil |
| `app.is_member_email(organizador, email)` | membro ativo do organizador | Responde só sim ou não, comparando com o email dos perfis das participações ativas (NFR7.8) |
| `app.accept_invitation(resumo)` | quem tem o email do perfil igual ao convidado | Valida prazo e email, cria a participação `member` (ou nada, se já for membro), apaga o convite e devolve o organizador |
| `app.end_membership(participação, motivo)` | a própria pessoa (`left`, `account-deleted`, se não for a dona) ou a dona sobre outra (`removed`) | Encerra a participação e apaga pessoa, nome e último uso |
| `app.transfer_ownership_on_exit(organizador)` | a dona ativa | Passa a posse ao membro ativo mais antigo |
| `app.delete_organizer(organizador)` | a dona ativa de um compartilhado, ou a única participante ativa na exclusão da conta | Apaga convites, participações e o organizador |
| `app.delete_my_pending_invitations()` | a própria pessoa | Apaga os convites pendentes para o email do perfil dela |

Duas funções novas entram na lista fechada de `withServerCall`, que passa a ter 7:

| Função | O que faz |
|---|---|
| `private.invitation_preview(resumo)` | Para a tela de entrada sem sessão. Não escreve nada. Devolve só o estado (válido, vencido ou inexistente), o nome do organizador e o nome de quem convidou; nunca o email |
| `private.take_invite_quota(chave_pessoa, chave_convite)` | Incrementa, numa única instrução, os contadores da pessoa (10 por 24 h), do convite (1 a cada 10 min) e da aplicação (100 por dia), e devolve se cabe. Pedidos simultâneos não furam o limite, porque a contagem é atômica (NFR3.16) |

## Ordem nas transações

**Apagar organizador:**
1. Conta lançamentos e membros para a confirmação.
2. Publica `OrganizerDeleted`, enquanto a dona ainda é ativa. Categories (U2) limpa; Ledger (U4) e IncomeSplit (U6) limpam quando existirem.
3. Chama `app.delete_organizer`.

Até a U4 existir, um organizador com lançamentos não pode ser apagado: a chave dos lançamentos impede, e a transação falha inteira. A U3 testa com organizadores sem lançamentos e com lançamentos apagados no teste pelo dono das migrações, como a U2.

**Exclusão da conta** (reação a `AccountDeleted`, na transação da U7), para cada participação ativa:
1. Única participante: apaga o organizador como acima, com o motivo `account-deleted`.
2. Senão, se for a dona: `transfer_ownership_on_exit`.
3. `end_membership` e `MembershipEnded`.

No fim, `delete_my_pending_invitations`.

A cópia do catálogo de eventos no código (`catalog.asyncapi.yaml`) passa a descrever essa ordem.

## Código do convite e link

- **Código:** 32 bytes de `crypto.randomBytes` em base64url. No banco fica só o SHA-256 (NFR3.15).
- **Abertura:** `/convite/<código>` responde com `Referrer-Policy: no-referrer` e `Cache-Control: no-store`. Grava o código num cookie e redireciona para `/convite`, sem o código no endereço.
- **Cookie:** `invite_code`, só HTTP, seguro, `SameSite=Lax`, 1 hora (NFR14.4).
- **Cadastro:** o código também vai no endereço de volta do email de confirmação.
- **Códigos inexistentes:** contam no limitador da U1, com a ação nova `invite_open`, com o mesmo limite da entrada: 20 a cada 15 minutos por endereço de origem.
- **Risco aceito:** o primeiro pedido com o código aparece nos registros de requisição da Vercel, que guardam cerca de uma hora no plano gratuito.

## Outros pontos

- **Credenciais SMTP (NFR4.6):** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `INVITE_FROM` como variáveis de ambiente do servidor, no `.env.example` sem valores. Localmente, o capturador do Supabase local, sem senha.
- **Email do convite (NFR7.7):** leva o nome de quem convidou, o nome do organizador e o link; nada de valores.
- **Origem (NFR14.4):** as ações novas são Server Actions, cobertas pelo `proxy` da U1.
- **Registros (NFR13.8):** só código de ação, resultado e identificador de correlação.
- **Backups:** podem guardar emails de convites que já foram apagados, até a cópia sair da retenção de 4 cópias semanais (NFR12.1). Fica registrado como limite conhecido.

## Testes de segurança

1. Para `organizer`, `membership` e `invitation`: ler, inserir, alterar e apagar como não membro e como membro sem o papel, tudo recusado (NFR3.14).
2. Cada função restrita como dona, membro, não membro e sem sessão (NFR3.13).
3. Aceite com email diferente, código vencido, código inexistente acima do limite (NFR3.15).
4. Envios em paralelo acima de cada limite (NFR3.16).
5. Depois de sair, remover e excluir a conta: participação sem pessoa nem nome, e nenhum email de convite (NFR7.7, NFR7.9).
