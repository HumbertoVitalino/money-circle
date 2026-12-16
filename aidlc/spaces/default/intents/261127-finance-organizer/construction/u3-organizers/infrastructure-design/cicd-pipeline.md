# Esteira de Entrega — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `security-design.md`, `reliability-design.md`, `performance-design.md`, `scalability-design.md`, `observability-design.md` e `logical-components.md` da U3; `functional-spec.md`; `components` e `contract-summary`.

A esteira da U1 continua sem etapa nova: `ci.yml` em todo pull request e `deliver.yml` a cada merge em `develop` e `main`, com migrar, publicar e conferir.

## O que a U3 muda

| Etapa | Mudança |
|---|---|
| CI (`ci.yml`) | Nenhuma etapa nova. O `npm run verify` roda os testes da U3 com o envio apontado para o capturador do Supabase local, habilitado em `supabase/config.jsonc` e configurado por `scripts/local-env.mjs` |
| Migrações (`deliver.yml`, etapa 5) | Aplica as duas migrações da U3. A de `membership` preenche o nome das participações existentes e cria o gatilho de cópia do nome antes de criar as restrições (`infrastructure-specification.md`), então o código anterior continua funcionando com o esquema novo |
| Publicação (etapa 6) | As variáveis SMTP precisam existir no ambiente da Vercel antes do merge. Sem elas, convidar responde com a falha de envio de BR10.7, e o resto do produto segue funcionando |
| Conferência (etapa 7) | Ganha uma conferência de SMTP: o fluxo chama `/api/saude/email` com o cabeçalho `HEALTH_CHECK_TOKEN`. A rota abre a conexão SMTP e autentica (`verify` do Nodemailer), sem enviar email nem gastar cota. Responde só "ok" ou "indisponível". Falha na homologação bloqueia a promoção para `main`; em produção, abre o alerta da U1. O teste de homologação continua sem enviar convite |

## Segredos

| Segredo | Onde | Quem cadastra |
|---|---|---|
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM` | Variáveis de ambiente da Vercel, Production e Preview, separadas por ambiente | Você, no B1, depois de escolher o provedor |
| `HEALTH_CHECK_TOKEN` | Variável de ambiente da Vercel e segredo dos ambientes `homologacao` e `producao` do GitHub, com 64 caracteres aleatórios diferentes por ambiente | Você, no B1 |

Nada disso vai para o repositório; o `.env.example` traz só os nomes. O `docs/operacao/segredos.md` passa a dizer que as credenciais SMTP ficam no Supabase (confirmação de conta) e também na Vercel (convites).

## Volta atrás

- **Código:** a volta atrás da U1 (`docs/operacao/volta-atras.md`) vale sem mudança.
- **Migrações:** o código anterior funciona com o esquema novo, graças ao preenchimento e ao gatilho de nome, então voltar o código não exige voltar o esquema.
- **Desfazer o esquema:** se for preciso, uma migração nova remove a tabela `invitation`, as funções e as restrições novas de `membership`. As colunas `display_name` e `ended_at` ficam, sem efeito no código anterior. Uma participação já encerrada, sem pessoa, fica como está, porque os lançamentos apontam para ela.
- **Dados:** a tabela de convites só tem convites pendentes, então desfazê-la não perde participações.

## Mapa de etapas e portões

| Portão | O que bloqueia |
|---|---|
| `ci` (pull request) | Testes de segurança da U3 (NFR3.12–NFR3.16) e o piso de 80% |
| `entrega-homologacao` | Migração com falha impede a publicação, como na U1; a conferência de SMTP com falha impede a promoção para `main` |
