# Componentes Lógicos — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Os desenhos desta etapa: `security-design.md`, `performance-design.md`, `reliability-design.md`, `scalability-design.md` e `observability-design.md`.
- A stack: `construction/u1-walking-skeleton/nfr-requirements/tech-stack-decisions.md`.
- O desenho funcional: `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- Os componentes e os contratos: `inception/domain-design/components.md` e `inception/contract-design/contract-summary.md`.

| Componente lógico | O que faz | Onde roda | Domínio de falha | Raio de uma falha |
|---|---|---|---|---|
| Aplicação web (Next.js) | Telas, ações do servidor, intermediário de sessão e origem, casos de uso dos componentes de domínio | Funções da Vercel em `gru1`, mais a borda da Vercel para os arquivos estáticos | Uma execução por pedido | Um pedido; outras execuções continuam |
| Intermediário de pedidos | Renova a sessão, gera o identificador de correlação, confere a origem das ações | Dentro da aplicação | Junto com o pedido | Um pedido |
| Acesso a dados (`withPersonTransaction`) | Único caminho ao banco: abre a transação, assume `authenticated`, aplica a identidade | Dentro da aplicação | Junto com o pedido | Um pedido; a transação é desfeita |
| Barramento de eventos | Publica e entrega eventos aos assinantes dentro da mesma transação | Dentro da aplicação | Junto com a transação | A ação inteira é desfeita |
| Limitador de tentativas | Conta e recusa tentativas de entrada, cadastro e reenvio | Função no Postgres, chamada pela aplicação | Banco | Se o banco cair, cadastro e entrada falham com erro claro |
| Registrador e métricas | Escreve as linhas JSON com a lista fechada de campos e, depois da resposta, grava a métrica do pedido em `private.request_metric` | Dentro da aplicação e no Postgres | — | Nenhum: falhar ao registrar ou ao gravar a métrica nunca derruba o pedido |
| Postgres (Supabase, `sa-east-1`) | Tabelas do esquema `app` com Row Level Security, privilégios por coluna e chaves estrangeiras compostas; esquema `private` com as tentativas e as métricas; funções `is_active_member`, `check_attempt`, `record_failure`, `health` e `record_metric` | Supabase | Projeto por ambiente | Toda a aplicação daquele ambiente |
| Pooler do Supabase (modo de transação) | Multiplexa as conexões das funções | Supabase | Projeto por ambiente | Toda a aplicação daquele ambiente |
| Supabase Auth | Credenciais, envio do link pelo SMTP próprio, emissão e renovação de tokens | Supabase | Projeto por ambiente | Cadastro e entrada; quem já tem sessão válida continua até ela vencer |
| Provedor de envio de email | Entrega o email de confirmação | Terceiro escolhido no B1 | Externo | Cadastros novos ficam sem confirmação até ele voltar |
| Script de backup | Despejo criptografado dos esquemas `app` e `auth` da produção, com a credencial do dono do banco, que fica só com você | Sua máquina | Local | Nenhum na aplicação |

## Isolamento entre ambientes

| Ambiente | Aplicação | Banco e autenticação |
|---|---|---|
| Local | `next dev` na sua máquina | Supabase local no Docker, com o capturador de emails |
| Homologação | Vercel, a partir de `develop` | Projeto Supabase de homologação em `sa-east-1` |
| Produção | Vercel, a partir de `main` | Projeto Supabase de produção em `sa-east-1` |

**Credenciais por ambiente:** nenhum ambiente usa a credencial de outro. As variáveis de cada ambiente ficam separadas na Vercel.

## Recursos compartilhados

- **O mesmo banco para todos os componentes de domínio:** cada componente tem as suas tabelas no esquema `app`. A única leitura cruzada é a de `membership` dentro de `is_active_member`, usada pelas políticas (R-04 do Domain Design).
- **O mesmo pooler para todas as execuções:** o limite de conexões do plano é o primeiro recurso a acompanhar (`scalability-design.md`).

## O que a Infrastructure Design recebe daqui

- **Projetos e região:** os dois projetos Supabase em `sa-east-1` e o projeto Vercel com as funções em `gru1`.
- **Papel do banco:** o papel `app_server` e a configuração do pooler.
- **Variáveis de ambiente:** as variáveis de cada ambiente (`security-design.md`, seção 4).
- **Configuração versionada do Supabase Auth:** os limites, o modelo do email com a rota `/auth/confirmar` e o SMTP próprio.
- **Backup:** o script e o passo a passo.
