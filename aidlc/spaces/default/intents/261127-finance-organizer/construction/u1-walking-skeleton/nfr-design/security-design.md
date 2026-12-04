# Desenho de Segurança — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- `construction/u1-walking-skeleton/nfr-requirements/security-requirements.md`: NFR3.x, NFR4.x, NFR6.x, NFR7.x, NFR13.1–13.2 e NFR14.x, mais os achados R-07 e R-08 da revisão dessa etapa.
- `construction/u1-walking-skeleton/nfr-requirements/tech-stack-decisions.md`.
- Os fluxos F1–F6 de `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- Os contratos de `inception/contract-design/contract-summary.md`: portas, eventos na mesma transação e `Result`.
- As respostas Q1 e Q2 de `nfr-design-questions.md`.

Quando este desenho depende de um comportamento do Supabase, da Vercel, do Next.js ou do Postgres, ele diz o que precisa ser verdade. O B1 confere isso na documentação e num teste antes de seguir.

## 1. Autenticação e sessão (NFR14.1, NFR14.2, NFR7.3, NFR7.4, NFR4.2)

**Onde roda:** só no servidor. As telas de entrar e de criar conta enviam o formulário a ações do servidor, que chamam o Supabase Auth com o cliente de servidor do pacote oficial. O navegador nunca carrega um cliente do Supabase.

**Cookies:** a sessão devolvida pelo Supabase Auth vira cookies gravados pelo servidor, com `HttpOnly`, `Secure`, `SameSite=Lax` e `Path=/`.

**Renovação:** um intermediário de pedidos no servidor confere a sessão em cada navegação e a renova perto do vencimento, regravando os cookies. Uma página protegida sem sessão válida redireciona para "Entrar".

**Identidade validada:**
- **Como é obtida:** cada pedido valida o token de acesso pela assinatura, com as chaves públicas do projeto em cache no servidor. Se a validação local não estiver disponível no projeto, consulta o Supabase Auth.
- **O que ela contém:** `personId`, o email verificado e o nome de exibição guardado nos dados da conta.
- **O que entra no banco:** só o `personId` vai para a identidade aplicada na transação. O email e o nome são usados uma vez, para gravar o perfil na ativação.

**Link de confirmação sem depender do navegador (R-08 e achado da revisão desta etapa):**
- **Para onde o link aponta:** o modelo do email de confirmação, versionado na configuração do Supabase, aponta para `/auth/confirmar` na própria aplicação, com o resumo do token e o tipo de confirmação como parâmetros.
- **O que a rota faz:** valida esse resumo no servidor pela verificação de código do Supabase Auth, grava os cookies da sessão e redireciona ao início.
- **Por que funciona em qualquer navegador:** a confirmação não usa o fluxo que exige um verificador guardado no navegador do cadastro. Por isso funciona também quando o email é aberto em outro navegador, no navegador do aplicativo de email ou em outro aparelho.
- **O que o B1 testa:** cadastro num navegador e confirmação em outro.
- **O que acontece com um link expirado ou já usado:** a tela mostra "Este link não vale mais." com "Reenviar link".

**Pedidos forjados (NFR14.2):**
- **Conferência da origem:** toda ação que altera dados confere se o cabeçalho de origem é o domínio da aplicação. Se não for, recusa com 403, sem efeito.
- **Por que uma camada própria:** o framework também faz essa conferência, mas a aplicação a repete numa camada própria, com teste, para não depender dele.
- **Cookie:** `SameSite=Lax` impede o envio do cookie em pedidos de outros sites que não sejam navegação.

**Mensagens que não revelam contas (NFR7.4):** o cadastro sempre dá a mesma resposta. A entrada dá "Email ou senha incorretos." tanto para email inexistente quanto para senha errada (BR1.4, BR1.7).

## 2. Limite de tentativas (NFR3.7, Q1 — R-07)

**Por que um limitador próprio:**
- O NFR3.7 pedia o limite no provedor de autenticação, com 30 a cada 5 minutos por origem.
- Como o Supabase só vê o endereço das funções (R-07), a sua resposta à Q1 levou o limite por pessoa para o servidor da aplicação.
- Os números abaixo substituem os do NFR3.7.
- O limite do provedor fica só como teto geral.

| Ação | Chave | Limite | Janela | O que conta |
|---|---|---|---|---|
| Entrada | email + endereço real | 5 | 15 minutos | falhas de senha |
| Entrada | email (de qualquer endereço) | 30 | 60 minutos | falhas de senha |
| Entrada e cadastro | endereço real | 20 | 15 minutos | todas as tentativas |
| Reenvio do link | email | 1 | 60 segundos | todos os pedidos |
| Teto do provedor | endereço das funções | 300 | 5 minutos | todas as tentativas |

**Bloqueio por terceiros:** o limite fino de 5 falhas é por email e endereço juntos. Assim, alguém de outro endereço não bloqueia a entrada de uma pessoa com poucas tentativas. O teto de 30 por email só freia um ataque espalhado por muitos endereços.

**Endereço real:**
- É o primeiro valor do cabeçalho de endereço repassado que a plataforma da Vercel preenche e sobrescreve.
- O servidor só confia nele em homologação e em produção.
- Localmente, usa o endereço da conexão.

**Como as tentativas ficam guardadas:**
- **Tabela:** `private.auth_attempt (key_hash, action, window_start, count)`, num esquema que nenhum papel de usuário lê.
- **Chaves:** `key_hash` é um HMAC do email normalizado ou do endereço, com um segredo do ambiente. Nunca guarda o valor em claro.

**Como funciona, numa única função do banco por chamada:**
1. `private.check_attempt(action, key_hash, max, window)` grava a linha da chave, se for a primeira, num `INSERT ... ON CONFLICT DO UPDATE` atômico. Só a tentativa de reenvio, de cadastro e a contagem por endereço contam aqui. A função devolve se ainda há tentativas na janela. Na primeira tentativa a linha nasce com contagem 1 e a resposta é "permitida".
2. **Na entrada:** antes de chamar o Supabase Auth, o servidor consulta se a chave de falhas já passou do limite. Se a senha estiver errada, chama `private.record_failure(action, key_hash, window)`, que soma 1 da mesma forma atômica. Uma entrada correta não apaga as falhas, que vencem com a janela.
3. **Concorrência:** o `INSERT ... ON CONFLICT DO UPDATE` bloqueia a linha da chave. Duas tentativas ao mesmo tempo nunca contam como uma só.
4. **Limpeza:** linhas com janela vencida há mais de 24 horas são apagadas pela própria função, a cada chamada, com um limite de 100 linhas por vez.

**Resposta ao passar do limite:** "Muitas tentativas. Tente de novo em alguns minutos.", com HTTP 429. A resposta é a mesma, exista ou não o email.

## 3. Acesso a dados

### Papéis do banco

| Papel | Login | Ignora o Row Level Security | Dono das tabelas | Herda privilégios | Pode fazer |
|---|---|---|---|---|---|
| `app_server` | sim, pelo pooler | não (`NOBYPASSRLS`) | não | não (`NOINHERIT`) | assumir `authenticated` dentro de uma transação; executar só as funções `private.check_attempt`, `private.record_failure`, `private.health` e `private.record_metric` |
| `authenticated` | não | não | não | — | os privilégios de tabela e de coluna da seção "Privilégios por coluna" |
| dono das migrações (padrão do Supabase) | só pela CLI, na sua máquina | — | sim | — | aplicar migrações e fazer o backup (seção 7) |

- **Como `app_server` é criado:** numa migração SQL escrita à mão, como membro de `authenticated` com `NOINHERIT`.
- **O que `app_server` tem por conta própria:** nenhum privilégio de tabela. Os privilégios de `authenticated` só valem depois de assumir o papel.
- **As quatro funções privadas:** são `SECURITY DEFINER`, com `search_path` fixo, e só leem e escrevem as suas tabelas no esquema `private`.
- **Se o pooler não aceitar um papel de login próprio:** o B1 usa o papel padrão do pooler, com os mesmos limites aplicados por revogação de privilégios, e registra a troca.

### Os dois caminhos ao banco

**Caminho 1, com a pessoa:** todo caso de uso de domínio usa `withPersonTransaction`:

```text
withPersonTransaction(personId, work):
  se personId estiver vazio: exceção, sem abrir transação        (NFR4.5)
  BEGIN no pooler, como app_server
  SELECT set_config('role','authenticated',true),
         set_config('request.jwt.claims','{"sub":personId,"role":"authenticated"}',true)
  work(tx) — repositórios e assinantes de eventos recebem só tx
  COMMIT; em qualquer falha, ROLLBACK
