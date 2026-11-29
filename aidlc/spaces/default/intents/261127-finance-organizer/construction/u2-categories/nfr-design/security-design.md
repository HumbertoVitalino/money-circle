# Desenho de Segurança — U2 Categorias (`u2-categories`)

**Entradas:**
- `security-requirements.md`, `reliability-requirements.md`, `performance-requirements.md`, `scalability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` em `construction/u2-categories/nfr-requirements/`.
- `functional-spec.md` da U2 (F1–F7 e os "Pontos para o NFR Design").
- O `Result`, a porta de Categories e o evento `OrganizerDeleted` em `inception/contract-design/contract-summary.md` (`contract-summary`).
- A migração de segurança da U1, `supabase/migrations/20261128211700_u1_security.sql`.

O caminho ao banco é o da U1: `withPersonTransaction`, com o papel `authenticated` e a identidade da pessoa. Nada novo em autenticação, sessão ou segredos (NFR4.1, NFR4.5, NFR6.1, NFR6.2).

## Autorização na aplicação (NFR3.8)

Todo caso de uso de categorias começa por `requireActiveMembership(organizerId)`. Quem não é membro recebe `NOT_FOUND`. Dono e membro têm os mesmos direitos sobre categorias. Identificadores que não são UUID são recusados antes de chegar ao banco.

## Regras de acesso no banco

Uma migração escrita à mão (`u2_categories_security`) faz o seguinte.

| O que | Como | Requisito |
|---|---|---|
| Só nome e arquivamento mudam | `grant update (name, archived_at) on app.category to authenticated`, sem `UPDATE` na tabela inteira | NFR3.9 |
| Só membro ativo altera, e "Outras" padrão não muda | Política de alteração `category_update`: `using (app.is_active_member(organizer_id) and not (is_default and name = 'Outras'))`, `with check (app.is_active_member(organizer_id))` | NFR3.9, NFR3.10, NFR3.11 |
| Ninguém apaga direto | Continua sem privilégio de `DELETE` e sem política de apagar para `authenticated` | NFR3.9, NFR3.11 |
| Inserção de não membro falha | Política `category_insert` da U1, sem mudança | NFR3.11 |

Uma mudança barrada pela política não altera linha nenhuma. O repositório trata "zero linhas" como recusa, e os testes conferem que o valor ficou igual.

**Limite conhecido:** a política de inserção não impede que um membro grave `isDefault` verdadeiro falando direto com o banco. O navegador não fala com o banco, e a aplicação grava falso em toda categoria criada pela pessoa.

## Limpeza de `OrganizerDeleted` (BR8.3)

Como a limpeza e um apagamento direto usam a mesma identidade, uma política não os separa. A limpeza passa por uma função própria:

```text
app.delete_organizer_categories(organizer_id)   -- SECURITY DEFINER, search_path vazio
  recusa SE quem chama não for dono ativo do organizador
  adia a conferência de transaction_category_same_organizer_fk até o fim da transação
  apaga as categorias do organizador
```

- `execute` só para `authenticated`; o esquema `app` não é exposto pela API de dados, então só o servidor a chama.
- Na aplicação, só o assinante de `OrganizerDeleted` de Categories a usa.
- A função não é chave de serviço nem credencial privilegiada (NFR4.2): ela confere por conta própria quem chama, como `app.is_active_member` já faz.
- **Risco aceito:** o dono, pelo servidor, é a única pessoa para quem a função funciona, e é quem pode apagar o organizador inteiro.

**Ordem que a U3 precisa seguir:** publicar `OrganizerDeleted` enquanto quem pede ainda é dono ativo e antes de apagar participações e o organizador. Vale também para a exclusão de conta (U7).

**Ligação com os lançamentos:** a chave estrangeira de lançamento para categoria passa a `deferrable initially immediate`. Nas gravações normais nada muda. Só a limpeza adia a conferência para o fim da transação, e o assinante do Ledger (U4) apaga os lançamentos antes disso. Assim a ordem dos assinantes do contrato continua a mesma. Se sobrar lançamento apontando para categoria apagada, a transação inteira falha.

Alternativas descartadas:
- **Inverter a ordem no contrato:** obrigaria a mudar o contrato compartilhado e a confiar na ordem de registro.
- **Apagar em cascata:** apagaria lançamentos sem o Ledger saber, contra a posse dos dados de `components.md`.

## Entrada, origem e dados em log

- **Nome (BR6.1):** normalizado em Unicode NFC, aparado, com espaços internos reduzidos, de 1 a 40 caracteres visíveis, conferido no servidor. A tela repete a conferência só para ajudar.
- **Origem (NFR14.3, NFR14.2):** as ações novas são Server Actions. O `proxy` da U1 já recusa com 403 todo pedido de alteração de outra origem.
- **Saída:** o nome é mostrado pelo React, que escapa o texto.
- **Logs e URLs (NFR7.6):** a tela fica em `/perfil/categorias`, sem identificador no endereço; os identificadores vão no corpo das ações. Os registros levam só código de ação, resultado e identificador de correlação, nunca o nome.

## Testes de segurança

1. Duas pessoas: a segunda tenta inserir, alterar e apagar categorias da primeira, e chamar a função de limpeza; tudo falha (NFR3.11).
2. Membro ativo tenta mudar organizador, tipo, marca de padrão e ordem, apagar direto e mudar "Outras"; tudo falha (NFR3.9, NFR3.10).
3. A reação apaga as categorias de um organizador de que quem chama é dono (BR8.3).
