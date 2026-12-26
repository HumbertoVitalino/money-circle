# Liberação para produção

Lista de verificação do pull request de `develop` em `main`. O merge é a sua aprovação deliberada para produção (`docs/operacao/ambientes.md`); marque cada item no pull request antes dele. Com a U7 em produção, o cadastro abre para pessoas de fora.

## Antes do merge

### Homologação conferida

- [ ] A verificação `entrega-homologacao` do último commit de `develop` está verde (saúde, `/api/saude/email`, `/api/saude/config`, páginas legais, retorno do Google sem código, Google do ambiente, ponta a ponta e Lighthouse).
- [ ] A execução mais recente do `auth-config.yml` em `develop` está verde.
- [ ] Intenção 261206, U5 (cartões compartilhados): a demonstração de B5 foi feita em homologação com duas contas: criar um cartão, convidar quem divide um organizador, aceitar em Pendências, lançar uma compra à vista depois do fechamento (entra na fatura do mês seguinte), abrir a fatura pelos dois lados (com a linha "Pessoal de [nome] (somado)" para quem não vê aquela compra), registrar um pagamento pelo dono e um repasse pela convidada, e conferir que o saldo do painel não mudou com eles.
- [ ] O Lighthouse do `conferir` mediu o painel e a fatura do "Cartão (referência)", cada um com mediana de LCP até 3.000 ms (NFR1.40, NFR1.52), e o `lighthouse-landed.mjs` não acusou nenhuma medida fora da página pedida.
- [ ] A conferência dos compartilhamentos de `volta-atras.md` ("Cartões compartilhados (U5)"), rodada em homologação como o dono do banco, deu zero.
- [ ] Intenção 261206, U6 (caixinhas): em homologação, criar uma caixinha com o valor que ela já tem, aplicar (com o aviso de saldo negativo quando for o caso), ter um resgate acima do valor recusado, atualizar o valor, apagar um movimento, arquivar e restaurar; e conferir no painel o bloco "Investimentos" e a linha "Patrimônio total (saldo + caixinhas)" do mês atual. A verificação `entrega-homologacao` abriu a tela Investimentos pelo bloco, com as duas caixinhas de referência da conta de teste.

### Intenção 261206, U7: VR/VA

- [ ] Fatia 4 (VR/VA e textos legais) conferida em homologação: cadastrar o VR, registrar uma recarga de R$ 800,00, lançar na Casa um gasto de R$ 90,00 pago com o VR (o "De quem é" travado em Só minha, com a frase, e o campo Cartão escondido), conferir que o saldo do mês não mudou, que o saldo do VR caiu e que o outro membro vê só "VR/VA"; ver o "Onde gastei"; apagar uma recarga; arquivar e restaurar. A verificação `entrega-homologacao` abriu a tela VR/VA pelo bloco "VR/VA", com o "VR (referência)" da conta de teste.
- [ ] Uma conta que só tinha aceitado a política `2026-12-v1` passou por "Antes de começar", que diz o que a política nova trata, e seguiu depois do aceite.
- [ ] O dono do produto revisou `src/account/legal/privacy-policy/2026-12-v2.md`: a seção "VR e VA", "Quem vê o quê", a exclusão de conta, o provedor de email (Brevo, na União Europeia, conforme `ambientes.md`, seção 3) com a região e o prazo de retenção de cada serviço. O comentário de revisão do topo foi tirado, e a data de vigência no catálogo (`2026-12-10`) é a do dia da liberação ou anterior.
- [ ] A promoção leva as quatro fatias da intenção 261206 juntas (Ideação D-07, D-21): `develop` tem U1 a U7 publicadas e conferidas em homologação, e nada da intenção foi para produção antes.
- [ ] O backup de produção do dia foi feito, porque a promoção traz migrações (as das quatro fatias).

### Intenção 261211: página de apresentação e aviso de cookies

- [ ] Em homologação, numa janela anônima, `/` mostra a página de apresentação; com sessão, `/` leva ao Painel. O simulador da divisão responde aos valores digitados, e "Criar conta" e "Entrar" levam às telas certas.
- [ ] O aviso de cookies aparece na primeira visita (na página, em "Entrar" e no app), não cobre a barra de navegação nem os botões, e depois de "Aceitar" não volta mais. O link dele abre a seção "Cookies" da política em vigor.
- [ ] O Lighthouse da página de apresentação no `conferir` teve mediana de 90 ou mais em desempenho, acessibilidade, boas práticas e SEO (NFR3), sem medida fora de `/`.
- [ ] `https://orcabeto-homologacao.vercel.app/robots.txt` bloqueia tudo (`Disallow: /`). Depois do merge, `robots.txt` de produção libera `/`, bloqueia as telas logadas e aponta o `sitemap.xml`, e o `sitemap.xml` lista a página e os textos legais com o domínio de produção.
- [ ] O dono do produto revisou `src/account/legal/privacy-policy/2026-12-v3.md`, a seção "Cookies" (cada cookie com nome, finalidade, categoria e duração), e a data de vigência no catálogo (`2026-12-11`) é a do dia da liberação ou anterior. Uma conta que só tinha aceitado a `2026-12-v2` passou por "Antes de começar" e seguiu depois do aceite.
- [ ] A imagem de compartilhamento (`/opengraph-image`) e o ícone aparecem ao colar o endereço numa conversa.

