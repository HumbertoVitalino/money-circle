# Desenho de Desempenho — U2 Categorias (`u2-categories`)

**Entradas:** `performance-requirements.md`, `reliability-requirements.md`, `scalability-requirements.md`, `security-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U2; `functional-spec.md` (F6); `getCategoryUsage` e `orderForQuickRecord` em `contract-summary`.

## Como o registro rápido recebe a ordem

1. A página carrega, na transação da pessoa, as categorias ativas do tipo.
2. A contagem de uso roda numa transação própria, com `statement_timeout` de 1 s, para que uma falha não derrube o resto da página (NFR9.8).
3. A regra de domínio ordena, e os chips chegam prontos com a página. Abrir a janela não faz pedido novo (NFR1.6, NFR1.2).

As duas leituras são disparadas em paralelo.

## Orçamento

| Trecho | Meta normal | Pior caso |
|---|---|---|
| Ler as categorias do tipo | até 50 ms | — |
| Contar o uso (uma consulta agrupada) | até 250 ms com 10.000 lançamentos | 1 s, quando o limite corta e vale a ordem padrão |
| Ordenar em memória | até 1 ms | — |
| **Total da ordem** (NFR1.5) | **até 300 ms** | **cerca de 1 s** |

- A meta de 300 ms do NFR1.5 é a do caso normal. No pior caso, a página demora no máximo cerca de 1 s a mais e continua dentro dos 3 s do início (NFR1.1).
- O registro do gasto não conta uso, então a meta de NFR1.3 não muda.
- A lista do mês continua como na U1 (NFR1.4).

## Consulta da contagem

Contar, por categoria, os lançamentos do organizador e do tipo cuja autora é a participação de quem chama (BR7.2). O índice novo `(organizer_id, author_membership_id, kind, category_id)` permite ler só o índice (NFR10.5).

## Troca de tipo e de organizador

Na U2 o registro tem só saída e um organizador. Quando a U4 trouxer "Entrada", a página carrega as duas ordens juntas, sem pedido novo na troca. A troca de organizador recarrega a página, com o mesmo orçamento.

## Ações sobre categorias (NFR1.7)

Criar, renomear, arquivar e restaurar fazem a conferência de participação e uma ou duas consultas numa transação. A meta de 700 ms em 95% das vezes é medida pela métrica de duração. A tela atualiza com a resposta da própria ação. Não há cache próprio.

## Caminho mínimo (NFR2.2)

Os 5 chips seguem no mesmo lugar da U1; muda só a ordem. O teste ponta a ponta do caminho mínimo continua com três ações.
