# Desenho de Segurança — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:**
- Requisitos não funcionais da U7: `security-requirements.md` (NFR3.30–NFR3.32, NFR4.7, NFR6.4, NFR7.16–NFR7.20, NFR12.2, NFR12.3, NFR14.8–NFR14.16) e `tech-stack-decisions.md`.
- `functional-spec.md` (F1–F8) da U7.
- O evento `AccountDeleted` e a regra de mesma transação em `contract-summary`.
- O que já existe: a transação da pessoa (`withPersonTransaction`), a validação da sessão por `getClaims` em `src/platform/auth/identity.ts`, o `proxy.ts`, o limitador com chaves HMAC da U1 e o SMTP da Resend da U3.

O desenho da U1 à U6 continua valendo. Nada aqui muda o caminho do navegador: toda autenticação continua no servidor (NFR14.1).

## 1. A sessão viva dentro da transação (NFR14.15)

- **Problema:** `getClaims` confere o token de acesso pela assinatura, sem perguntar ao provedor. Um token emitido antes de "Sair", da troca de senha ou da exclusão continua com assinatura válida até expirar.
- **Identidade com a sessão:** `Identity` passa a levar `sessionId`, o `session_id` do token. Um token sem `session_id` é tratado como sem sessão (`identityFromClient` devolve `null`), ou seja, a conferência falha fechada.
- **Assinatura nova de `withPersonTransaction`:** passa a receber `{ personId, sessionId }` no lugar de `personId`.
  - Os chamadores da U1 à U6 já recebem a `Identity` de `getIdentity`. A mudança é mecânica e o TypeScript estrito aponta cada chamada; ela entra num passo próprio no início da Code Generation, com os testes existentes verdes antes de qualquer código novo.
  - Os testes de unidade usam os repositórios em memória e não abrem transação, então não mudam.
  - O apoio dos testes de integração (`tests/integration/support`) ganha `liveIdentity(personId)`, que grava uma linha em `auth.sessions` para a pessoa de teste, como dono do banco, e devolve a identidade com esse `sessionId`.
- **Conferência no mesmo comando:** o comando que abre a transação passa a ser `select set_config(...), set_config(...), private.assert_live_session(<sessionId>, <personId>)`. A função recebe os dois valores como parâmetros, então o resultado não depende da ordem de avaliação da lista do `SELECT`. Também não acrescenta nenhuma ida ao banco (NFR10.16).
- **A função `private.assert_live_session(session_id, person_id)`:**
  - é `security definer`, do dono das migrações, com `EXECUTE` só para `app_server`, o papel que abre as transações. Um teste de integração prova que a permissão é conferida antes de `set_config('role')` valer; se não for, o plano B é dar `EXECUTE` também a `authenticated`, o que continua seguro porque a função só confirma uma sessão que já pertence a quem chama;
  - lê `auth.sessions` pelo `id` e `user_id` recebidos, com `not_after` nulo ou futuro;
  - sem a linha, levanta o erro `SESSION_REVOKED`, que desfaz a transação.
- **O que o servidor faz com `SESSION_REVOKED`:**
  - numa Server Action ou num Route Handler, apaga os cookies e responde como sessão terminada (BR21.22);
  - num Server Component, que não pode gravar cookies, redireciona para `/auth/sair?motivo=sessao`, um Route Handler que apaga os cookies e leva a `/entrar`.
- **Sessão revogada:** "Sair" (escopo `local`), a troca de senha (escopo `others`), a exclusão e a tarefa de 30 dias apagam as linhas de `auth.sessions`. A partir daí, nenhuma transação daquela sessão grava nem lê no banco.
- **Páginas sem banco:** só páginas que não abrem transação podem aceitar o token revogado, até ele expirar. A duração do token de acesso é de 900 s nos dois ambientes, configurada no Supabase Auth (JWT expiry).
- **Ativação:** a ativação passa pela mesma conferência. Além disso, `user_profile.person_id` referencia `auth.users`, então uma pessoa excluída nunca ganha perfil de novo.

