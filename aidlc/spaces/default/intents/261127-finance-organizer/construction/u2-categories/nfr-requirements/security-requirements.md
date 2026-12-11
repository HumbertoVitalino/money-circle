# Requisitos de Segurança — U2 Categorias (`u2-categories`)

**Entradas:**
- Desenho funcional da U2: `functional-spec.md` (F1–F7) e `rules.md` (BR6.x, BR7.x, BR8.x).
- NFR3, NFR4, NFR6, NFR7, NFR13 e NFR14 de `requirements`.
- A porta de Categories, o evento `OrganizerDeleted` e o `Result` em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.
- As regras do projeto: dados no Brasil, Row Level Security em toda tabela e nenhum segredo no repositório.

Os requisitos de segurança da U1 continuam valendo. A U2 não cria tabela, credencial nem dado pessoal novo; ela abre escritas novas numa tabela que já existe.

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito que a trata |
|---|---|---|
| Quem não é membro lê ou altera categorias de outro organizador | Casos de uso e banco | NFR3.8, NFR3.11 |
| Um membro muda o que não pode (organizador, tipo, marca de padrão, ordem) ou apaga uma categoria | Banco | NFR3.9 |
| A categoria fixa "Outras" é renomeada ou arquivada por fora da aplicação | Banco | NFR3.10 |
| Nome de categoria, que pode ser pessoal, em log ou URL | Servidor e navegador | NFR7.6 |
| Pedido forjado por outro site | Ações novas que alteram categorias | NFR14.3 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.8 | Listar, criar, renomear, arquivar, restaurar e ordenar começam conferindo a participação ativa. Quem não é membro recebe `NOT_FOUND`, sem dado nenhum. | Teste de unidade de cada caso de uso com um não membro. | FR6.8, BR8.1 |
| NFR3.9 | No banco, um usuário autenticado só altera o nome e o arquivamento de uma categoria. Não altera organizador, tipo, marca de padrão nem ordem, e não apaga categoria diretamente. A limpeza de `OrganizerDeleted` é o único caminho que apaga. | Teste de integração tenta cada coluna proibida e um apagamento direto, como membro ativo, e todos falham; a reação apaga com sucesso. | NFR3, BR8.2, BR8.3 |
| NFR3.10 | O banco também recusa renomear ou arquivar a categoria padrão "Outras" de cada tipo. | Teste de integração tenta as duas mudanças direto no banco, como membro ativo, e as duas falham. | BR6.8 |
| NFR3.11 | Como não membro, inserir, alterar e apagar categorias falham no banco. | Testes de integração com duas pessoas, no `npm run verify`; uma tentativa que passa faz o comando falhar. | NFR3, AC4.8.2 |
| NFR7.6 | Nomes de categoria nunca vão para logs, métricas ou URLs. As URLs usam identificadores opacos. | Teste de unidade do registrador e teste ponta a ponta que confere as URLs da tela de categorias. | NFR7, BR5.2 |
| NFR14.3 | As ações que alteram categorias recusam pedidos de outra origem, como em NFR14.2. | Teste de integração com origem diferente recebe a recusa, sem efeito no banco. | NFR14 |

## Requisitos de origem sem requisito novo

- **NFR4 (segredos):** a U2 não usa segredo novo; valem NFR4.1–NFR4.5.
- **NFR6 (residência):** os dados continuam no mesmo banco; valem NFR6.1 e NFR6.2.