### Intenção 261213: ajustes antes da primeira subida e painel administrativo

- [ ] Em homologação, uma conta com aceite pendente que abre `/cartoes` e `/investimentos` cai em "Antes de começar"; sem sessão, as duas levam a "Entrar".
- [ ] Em homologação, uma conta comum recebe "página não encontrada" em `/admin`; a sua conta, cadastrada em `private.admin` pelo SQL de `admin.md`, vê "Funil", "Uso", "Saúde técnica" e "Série", e a troca para 90 dias funciona.
- [ ] A página de apresentação diz "Grátis durante o lançamento. Sem cartão de crédito." e "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo", e "Quanto custa?" diz que nada muda sem o aceite da pessoa.
- [ ] No Perfil, "Enviar sugestão ou relatar problema" abre o aplicativo de email para `contato@orcabeto.com.br` com o assunto "Sugestão ou problema no Orçabeto", e a caixa `contato@orcabeto.com.br` recebe emails.
- [ ] A tarefa `record_daily_metrics` aparece em `private.job_run_log` de homologação com `ok = true` depois das 03:00 de Brasília (`observabilidade.md`).

### Intenção 261214: identidade visual Aconchego

- [ ] `develop` tem as cinco unidades da intenção publicadas em homologação (U1 a U3 e U5 nos PRs #19, #20 e #21; U4 no PR #22), e a `entrega-homologacao` do último commit está verde, com o Lighthouse de `/` em 90 ou mais de desempenho (NFR3).
- [ ] Em homologação, em claro e em escuro: a apresentação, "Entrar", "Criar conta", o Painel, Lançamentos, Cartões e Perfil mostram a identidade nova (creme, tinta e damasco; títulos na Shantell Sans; valores na Atkinson Hyperlegible), sem nenhuma cor antiga (grafite, coral, esmeralda ou dourado).
- [ ] O botão de tema troca na hora, sem recarregar, e a página seguinte já abre no tema escolhido, sem piscar o outro. No Perfil, o seletor (Claro, Escuro, Automático) mostra a mesma escolha.
- [ ] Um endereço que não existe mostra a página de "não encontrado" com a gatinha e o caminho de volta. Nenhum texto, `alt` ou título escreve o nome da gatinha.
- [ ] O registro rápido e as outras folhas abrem e fecham com a animação nova; com "reduzir movimento" ligado no celular, nada anima.
- [ ] Os modelos de email do Auth foram aplicados em homologação com `scripts/apply-auth-config.mjs`, e os emails de confirmação, de troca de senha e de convite chegaram no Gmail com o logotipo e as cores novas.
- [ ] A rodada com quem testou foi feita em homologação: pelo menos 5 pessoas viram a versão nova, e a maioria não citou aparência genérica ou "de IA" (medida de sucesso da intenção).
- [ ] Logo depois do merge: aplicar os modelos do Auth em produção com `scripts/apply-auth-config.mjs` (`APP_ORIGIN='https://orcabeto.vercel.app'`), depois que a publicação de produção estiver no ar.

### Intenção 261220: primeiros passos guiados

- [ ] **Teste com 3 duplas novas em homologação (NFR6).** Cada dupla faz o caminho sozinha, sem ajuda: uma pessoa cria a conta, cria o organizador e convida; a outra aceita pelo link. Pelo menos 2 das 3 duplas chegam às duas pessoas dentro do mesmo organizador. Anote onde cada dupla parou ou hesitou. Com menos de 2, a intenção não está pronta.
- [ ] **Política de privacidade em vigor contra os dois dados novos.** O perfil passou a guardar a escolha de uso ("Com outra pessoa" ou "Só para mim") e o momento em que a pessoa dispensou o cartão "Primeiros passos". A política em vigor (`src/account/legal/privacy-policy/2026-12-v3.md`) lista os dados guardados e não cita esses dois. O dono do produto lê a lista e decide se publica uma versão nova da política, que pede o aceite de todos outra vez; um texto já publicado nunca é editado.
- [ ] No celular, "Compartilhar link" abre o menu de compartilhar do aparelho com o texto e o link do convite; fechar o menu não mostra erro. No computador, o mesmo botão copia o convite. O link recebido pela conversa e o recebido por email abrem o mesmo convite.
- [ ] Uma pessoa convidada entra **pelo Google** com o email do convite, aceita os textos em "Antes de começar" e chega a "Você entrou em [organizador]", e não ao Painel. O teste automático cobre esse caminho sem a tela real do Google.
- [ ] Um convite aberto com a conta de outro email mostra "Sair e entrar com outra conta", e depois de entrar com a conta certa a pessoa cai no organizador.
- [ ] Uma conta que já tinha renda ou organizador compartilhado antes desta entrega continua entrando direto no Painel. Se faltar algum passo, ela vê o cartão "Primeiros passos", que some ao ser dispensado e não volta em outro aparelho.
- [ ] A promoção leva a migração `20261220182135_onboarding_first_steps.sql` (duas colunas novas em `app.user_profile`, sem mudar dados que já existem), então o backup de produção do dia foi feito.

### Login real pelo Google em homologação

- [ ] Uma conta Google nova entra, passa por "Antes de começar", aceita e chega ao Início com o espaço Pessoal.
- [ ] Uma conta que já existia com o mesmo email (criada por email e senha) entra pelo Google e cai na mesma conta, com os mesmos dados.
- [ ] Cancelar na tela do Google volta para "Entrar" sem mensagem de erro.

### Google de produção

- [ ] No Google Cloud, a tela de consentimento do cliente de produção está em **"Em produção"** (não em "Teste"), com o nome, o logo, o domínio e os links da política e dos termos de produção.
- [ ] O cliente OAuth de produção tem como endereço de volta autorizado `https://<ref-de-produção>.supabase.co/auth/v1/callback`.

### Textos legais v1

- [ ] O dono do produto revisou `src/account/legal/privacy-policy/2026-12-v1.md` e `src/account/legal/terms/2026-12-v1.md`.
- [ ] A política lista cada serviço que recebe dado pessoal (Supabase, Vercel, o provedor de email) com a região e o prazo de retenção de cada um (NFR7.20), e o prazo dos backups, 35 dias (NFR12.2).
- [ ] O comentário de revisão do topo dos arquivos foi tirado e a data de vigência no catálogo (`src/account/legal/catalog.ts`) é a do dia da liberação ou anterior.

### Configuração de produção

- [ ] Supabase Auth de produção configurado como em `ambientes.md`, seção 7: Google ligado com o cliente de produção, modelo de recuperação, token de 900 s, rotação com reuso de 10 s, link de 3600 s, 30 emails por hora, SMTP próprio, _Site URL_ e os quatro endereços de volta.
- [ ] Conferência local passou: `SUPABASE_ACCESS_TOKEN=… SUPABASE_PROJECT_REF=<produção> APP_ORIGIN=<domínio de produção> node scripts/check-auth-config.mjs` respondeu `ok`.
- [ ] Na Vercel (Production): `SESSION_META_SECRET` com 64 caracteres, diferente do de homologação, e `PRIVACY_CONTACT_EMAIL` com o email dos pedidos.
- [ ] No GitHub, o ambiente `producao` tem a variável `APP_ORIGIN`.

### Backup e restauração

- [ ] Backup do dia feito com `scripts/backup.sh` (gera também `exclusoes-<data>.csv.enc`).
- [ ] Restauração testada no Supabase local com esse backup, seguida de `npm run ops:redelete` (`backup.md`), com as contagens conferidas.

## Logo depois do merge

Na primeira publicação de produção, estas conferências são feitas em `orcabeto.vercel.app`, antes de apontar o domínio (intenção 261206, Deployment Pipeline, Q1).

- [ ] A verificação `entrega-producao` ficou verde.
- [ ] Um login em produção com uma conta Google que **não** está na lista de teste do Google Cloud funcionou (prova que a tela de consentimento está mesmo em "Em produção").
- [ ] Criar conta com email em produção pede a caixa de aceite e o email de confirmação chega.
- [ ] Intenção 261213: entre em produção com a sua conta (para ela ter perfil), cadastre-se como administrador de produção pelo SQL de `admin.md`, rodado como dono do banco de produção, e confira que `/admin` abre com as quatro seções. Confira também que `robots.txt` de produção bloqueia `/admin`.
- [ ] Se algo falhar: `volta-atras.md` ("Primeira publicação de produção", na primeira vez).

## Apontar o domínio (só na primeira publicação de produção)

- [ ] Na Vercel, `orcabeto.com.br` foi acrescentado em **Settings → Domains**, e o registro pedido pela Vercel foi criado na Cloudflare.
- [ ] O `APP_ORIGIN` de produção virou `https://orcabeto.com.br` no ambiente `producao` do GitHub e em Production na Vercel.
- [ ] O _Site URL_ e os endereços de volta do Supabase Auth de produção, e as origens do cliente Google, usam o domínio; `node scripts/check-auth-config.mjs` com o `APP_ORIGIN` novo respondeu `ok`.
- [ ] O `deliver.yml` foi rodado à mão (`workflow_dispatch`) em `main`, sem pular a conferência, e o `entrega-producao` ficou verde sobre `orcabeto.com.br`.
- [ ] Um login e um cadastro em `https://orcabeto.com.br` funcionaram, e o link do email de confirmação aponta para o domínio.
- [ ] `ambientes.md`, seção 8, diz que a produção está no ar no domínio.
- [ ] O monitor de disponibilidade de `https://orcabeto.com.br/api/saude` foi criado, e o email de teste dele chegou (`observabilidade.md`, "Alertas de produção").
- [ ] O fluxo `indicators.yml` rodado à mão em `main` terminou verde.
