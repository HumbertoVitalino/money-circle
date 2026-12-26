# Resumo do Código — U2 Categorias (`u2-categories`)

**Entradas:**
- O plano aprovado, `code-generation-plan.md`: 14 passos, todos marcados.
- As instruções de teste, `unit-test-instructions.md`.
- O desenho da U2: `functional-design/`, `nfr-requirements/` e `nfr-design/`. A infraestrutura não muda.

**O que a unidade entrega:**
- Criar, renomear, arquivar e restaurar categorias do organizador, na nova tela "Categorias" do Perfil.
- As 5 categorias mais usadas pela pessoa primeiro no registro rápido.
- A limpeza das categorias quando um organizador é apagado.

## Resultado da verificação

`npm run verify` terminou com as 7 etapas OK, com o build de produção:

| Etapa | Resultado |
|---|---|
| Tipos, lint e formatação | OK |
| Unidade e componentes | 305/305 (eram 242) |
| Integração (Supabase local) | 129/129 (36 da U2) |
| Ponta a ponta (Playwright) | 14/14 (5 da U2) |
| Cobertura (suíte completa) | 434/434, **87,74% de linhas** |

O resto da cobertura:
- instruções 86,46%;
- ramos 81,13%;
- funções 86,45%.

O piso de 80% não foi alterado. O teste da NFR1.5 (contar e ordenar em até 300 ms com 10.000 lançamentos, usando o índice) passou.

Para a verificação rodar, o servidor `npm run start` que ocupava a porta 3000 foi encerrado, com a sua autorização. Ele servia uma versão anterior à U2.

## Testes escritos e não executados

Nenhum. Os fluxos de CI e a conferência de homologação continuam como na U1: só rodam depois do primeiro envio ao GitHub.

## Arquivos

O `source-manifest.json` lista os caminhos. Em grupos:

| Grupo | Arquivos |
|---|---|
| Banco | `supabase/migrations/20261129023109_u2_category_usage_index.sql` (gerada, com `meta/`) e `20261129023200_u2_categories_security.sql` (grant por coluna, política `category_update`, `app.delete_organizer_categories`, chave estrangeira adiável) |
| Categories | `domain/` (`category-name`, `quick-record-order`, `category-rules`), `application/` (`manage-categories`, `on-organizer-deleted`, `categories-port`) e o repositório |
| Ledger | `getCategoryUsage` na porta e no repositório |
| Plataforma | índice em `schema.ts`, assinante "Categories (U2)" em `registry.ts`, rotas `category.*` no `logger.ts` |
| Telas | `src/app/(app)/perfil/categorias/` (tela, diálogo, ações), o item "Categorias" do Perfil (`ui-kit/registrations/u2.ts`), a ordem nova no início e no `QuickAdd` |
| Testes | `tests/integration/u2/`, `e2e/u2/`, testes de unidade ao lado do código, repositórios falsos em `src/testing/in-memory.ts` |

## Decisões de implementação

- **Ordem no registro:** a página lê as categorias ativas e, depois, a contagem de uso numa transação própria, com limite de 1 s no banco e no tempo total. Se falhar, vale a ordem padrão e um aviso `category.usage_unavailable` é registrado.
- **Depois de registrar:** o início pede a ordem de novo. O `QuickAdd` congela a ordem enquanto está aberto (F6).
- **Nomes:** normalização NFC, sem caracteres de controle. Um nome só com caracteres invisíveis é recusado. A comparação de repetidos usa a mesma expressão do índice único do banco.
- **Arquivar ou restaurar duas vezes:** responde com sucesso, sem gravar.
- **"Outras":** fica fixa também no banco, pela política de alteração.

## Desvios do plano

1. **Dois testes da U1 ajustados:**
   - `tests/integration/u1/rls.test.ts`: a categoria agora aceita alteração de nome e arquivamento por membro, e o teste passou a conferir que outra pessoa não altera nada.
   - `States.test.tsx`: o Perfil agora lista "Categorias".
2. **`logger.ts`:** aceita as rotas `category.*`.
3. **Arquivos não citados no plano:** `CategoryDialog.tsx`, textos em `(app)/messages.ts`, `guarded` exportado em `app-handlers.ts`, `data-testid` no Perfil, o identificador de correlação no início e os repositórios falsos de teste.
4. **`QuickAdd.tsx`:** mudou para congelar a ordem enquanto está aberto.
5. **"Voltar" da tela de categorias:** mostra o nome do organizador e leva ao início, como no desenho T10 ("< Casa"), em vez de voltar ao Perfil.
6. **Testes a mais:** o volume passou dos cerca de 55 previstos, incluindo `tests/integration/u2/server.test.ts`.

## Rastreabilidade

`traceability.json` cobre 55 identificadores:
- 48 OK, cada um com o arquivo que o implementa ou testa;
- 7 N/A: AC4.7.1 e AC6.2.2 vão para a `u3-organizers` e AC6.2.1 para a `u7-account`; NFR4.1, NFR6.1, NFR6.2 e NFR12.1 já são atendidos pela U1.

## Para as próximas unidades

- **U3 e U7:** publicar `OrganizerDeleted` enquanto quem pede ainda é dono ativo, e antes de apagar participações e o organizador. Sem isso, a limpeza das categorias recusa. O contrato compartilhado ainda descreve a ordem inversa e precisa ser ajustado quando a U3 for desenhada.
- **U4:** o papel `authenticated` não pode apagar lançamentos, então a limpeza do Ledger vai precisar de um caminho próprio, como a função das categorias. A chave de lançamento para categoria já é conferida só no fim da transação durante a limpeza.

## Em aberto, para você decidir

- **Servidor local:** o `npm run start` da porta 3000 foi encerrado. Suba de novo quando quiser; ele já vai servir a versão com categorias, porque a verificação fez um novo build.
- **Limite conhecido:** um membro falando direto com o banco poderia criar uma categoria marcada como padrão. O navegador não fala com o banco, então o risco foi aceito no desenho.
- **Projeto Supabase novo:** continua pendente, aguardando as ferramentas do Supabase nesta sessão.