```text
withPersonTransaction({ personId, sessionId }, work):
  BEGIN
  SELECT set_config('role','authenticated',true),
         set_config('request.jwt.claims', {sub, role, session_id}, true),
         private.assert_live_session(sessionId, personId)   -- SESSION_REVOKED → ROLLBACK
  work(tx)
  COMMIT
```

## 2. Aceite atual e último uso sem consulta por pedido (NFR14.8, NFR10.16)

- **O cookie `session_meta`:**
  - é só HTTP, `Secure`, `SameSite=Lax`, `Path=/`;
  - carrega `{ sid, pv, tv, lu }`: o `session_id`, as versões aceitas da política e dos termos e o último uso;
  - é assinado com HMAC-SHA256 e o segredo `SESSION_META_SECRET` (NFR4.7). Um valor com assinatura inválida, ou com `sid` diferente do token, é tratado como ausente.
- **No `proxy.ts`, para páginas protegidas:**
  1. a conferência dos 30 dias vem primeiro, antes de qualquer renovação do token: com `session_meta` válido e `agora − lu > 720 h`, faz `signOut({ scope: 'local' })`, apaga os cookies e vai a `/entrar` (BR21.12), sem renovar a sessão;
  2. sem `session_meta` válido: uma consulta busca o aceite mais recente, e o servidor grava o cookie. Na primeira gravação depois de entrar, `lu` é o momento da entrada; num cookie perdido ou inválido de uma sessão já aberta, `lu` é o momento atual; isso está certo, porque o próprio pedido que chega sem o cookie é um uso da sessão. Uma sessão parada não manda pedidos, então ninguém regrava o cookie, e a tarefa `revoke_idle_sessions` revoga a sessão no provedor quando passam 30 dias sem renovação, com ou sem cookie;
  3. `pv`/`tv` diferentes das versões atuais do catálogo: redireciona a `/antes-de-comecar` (BR21.4). As ações protegidas recusam pelo mesmo teste;
  4. `agora − lu > 1 h`: regrava o cookie com `lu = agora`. Por isso o cookie é regravado no máximo uma vez por hora.
- **Apoio fora do navegador:** a tarefa agendada `revoke_idle_sessions` (pg_cron, diária, às 06:15 UTC, 03:15 em Brasília; o pg_cron agenda em UTC) apaga de `auth.sessions` as sessões com `coalesce(refreshed_at, updated_at, created_at)` anterior a 30 dias. Isso cobre um token de renovação roubado e parado.
- **Detecção de reuso:** fica ligada nos dois ambientes ("refresh token reuse detection", intervalo de reuso de 10 s). Ela cobre o token roubado e usado. O risco residual está aceito em `security-requirements.md`.

## 3. Aceite, versões e "Antes de começar" (NFR3.30, NFR14.11)

- **Tabela `app.policy_acceptance`:**
  - colunas `id`, `person_id`, `policy_version`, `terms_version`, `accepted_at` e `channel`;
  - restrição única `(person_id, policy_version, terms_version)`, para que aceitar de novo as mesmas versões não crie outra linha;
  - Row Level Security ligado e forçado;
  - políticas `SELECT` e `INSERT` com `person_id = auth.uid()`, sem `UPDATE` nem `DELETE`. Só a função de exclusão apaga.
- **Catálogo dos textos:**
  - `src/account/legal/` guarda os Markdown versionados e o catálogo `LEGAL_DOCUMENTS` (`kind`, `version`, `effectiveFrom`);
  - a versão atual é a de `effectiveFrom` mais recente que não está no futuro, no fuso de Brasília;
  - o email de contato vem de `PRIVACY_CONTACT_EMAIL`, do ambiente.
- **"Continuar":**
  - a ação é POST, protegida pela checagem de origem (NFR14.2) e conferida no servidor;
  - envia as versões mostradas na tela. Se elas diferem das atuais, a ação recusa sem gravar e a tela recarrega com o texto novo (NFR9.33).
