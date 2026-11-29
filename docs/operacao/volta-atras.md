# Volta atrás

Cada publicação passa por migrar, publicar e conferir (`deliver.yml`). Toda migração precisa funcionar também com o código da publicação anterior, então voltar o código é sempre possível.

| Problema                                  | Como voltar                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Publicação com defeito no código          | Volta instantânea da Vercel para a publicação anterior; depois, um pull request de correção pelo fluxo normal                        |
| Migração com defeito                      | Migrações não são desfeitas: uma migração nova corrige o problema pelo fluxo normal. A volta instantânea da Vercel continua possível |
| Dados perdidos ou corrompidos em produção | Restauração do backup mais recente (`backup.md`)                                                                                     |

## Voltar o código (Vercel)

1. No painel da Vercel, abra o projeto → **Deployments**.
2. Encontre a última publicação boa do ambiente (produção ou prévia de homologação).
3. Menu **⋯** → **Instant Rollback** (produção) ou **Promote** da publicação anterior.
4. Confira `<APP_ORIGIN>/api/saude` (deve responder `{"status":"ok"}`) e entre com a sua conta.
5. Abra um pull request de correção para `develop`. Até ele chegar a `main`, não faça novos merges em `main`.

## Corrigir uma migração

1. Não edite nem apague a migração já aplicada.
2. Escreva uma migração nova em `supabase/migrations/` que corrija o problema e que funcione com o código atual e com o anterior.
3. Siga o fluxo normal: pull request para `develop`, homologação e depois `main` (com o backup do dia, caixa do modelo de pull request).

## Quando a conferência falha

- O `deliver.yml` marca a verificação `entrega-homologacao` ou `entrega-producao` como falha e o GitHub envia o email.
- Decida entre corrigir para a frente (pull request) ou voltar o código (acima).
- Se a falha for "Projeto pausado: reative no painel e rode o fluxo de novo", reative o projeto no painel do Supabase e rode o fluxo de novo (Actions → deliver → Re-run).