```

**Caminho 2, sem pessoa:** só o limitador, a saúde e as métricas usam `withServerCall(fn)`.
- **O que ele faz:** executa uma única chamada a uma das quatro funções `private.*`, como `app_server`, sem assumir `authenticated`.
- **Por que não alcança dados:** como `app_server` não tem privilégio em nenhuma tabela da aplicação, esse caminho não lê nem grava dado de ninguém, mesmo por engano.

**Regra de lint:** o pool de conexões só pode ser importado pelos dois módulos desses caminhos. Um teste confere que `withServerCall` só aceita as quatro funções.

**Identidade só na transação:** os dois `set_config` com o terceiro argumento `true` valem só dentro da transação. A conexão volta limpa ao pooler.

**Sem identidade, nada passa:** as políticas usam `auth.uid()`, que lê `sub` das claims. Sem claims, `auth.uid()` é nulo e nenhuma linha passa (NFR4.5).

**Consultas:** usam o Drizzle sobre o driver Postgres, só dentro de `tx` (Q2).

### Políticas de Row Level Security (NFR3.1, NFR3.2, NFR3.5)

**Como as tabelas são preparadas:**
- Todas as tabelas da aplicação ficam no esquema `app`, com `ENABLE` e `FORCE ROW LEVEL SECURITY`.
- A função `app.is_active_member(organizer_id)` responde se `auth.uid()` tem participação `active` no organizador. Ela é `SECURITY DEFINER`, estável e com `search_path` fixo.

| Tabela | Ler | Inserir | Alterar |
|---|---|---|---|
| `user_profile` | `person_id = auth.uid()` | `person_id = auth.uid()` | `person_id = auth.uid()` |
| `organizer` | `is_active_member(id)` ou `personal_owner_id = auth.uid()` | `kind = 'personal'` e `personal_owner_id = auth.uid()` (só isso na U1) | nenhuma política na U1 (BR2.3) |
| `membership` | `is_active_member(organizer_id)` | `person_id = auth.uid()`, `role = 'owner'`, `status = 'active'`, e o organizador é `personal` com `personal_owner_id = auth.uid()` | `person_id = auth.uid()` |
| `category` | `is_active_member(organizer_id)` | `is_active_member(organizer_id)` | nenhuma na U1 |
| `transaction` | `is_active_member(organizer_id)` | `is_active_member(organizer_id)` e a participação autora é da própria pessoa | nenhuma na U1 |

### Privilégios por coluna (achado da revisão desta etapa)

**Por que não bastam as políticas:** o Row Level Security limita linhas, não colunas. As colunas que a pessoa pode alterar são limitadas por privilégios de coluna dados a `authenticated`:

| Tabela | `UPDATE` permitido só em | Fica fora do alcance da pessoa |
|---|---|---|
| `membership` | `last_used_at` | `role`, `status`, `organizer_id`, `person_id`, `joined_at` |
| `user_profile` | `display_name` (usado a partir da U7) | `email`, `activated_at`, `person_id`, `created_at` |
| demais tabelas | nenhuma coluna na U1 | todas |

**Teste:** um teste de integração tenta alterar cada coluna proibida como a própria pessoa e espera a recusa.

### Referências dentro do mesmo organizador (achado da revisão desta etapa)

**Chaves estrangeiras compostas:** fazem o banco recusar referências entre organizadores diferentes, mesmo que o caso de uso falhe:
- `transaction (organizer_id, category_id, kind)` referencia `category (organizer_id, id, kind)`. A categoria tem de ser do mesmo organizador e do mesmo tipo.
- `transaction (organizer_id, author_membership_id)` referencia `membership (organizer_id, id)`. A participação autora tem de ser do mesmo organizador.
- `membership (organizer_id)` referencia `organizer (id)`, e `category (organizer_id)` referencia `organizer (id)`.

**Unicidades:**
- `membership (organizer_id, person_id)` é única entre as participações `active`.
- `organizer (personal_owner_id)` é única. Uma checagem só permite o campo preenchido quando `kind = 'personal'` (NFR3.6).

**Teste:** um teste de integração tenta gravar um lançamento com a categoria ou a participação de outro organizador e espera a recusa do banco.

### Gravações que podem colidir (achado da revisão desta etapa)

Nenhuma colisão aborta a transação, porque todas usam `INSERT ... ON CONFLICT`:

- **Ativação (NFR3.6, NFR9.3):**
  - A ativação começa por `INSERT INTO user_profile ... ON CONFLICT (person_id) DO NOTHING RETURNING`.
  - Se nenhuma linha voltar, outra entrada da mesma pessoa já ativou, ou está ativando e confirma primeiro. Nesse caso a ativação termina sem publicar nada.
  - Só quem gravou o perfil publica `AccountActivated`, então o espaço pessoal e as categorias são criados uma vez.
  - A unicidade de `personal_owner_id` é a segunda barreira.
- **Registro repetido (NFR9.4):**
  - O registro usa `INSERT ... ON CONFLICT (author_membership_id, idempotency_key) DO NOTHING RETURNING`.
  - Se nada voltar, lê o lançamento existente na mesma transação, que continua válida, e compara tipo, valor, categoria e organizador.

**Teste:** os dois casos têm teste de integração com duas chamadas simultâneas.

### Sem passo privilegiado na ativação (NFR3.5)

A reação a `AccountActivated` cria o organizador, a participação e as categorias com a identidade da pessoa, nessa ordem, na mesma transação. As políticas de inserção acima permitem exatamente isso. O identificador do organizador é gerado na aplicação, então a inserção não depende de ler a linha de volta antes da participação existir.

### Testes que provam o isolamento (NFR3.3)

- **Por tabela, com dois usuários:** A e B são usuários reais no Supabase local. B tenta ler, listar, inserir, alterar e apagar dados de A, e tudo falha.
- **Sem identidade:** uma transação sem identidade não lê nenhuma linha.
- **`app_server` sem trocar de papel:** não lê nenhuma tabela da aplicação.
- **Colunas proibidas:** a pessoa não altera nenhuma coluna proibida.
- **Referências cruzadas:** referências entre organizadores são recusadas.
- **Catálogo:** uma consulta ao catálogo falha se alguma tabela do esquema `app` estiver sem Row Level Security ligado e forçado.

## 4. Segredos (NFR4.1, NFR4.2)

| Segredo | Onde fica | Quem usa |
|---|---|---|
| Conexão do `app_server` ao pooler | Variáveis de ambiente da Vercel, por ambiente, e `.env.local` | Só o servidor |
| URL e chave pública do Supabase Auth | Variáveis de ambiente sem o prefixo público do Next.js | Só o servidor |
| Segredo do HMAC do limitador | Variáveis de ambiente | Só o servidor |
| Credenciais SMTP do provedor de email | Configuração do Supabase Auth | Supabase |
| Credencial do dono do banco (migrações e backup) | Só na sua máquina, num gerenciador de senhas, nunca na Vercel nem no repositório | Você, pela CLI |
| Senha de criptografia do backup | Só na sua máquina, num gerenciador de senhas | Você |

**Regras:**
- **Prefixo público:** nenhuma variável tem o prefixo que o Next.js expõe ao navegador.
- **Exemplo no repositório:** `.env.example` traz só os nomes.
- **Arquivos locais:** `.gitignore` cobre `.env*.local`.
- **Varredura:** uma varredura de segredos roda no CI.
- **Teste de build:** procura os nomes das variáveis no pacote do navegador.

## 5. Entrada e saída de dados (NFR7.1, NFR7.2, NFR13.1, NFR13.2)

- **Validação na entrada:** cada ação do servidor valida o formulário com um esquema antes do domínio, conferindo tipos, tamanhos, formato de email e valor em centavos inteiros. Um formulário inválido volta com os erros por campo e o que foi digitado.
- **URLs:** só levam identificadores opacos.
- **Erros inesperados:** viram uma resposta genérica com o identificador de correlação. O registrador tem uma lista fechada de campos (ver `observability-design.md`).
- **Cabeçalhos de segurança, em todas as respostas:**
  - `Content-Security-Policy` com `default-src 'self'`, sem domínios de terceiros;
  - `Strict-Transport-Security`;
  - `X-Content-Type-Options: nosniff`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - `frame-ancestors 'none'`.

## 6. Dados no Brasil e terceiros (NFR6.1, NFR6.2, NFR7.3, NFR7.5)

- **Bancos:** os dois projetos Supabase ficam em `sa-east-1`.
- **Funções:** ficam em `gru1`. Se o plano gratuito recusar, o B1 para e você decide.
- **Fontes e ícones:** são servidos pela aplicação.
- **Email:** o provedor escolhido por você entra como servidor de email do Supabase Auth.
- **Testes locais:** o capturador de emails do Supabase local recebe as mensagens, e o teste ponta a ponta lê o link de lá.

## 7. Backup (NFR12.1 — achado da revisão desta etapa)

- **Como roda:** o script `scripts/backup.sh` roda na sua máquina com a CLI do Supabase, usando a credencial do dono do banco, que fica só com você (seção 4).
- **Como alcança o banco:** pelo pooler em modo de sessão, que aceita IPv4. A conexão direta do Supabase pode exigir IPv6 no plano gratuito.
- **O que entra no despejo:** o esquema `app` e o esquema `auth`, com as contas e os resumos das senhas, para que uma restauração devolva o acesso a todos. O esquema `private` fica de fora, porque é descartável.
- **Proteção do arquivo:** é criptografado com a senha do backup antes de ser gravado num disco seu no Brasil. Ficam as 4 cópias mais recentes.
- **Restauração:** o passo a passo em `docs/operacao/backup.md` restaura num Supabase local, e a restauração é testada antes do B7.