- **Aceite do formulário (BR21.25):**
  - o `signUp` grava `accepted_policy_version`, `accepted_terms_version` e `accepted_at` no `user_metadata`, pelo servidor;
  - só a rota de confirmação `/auth/confirmar` usa esses valores para ativar;
  - a volta do Google e a recuperação nunca usam esses valores: sem perfil, levam a "Antes de começar".

## 4. Google (NFR14.12, NFR14.14)

- **Fluxo:** provedor Google do Supabase Auth, com `signInWithOAuth` no servidor e `flowType: 'pkce'`. O verificador de código fica no cookie só HTTP que o `@supabase/ssr` grava.
- **Volta:** a volta é `/auth/google/retorno`, que troca o código pela sessão e redireciona para uma URL limpa: Início, "Antes de começar" ou `/entrar`, conforme BR21.8 (NFR7.16).
- **Endereços de volta:** a lista de endereços aceitos no provedor tem só o domínio de cada ambiente e `http://localhost:3000` no local.
- **Segredo do cliente Google:** fica só nas configurações do Supabase Auth de cada ambiente (NFR4.7).
- **Ligação de identidades:** fica com o provedor, que liga pelo mesmo email verificado.
- **Cadastro nunca confirmado:** a senha dele deixa de valer conforme o comportamento do provedor para essa ligação.
- **Como cada parte é verificada:**
  - a lógica da aplicação (mesmo `personId`, aceite do formulário ignorado, "Antes de começar") é verificada no teste de integração. O teste cria a identidade Google no Auth local, como dono do banco;
  - a recusa da senha antiga é verificada no Auth local quando ele aceitar a ligação simulada;
  - de qualquer forma, o login real é conferido na lista de verificação de homologação antes da liberação, como diz NFR14.14.

## 5. Recuperação e troca de senha (NFR14.10, NFR14.12, NFR14.13, NFR14.16)

- **Pedido:**
  - o pedido chama sempre `resetPasswordForEmail`. O modelo do email de recuperação nos dois ambientes leva o link para `/auth/recuperar?token_hash={{ .TokenHash }}`, sem PKCE, para funcionar em outro navegador ou aparelho;
  - a ação ignora o resultado, salvo para registrar o código do erro sem o email, e devolve sempre o mesmo estado;
  - um 429 do provedor ou do limitador também devolve esse estado.
- **Limitador:** o limitador da U1 conta pedidos por chave HMAC do email (`keyHash('email', …)`), com no máximo 1 por 60 s e 5 por hora. Um pedido acima do limite não chama o provedor e devolve a mesma resposta. O email em texto nunca é guardado (BR21.20).
- **Link:**
  - o link abre `/auth/recuperar`, uma página com o botão "Continuar". Só o POST desse botão chama `verifyOtp({ type: 'recovery', token_hash })`, assim um leitor automático de emails que abre o link não gasta o token;
  - o provedor guarda um único token de recuperação por pessoa, então pedir outro invalida o anterior. O token é de uso único e expira em 3600 s ("Email OTP expiration" nos dois ambientes);
  - o token deixa de valer quando `verifyOtp` é aceito, ou seja, no "Continuar". Ali começa uma sessão de recuperação, e "Criar nova senha" fica disponível nela;
  - o provedor devolve o mesmo erro para link usado, expirado ou trocado. Por isso, quando `verifyOtp` é aceito, o servidor grava `HMAC(token_hash)` em `app.recovery_link_use` (só o hash e a data, sem pessoa nem email; Row Level Security forçado, sem políticas; a tarefa `purge_recovery_link_use` apaga as linhas com mais de 2 dias). Quando `verifyOtp` falha, a página mostra "Este link já foi usado" se o hash está na tabela, e "Este link expirou" se não está (BR21.10). Se a gravação do hash falhar depois de um `verifyOtp` aceito, a recuperação segue e só a mensagem de um reuso posterior sai como "expirou": o risco é de texto, não de segurança, e a falha é registrada;
- **Salvar:** `updateUser({ password })`, depois `signOut({ scope: 'others' })`. Este aparelho continua conectado.
- **Emails de autenticação:**
  - saem pelo SMTP próprio no Supabase Auth dos dois ambientes, com a mesma conta Resend da U3 (`SMTP_*`), remetente `no-reply@` do domínio;
  - limite de envio do Auth de 30 por hora;
  - um 429 no cadastro mostra a mensagem de NFR14.16.

