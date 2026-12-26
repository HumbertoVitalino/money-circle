# Componentes Lógicos — U2 Categorias (`u2-categories`)

**Entradas:** os requisitos não funcionais da U2 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Componente | O que a U2 acrescenta | Onde os requisitos se aplicam |
|---|---|---|
| Categories, domínio | Validação do nome, regra de "Outras" e ordem do registro rápido, em TypeScript puro | NFR9.9 |
| Categories, aplicação | Casos de uso listar (com arquivadas), criar, renomear, arquivar, restaurar, `orderForQuickRecord` e o assinante de `OrganizerDeleted` | NFR3.8, NFR9.10, NFR13.7 |
| Categories, infraestrutura | Repositório com as escritas novas e a chamada a `app.delete_organizer_categories` | NFR3.9 |
| Ledger | Leitura `getCategoryUsage` e o índice da contagem | NFR1.5, NFR10.5 |
| Composição do registro (RecordArea) | Junta contagem e ordem, com o limite de 1 s e a ordem padrão de reserva | NFR9.8 |
| Telas (OrganizeArea e Perfil) | Item "Categorias" no Perfil e a tela T10 com menu, seção recolhida e diálogo de nome | NFR8.2, NFR9.7 |
| Banco | Uma migração: privilégio por coluna, política de alteração, função de limpeza, chave estrangeira adiável e índice | NFR3.9–NFR3.11 |

**Falhas e alcance:** a contagem de uso é a única parte que pode falhar sem afetar o resto. Uma falha numa ação de categoria afeta só aquela ação. Uma falha na limpeza desfaz a exclusão do organizador inteira.

**Infraestrutura:** nada novo na Vercel nem no Supabase, e nenhuma variável de ambiente nova.

**Acessibilidade (NFR8.2):** o menu de cada categoria tem nome acessível "Ações de <nome>"; a seção de arquivadas anuncia aberta ou fechada; o erro fica ligado ao campo; o foco volta ao botão que abriu o diálogo.
