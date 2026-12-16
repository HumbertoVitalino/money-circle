# Resumo do Código — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- O plano aprovado: `code-generation-plan.md`, com os 16 passos e as 68 tarefas, todas marcadas.
- As instruções de teste: `unit-test-instructions.md`.
- O desenho da U1: `functional-design/`, `nfr-requirements/`, `nfr-design/` e `infrastructure-design/`.

A fatia faz o caminho inteiro de ponta a ponta:
1. criar a conta com email, confirmar pelo link e entrar;
2. a ativação cria o organizador "Pessoal" com as categorias padrão;
3. registrar um gasto pelo registro rápido;
4. vê-lo no topo da lista do mês.

O isolamento por Row Level Security, o limitador de tentativas, os registros estruturados, as métricas e a esteira de CI e de entrega também estão prontos.

## Resultado da verificação

`npm run verify` terminou com as 7 etapas OK:

| Etapa | Resultado |
|---|---|
| Tipos, lint e formatação | OK |
| Testes de unidade e de componente | 242/242 |
| Testes de integração (Supabase local) | 93/93 |
| Testes de ponta a ponta (Playwright) | 9/9 |
| Cobertura (suíte completa) | 335/335 testes, **86,73% de linhas** (870/1003) |

O resto da cobertura:
- instruções 85,34%;
- ramos 80,42%;
- funções 84,85%.

O piso de 80% de linhas em `vitest.config.ts` não foi alterado.

## Testes escritos e não executados nesta etapa

| Teste | Por que não rodou |
|---|---|
| `e2e/homologacao/entrega.spec.ts` (com `playwright.homologacao.config.ts`) | Precisa da homologação publicada e da conta de teste fixa (`E2E_TEST_PASSWORD`). Roda só na etapa 7 do `deliver.yml`, depois do primeiro merge em `develop`. |
| Lighthouse na etapa 7 do `deliver.yml` (NFR1.1) | Mede a homologação publicada, que ainda não existe. |
| Fluxos `ci.yml` e `deliver.yml` | Não rodaram no GitHub. Nada foi enviado nem commitado. As etapas do `ci.yml` são as mesmas do `npm run verify`, que rodou localmente. |
| `scripts/backup.sh` contra a homologação (NFR12.1) | Precisa do projeto Supabase de homologação, que ainda não foi criado. |

## Arquivos

O `source-manifest.json` lista os 181 caminhos de código da aplicação. Em grupos:

