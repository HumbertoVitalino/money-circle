# Desenho de Confiabilidade — U2 Categorias (`u2-categories`)

**Entradas:** `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U2; `functional-spec.md` (F2–F7); os eventos na mesma transação em `contract-summary`.

O desenho da U1 continua (NFR9.1, NFR9.6, NFR12.1).

## Falhas nas ações (NFR9.7)

- A ação devolve um `Result`; erros inesperados viram mensagem genérica com identificador de correlação.
- O formulário guarda o nome no estado da tela até o sucesso. O botão fica desabilitado durante o envio.

## Contagem de uso (NFR9.8)

Transação própria com limite de 1 s. Qualquer erro, inclusive o limite, é capturado na composição do registro: a ordem é calculada com a contagem vazia e um aviso é registrado. Não há nova tentativa.

## Concorrência e dados repetidos (NFR9.9)

| Situação | Tratamento |
|---|---|
| Criar | `insert ... on conflict do nothing returning`. Sem linha de volta, é nome repetido: lê a existente para escolher a mensagem (BR6.3) |
| Renomear | Procura antes o nome normalizado em outra categoria. Se a gravação ainda violar a unicidade, por corrida com outra criação ou renomeação, a violação vira `CONFLICT` com "Essa categoria já existe" |
| Duas renomeações da mesma categoria | Vale a última gravação |
| Arquivar ou restaurar repetido | Não faz nada e responde com sucesso (BR6.6, BR6.7) |
| Mesma posição de ordem | Desempate por nome e depois por identificador |
| Contagem de categoria arquivada, de outro tipo ou de outro organizador | Ignorada pela regra de ordem, que parte da lista de ativas |

A comparação de nomes usa, na consulta, a mesma expressão do índice único da U1; a aplicação não tem uma segunda normalização para comparar.

A posição de uma categoria nova é calculada na própria inserção, como o maior valor do tipo mais 1.

## Limpeza (NFR9.10)

O assinante de `OrganizerDeleted` roda na transação de quem publica. Uma falha desfaz tudo. Repetir não encontra linhas e não dá erro. O teste publica o evento pelo mecanismo da U1, inclusive uma falha forçada depois da limpeza e um caso com lançamentos que são apagados na mesma transação, no lugar do assinante do Ledger.
