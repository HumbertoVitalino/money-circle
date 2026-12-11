# Resumo do Código — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- O plano aprovado, `code-generation-plan.md`: 14 passos, todos marcados.
- As instruções de teste, `unit-test-instructions.md`.
- O desenho da U3: `functional-design/`, `nfr-requirements/`, `nfr-design/` e `infrastructure-design/`.

**O que a unidade entrega:**
- Criar e trocar de organizador compartilhado, pelo seletor no topo.
- Convidar por email (enviar, reenviar, cancelar), com a faixa "Rafa convidou você para Casa" na entrada e o aceite só pelo email convidado.
- A aba Membros, com sair, remover e apagar o organizador.
- O autor e "ex-membro" nos lançamentos dos compartilhados.
- A reação à exclusão da conta, que fica pronta para a U7.

## Resultado da verificação

`npm run verify` terminou com as 7 etapas OK:

| Etapa | Resultado |
|---|---|
| Tipos, lint e formatação | OK |
| Unidade e componentes | 393 testes, 49 arquivos |
| Integração (Supabase local) | 221 testes, 17 arquivos (99 da U3, em 8 arquivos) |
| Ponta a ponta (Playwright) | 23 testes (9 da U3) |
| Cobertura (suíte completa) | 614 testes, **88,03% de linhas** |

O resto da cobertura:
- instruções 86,47%;
- ramos 80,46%;
- funções 87,7%.

O piso de 80% não foi alterado.

**Tempos medidos:**
- Troca de organizador: abaixo de 1 s, com 4G simulado.
- Seletor com 20 organizadores: até 300 ms.
- Apagar um organizador com 5.000 lançamentos e 10 membros: até 5 s.

## Testes escritos e não executados

- A conferência de SMTP da etapa 7 do `deliver.yml` só roda depois que as variáveis SMTP e o `HEALTH_CHECK_TOKEN` existirem na Vercel e no GitHub.
- Os fluxos `ci.yml` e `deliver.yml` não rodaram no GitHub, porque nada foi enviado. As etapas do `ci.yml` são as do `npm run verify`, que rodou localmente.

## Arquivos

O `source-manifest.json` lista os caminhos. Em grupos:

| Grupo | Arquivos |
|---|---|
| Banco | `supabase/migrations/20261129205737_u3_organizers.sql` (gerada, com `meta/`) e `20261129205800_u3_organizers_security.sql` (nomes, gatilho, restrições, dona única, Row Level Security de convites, 8 funções `app.*`, contadores e prévia) |
| Organizers | `src/organizers/` (domínio, casos de uso, repositórios, adaptador SMTP, reação a `AccountDeleted`) |
| Ledger | `countOrganizerTransactions` na porta e no repositório |
| Plataforma | lista de `withServerCall` com 7 funções, ação `invite_open` no limitador, rotas novas no registrador, assinante "Organizers (U3)" e o catálogo de eventos |
| Telas | seletor, aba Membros, ConfirmDialog, faixa de convite, `/convite`, `/convite/[codigo]`, `/auth/confirmar/convite/[codigo]`, `/api/saude/email` |
| Configuração | `nodemailer` 10.6.1, `supabase/config.jsonc` (porta SMTP local e endereço de volta), template de confirmação, `scripts/local-env.mjs`, `.env.example`, `ci.yml`, `deliver.yml` |
| Documentação | `docs/operacao/segredos.md`, `ambientes.md` e `observabilidade.md` |
| Testes | `tests/integration/u3/`, `e2e/u3/` e testes de unidade ao lado do código |

## Decisões de implementação

- **Ordem do convite:**
  1. uma transação confere a pessoa e o organizador;
  2. os contadores de envio são tomados pelo caminho do servidor;
  3. uma segunda transação grava o convite;
  4. o email sai só depois do commit.

  O pool tem uma conexão por execução, então os contadores não rodam dentro da transação da pessoa.
- **Chave do limite por convite:** um HMAC do organizador com o email, para o limite valer antes de gravar e também depois de cancelar e convidar de novo. O limite por pessoa usa o identificador da pessoa.
- **Mensagem do limite:** com convite pendente, "Espere alguns minutos para reenviar."; sem convite pendente, "Você enviou muitos convites hoje."
- **Convite sem coluna de estado:** só existem convites pendentes.
- **Cadastro com convite:** o email de confirmação volta para `/auth/confirmar/convite/<código>`, por `{{ .RedirectTo }}` no template.
- **Aceite:** é uma ação do servidor disparada pela tela `/convite`, nunca o carregamento da página. O cookie do código é apagado depois do aceite.
- **Contratos:** só acréscimos, sem mudar a versão: `countOrganizerTransactions` em `LedgerPortV1`, `href` opcional nas abas e a aba "Membros".
- **Reação a `AccountDeleted`:** só age quando o evento é da própria pessoa da transação.

## Desvios do plano

1. **Testes da U1 e da U2 ajustados** às regras novas:
   - `u1/constraints.test.ts` e `u2/cleanup.test.ts`: uma participação encerrada não tem pessoa;
   - `u1/rls.test.ts`: conta a tabela de convites;
   - `server-call.test.ts`: são 7 funções.
2. **Arquivos da U1 alterados** para o convite acompanhar a pessoa até ela entrar: template de confirmação, `auth-handlers.ts`, `(auth)/actions.ts`, `/auth/confirmar` (lógica em `respond.ts`) e `proxy.ts`.
3. **Testes ajustados fora do plano:**
   - `ci.yml` e `e2e/u1/privacy.spec.ts` procuram as variáveis SMTP e o `HEALTH_CHECK_TOKEN` no pacote do navegador;
   - `e2e/global-setup.ts` limpa os contadores de convite;
   - os testes de `e2e/u3` limpam as tentativas antes de cada teste, porque todos os pedidos locais saem do mesmo endereço.
4. **Rede cortada ao convidar ou criar (NFR9.15):** coberta por testes de componente, sem teste ponta a ponta.
5. **Comandos das telas** em `unit-test-instructions.md`: valem os caminhos previstos (`src/app/(app)/membros`, `src/app/convite`, `src/ui-kit/OrganizerSwitcher`, `src/ui-kit/ConfirmDialog`).

## Rastreabilidade

`traceability.json` cobre 72 identificadores:
- 69 OK, cada um com o arquivo que o implementa ou testa;
- 3 N/A: AC4.4.1 vai para a `u5-monthly-overview`, AC6.2.1 para a `u7-account`, e NFR12.1 já é atendido pela U1.

## Para as próximas unidades

- **U4:** a limpeza dos lançamentos ao apagar o organizador. Até lá, apagar um organizador com lançamentos falha inteiro.
- **U7:** publicar `AccountDeleted` na transação da própria pessoa. A reação da U3 já apaga o Pessoal, transfere a posse, encerra as participações e apaga os convites para o email dela. Quando o nome do perfil puder mudar, atualizar a cópia nas participações ativas.

## Em aberto, para você decidir (B1)

- Cadastrar `SMTP_*`, `INVITE_FROM` e `HEALTH_CHECK_TOKEN` na Vercel, e o `HEALTH_CHECK_TOKEN` nos ambientes do GitHub.
- Atualizar no painel do Supabase o template de confirmação e as Redirect URLs (`/auth/confirmar/convite/*`).
- Conferir se a Vercel deixa abrir a porta SMTP do provedor.
- **Risco aceito:** o código do convite vai no endereço de volta do email de confirmação e pode aparecer nos registros do Supabase Auth ou da Vercel.