## 6. Exclusão tudo ou nada (NFR3.31, NFR7.17, NFR9.30)

1. A ação "Excluir conta" é POST, protegida pela checagem de origem. Ela confere "EXCLUIR" no servidor e roda numa `withPersonTransaction` com a sessão viva.
2. **Trava primeiro:** o primeiro comando do caso de uso é `app.lock_my_account()`, que faz `select … from auth.users where id = auth.uid() for update` e devolve se a linha existe.
   - Um segundo pedido simultâneo passa pela conferência da sessão antes de o primeiro gravar (READ COMMITTED) e espera nessa trava.
   - Quando o primeiro grava, a linha não existe mais: a função devolve `false`, o caso de uso termina sem publicar nada e responde "conta já excluída", levando à T1 sem erro técnico (BR21.18).
3. O caso de uso publica `AccountDeleted` com o `personId` da sessão. As reações já registradas rodam nessa mesma transação: Organizers (U3) e os cartões do Account, que o catálogo chama de "Ledger (U4)", com as reações em cadeia. As reações já são idempotentes: publicar de novo não encontra nada (U3, U4, U6).
4. O caso de uso chama `app.delete_my_account()`. A função é `security definer`, do dono das migrações, com `EXECUTE` só para `authenticated`. Ela usa sempre `auth.uid()` e nunca recebe um identificador. Em ordem, ela:
   - apaga os aceites e o perfil;
   - grava `(person_id, deleted_at)` em `app.account_deletion_log`;
   - apaga a linha da pessoa em `auth.users`. Essa remoção leva junto, em cascata, `auth.identities`, `auth.sessions`, `auth.refresh_tokens` e os fatores.
5. Qualquer erro em qualquer passo desfaz tudo: a pessoa continua com acesso e com os dados.
6. **Viabilidade:** o papel dono das migrações precisa poder travar e apagar em `auth.users`. A primeira tarefa da Code Generation, depois da mudança de `withPersonTransaction`, é um teste de integração no Supabase local, na mesma versão dos ambientes. O teste confere a remoção em cascata e o rollback. Se a permissão não existir, a regra BR21.17 volta ao Desenho Funcional (`functional-spec.md`), sem aceitar estado intermediário.
7. **Referências a `auth.users`:** a única referência de tabela do produto é `user_profile` (NO ACTION), apagada antes. A migração mantém um teste de catálogo que falha se outra tabela passar a referenciar `auth.users`.
8. **`app.account_deletion_log`:** tem Row Level Security forçado e nenhuma política para `authenticated`. Só a função de exclusão grava nela, e a tarefa `purge_deletion_log` apaga as linhas com mais de 35 dias. O uso na restauração está no §11.

## 7. Quem não ativou (NFR3.32, NFR7.18)

- **"Não quero criar a conta":**
  - a ação é POST e roda numa `withPersonTransaction` com sessão viva;
  - chama `app.delete_my_unactivated_account()`, que é `security definer` e apaga `auth.users` de `auth.uid()` só se não existe `user_profile`;
  - depois, apaga os cookies.
- **A tarefa `cleanup_unactivated_users`:**
  - é pg_cron, diária, às 06:30 UTC (03:30 em Brasília), e roda como dono;
  - apaga até 500 pessoas de `auth.users` com `created_at` anterior a 7 dias e sem `user_profile`;
  - não tem `EXECUTE` para `authenticated`;
  - grava o resultado (quantas removeu, quantas ainda esperam, sucesso ou erro) em `private.job_run_log`, como as outras tarefas da U7 (observability-design);
  - pg_cron está disponível no plano gratuito do Supabase, e a migração habilita a extensão.

## 8. Dados pessoais fora da aplicação (NFR6.4, NFR7.20, NFR12.2)