| Grupo | Arquivos |
|---|---|
| Configuração na raiz | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `postcss.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `playwright.homologacao.config.ts`, `drizzle.config.ts`, `components.json`, `vercel.json`, `.env.example`, `next-env.d.ts` |
| Banco | `supabase/config.jsonc`, `supabase/.gitignore`, `supabase/migrations/20261128211632_u1_tables.sql` (gerada pelo Drizzle, com `meta/`), `supabase/migrations/20261128211700_u1_security.sql` (papéis, RLS, permissões e funções `private.*`), `supabase/templates/confirmation.html` |
| Esteira | `.github/workflows/ci.yml`, `.github/workflows/deliver.yml`, `.github/pull_request_template.md`, `scripts/verify.mjs`, `scripts/local-env.mjs`, `scripts/local-env.d.mts`, `scripts/backup.sh` |
| Operação | `docs/operacao/ambientes.md`, `segredos.md`, `volta-atras.md`, `backup.md`, `observabilidade.md` |
| Domínio | `src/shared-kernel/`, `src/account/`, `src/organizers/`, `src/categories/`, `src/ledger/`, cada um com `contracts/`, `domain/`, `application/` e `infrastructure/` |
| Plataforma | `src/platform/db/`, `events/`, `auth/`, `http/`, `log/`, `rate-limit/` |
| Telas | `src/proxy.ts`, `src/app/` (cadastro, entrada, confirmação, início, perfil, `/api/saude`), `src/ui-kit/` (tokens e componentes) |
| Testes | `src/**/*.test.ts(x)`, `src/testing/`, `tests/setup/`, `tests/support/`, `tests/integration/` (incluindo `u1/`), `e2e/` |

**Alterado, arquivo que já existia:** `.gitignore`, só com as 3 linhas do plano (`.next/`, `.env*.local`, `coverage/`).

## Decisões de implementação

- **Dois caminhos ao banco:**
  - `withPersonTransaction` é o único jeito de ler e gravar dados, com o papel `authenticated` e as claims da pessoa dentro da transação.
  - `withServerCall` só chama as 5 funções `private.*` permitidas.
  - Uma regra do `eslint.config.mjs` impede importar o cliente do banco fora de `src/platform/db/`.
- **Eventos na mesma transação:** `AccountActivated` e `OrganizerCreated` correm pelo barramento em memória dentro da transação da ativação.
  - O catálogo `src/platform/events/catalog.asyncapi.yaml` é a cópia do contrato.
  - O `catalog.test.ts` confere que o código e o contrato batem.
- **Dinheiro:** `Money` em centavos inteiros (`integer` no banco, com a faixa conferida por uma restrição), sem ponto flutuante em nenhum cálculo.
- **Sessão:** os cookies HttpOnly são lidos só no servidor; nenhuma chave do Supabase chega ao navegador.
- **Lista do mês:** usa a paginação por cursor, com o mesmo índice da ordenação (`desc nulls last`), confirmada por um teste com EXPLAIN.

## Desvios do plano e do desenho

**Defeito corrigido no desenho**
1. **Ativação concorrente.** `user_profile` usa `ON CONFLICT DO NOTHING` sem alvo, em vez de `ON CONFLICT (person_id)`.
   - **Problema:** na corrida de duas ativações, a inserção perdedora batia no índice único de `email` e abortava a transação, o que viola NFR3.6 e NFR9.3.
   - **Correção:** com a mudança, todas as chaves únicas contam. É um desvio de `security-design.md`, seção 3.
   - **Verificação:** depois da correção, 3 rodadas seguidas da integração e 3 da cobertura ficaram verdes.

**Versões das ferramentas**

2. **`src/proxy.ts` no lugar de `src/middleware.ts`.** O Next 16 renomeou `middleware` para `proxy`.
3. **`supabase/config.jsonc` no lugar de `config.toml`.** A CLI 3.4 do Supabase só gera esse formato.
4. **`"type": "module"` no `package.json`.** Tirou o aviso do Vite 8.

**Funções `private.*`**

5. **`withServerCall` aceita 5 funções.** São as 4 do desenho mais `private.is_blocked`, que o plano acrescenta.

**Senha do `app_server`**

6. **A migração cria o papel sem senha.**
   - **Localmente:** `scripts/local-env.mjs` gera o `.env.local` e aplica a senha. Esse arquivo não estava no plano.
   - **Na nuvem:** a senha entra por um `ALTER ROLE` descrito em `docs/operacao/ambientes.md`.

**Comportamento das respostas**

7. **Limite de tentativas sem HTTP 429.** Uma Server Action não define status HTTP.
   - A recusa volta no estado da ação com "Muitas tentativas…".
   - A métrica registra `RATE_LIMITED`.
8. **Recusa de origem com 403.** Fica no proxy, para todo pedido que não é GET, HEAD ou OPTIONS, e se repete nos handlers.
9. **Endereço de quem pede.** `x-forwarded-for` só é confiável com `VERCEL=1`. Localmente, todo pedido usa o endereço fixo `"local"`.
10. **Cadastro repetido.**
    - O cadastro com `over_email_send_rate_limit` responde "enviado", como um cadastro novo (BR1.4).
    - O reenvio responde "Muitas tentativas".

**Categorias**

11. **Lista do registro rápido fora da porta.** Vem de `listForQuickRecord`, fora de `CategoriesPortV1`, que tem só as operações do contrato.
12. **Nome normalizado sem acentos.** Usa `lower(translate(...))`, porque `unaccent` não pode ser usado num índice.

**Tela e navegador**

13. **CSP.** Usa `'unsafe-inline'` em scripts, por causa da hidratação do Next, sem domínios de terceiros. Uma CSP com nonce fica para depois.
14. **Tema escuro.** Só segue `prefers-color-scheme`.
15. **Teste de teclado.** Roda em "Desktop Chrome", porque a emulação Pixel 7 não leva o foco por Tab.
    - Por causa dele, o QuickAdd devolve o foco ao (+) ao fechar.

**Escopo dos testes**

16. **O que a cobertura não mede.** Ficam de fora os arquivos gerados pelo shadcn e os dublês de teste (`src/testing/**`, `src/platform/db/testing/**`).
17. **Itens de outras unidades.**
    - O e2e de homologação não grava descrição, que chega com a U4.
    - "Esqueci a senha" é da U7, e "Desfazer" no aviso é da U4.
18. **Arquivos de homologação fora do plano.** `e2e/homologacao/entrega.spec.ts` e `playwright.homologacao.config.ts` foram criados porque a etapa 7 do `deliver.yml` precisa deles.

## Rastreabilidade

`traceability.json` cobre os 83 identificadores da U1: 81 OK e 2 N/A.

| Identificador | Situação |
|---|---|
| AC2.1.4 | Pede um teste de uso com pessoas, fora do código. O caminho mínimo de toques é verificado por `e2e/u1/minimal-path.spec.ts`. |
| AC3.4.2 | As marcas da lista ficam com a `u4-ledger` (recorrente e n/N) e a `u6-income-split` (dividida). |

## Em aberto, para você decidir

- **Quebras de linha no Windows.** Esta máquina converte os arquivos para CRLF no checkout, e o Prettier exige LF. Um `.gitattributes` com `* text=auto eol=lf` evitaria que a etapa de formatação falhe depois de um checkout. Ele não está no plano.
- **Proteção das prévias da Vercel.** A publicação de homologação é uma prévia da Vercel, e a proteção de prévias precisa ser desligada para o `deliver.yml` conferir a homologação. O passo está em `docs/operacao/ambientes.md`.
- **Pilha experimental da CLI do Supabase.** A CLI oferece trocar para ela. A troca não foi feita.
- **`npm audit`.** Aponta 4 vulnerabilidades moderadas, todas em dependências de desenvolvimento.
- **Pendentes do B1, que dependem de você:**
  - o provedor de SMTP;
  - criar os projetos Supabase e Vercel;
  - os segredos do GitHub;
  - conferir a região `gru1` no plano gratuito da Vercel.