- **Funções da Vercel:** continuam em `gru1`. A tabela nova fica no banco de `sa-east-1`.
- **Serviços que recebem dado pessoal:** a política lista a Resend (endereço e mensagem dos emails de autenticação; registros de entrega pelo prazo do plano), o Supabase Auth (email e IP nos registros da plataforma) e a Vercel (IP e caminho nos registros de execução), cada um com o prazo do respectivo plano. Esses prazos entram na revisão dos textos antes da liberação.
- **Backups:** `docs/operacao/backup.md` e `scripts/backup.sh` passam a apagar por data as cópias com mais de 35 dias, inclusive as feitas antes de merges e os arquivos exportados da lista de exclusões (§11), em vez de manter as 4 mais recentes.

## 9. Ações novas e cabeçalhos (NFR14.9, NFR14.11)

- **Ações novas:** todas são Server Actions POST (aceitar, desistir, sair, excluir, pedir link, salvar senha), com a checagem de origem do `proxy.ts`.
- **Páginas novas:** `/antes-de-comecar`, `/recuperar-senha` (T2), `/nova-senha` e `/perfil/privacidade` entram em `PROTECTED_PREFIXES` ou em uma lista própria de páginas de autenticação, conforme a página.
- **Sair (NFR14.9):** a ação "Sair" chama `signOut({ scope: 'local' })`, que revoga no provedor a sessão e os tokens de renovação daquele aparelho, e apaga os cookies da sessão e o `session_meta`. Como a linha em `auth.sessions` deixa de existir, qualquer transação com o token antigo falha em `assert_live_session` (§1).
- **Cabeçalhos:** as páginas protegidas mantêm `Cache-Control: no-store`. As páginas públicas dos textos (`/politica-de-privacidade`, `/termos-de-uso`) podem ser estáticas.
- **Tema:** o cookie `theme` (`automatic | light | dark`) não é dado pessoal. O layout raiz o lê no servidor e aplica a classe antes da primeira pintura.

## 10. Segredos e configuração (NFR4.7)

Variáveis novas no `.env.example`, sem valores:
- `SESSION_META_SECRET`, com pelo menos 32 caracteres e diferente por ambiente;
- `PRIVACY_CONTACT_EMAIL`.

Configurações no painel do Supabase Auth de cada ambiente, registradas no roteiro de operação:
- o cliente Google (ID e segredo);
- o SMTP próprio;
- a duração do token de acesso (900 s) e a expiração do link (3600 s);
- a detecção de reuso e o limite de emails (30 por hora);
- os endereços de volta.

## 11. Restaurar um backup sem trazer contas excluídas de volta (NFR12.3)

- **Exportação:** a cada backup semanal, `scripts/backup.sh` também exporta `app.account_deletion_log` para `exclusoes-<data>.csv.enc`, criptografado como o backup, com só o identificador e a data. Esses arquivos seguem a retenção de 35 dias (§8).
- **Antes de restaurar:** o roteiro tenta exportar a lista do banco atual (`exclusoes-atual.csv.enc`). Se o banco não puder ser lido, usa o arquivo exportado mais novo e registra o risco residual de `security-requirements.md`.
- **Depois de restaurar:** o roteiro roda `npm run ops:redelete -- <arquivo>`, um script TypeScript que usa o próprio código do servidor. Para cada pessoa da lista excluída depois da data do backup restaurado, o script:
  1. confere que a pessoa existe no banco restaurado (se não existe, passa adiante);
  2. grava, como dono do banco, uma linha temporária em `auth.sessions` para ela;
  3. roda o mesmo caso de uso de exclusão numa `withPersonTransaction` com essa sessão. A remoção em `auth.users` leva a linha temporária junto.
- **Mesmo caminho:** a reexclusão passa pelas mesmas reações de `AccountDeleted` e pela mesma função. Não existe um segundo caminho de exclusão.
- **Teste:** o teste de restauração no Supabase local faz um backup, exclui uma pessoa, restaura o backup e roda o script. A pessoa e os dados dela não existem ao final, e os totais dos compartilhados ficam iguais. O teste roda nos dois casos, com a lista do banco atual e com o arquivo exportado.
