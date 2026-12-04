# Especificação Funcional — U2 Categorias (`u2-categories`)

**Entradas:** `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements`, `components`, `contract-summary`, a tela T10 e o registro rápido T4 de `inception/refined-mockups/mockups.md`, `entities.md`, `rules.md` e as respostas Q1–Q3.

**Histórias desta unidade:** US2.7 (categorias prontas, com as mais usadas primeiro) e US2.8 (criar e arquivar categorias). A U2 também entrega a sua parte de limpeza de US4.7 (apagar organizador) e US6.2 (excluir conta).

## Fluxos

### F1. Abrir as categorias do organizador (T10)

1. No Perfil, a pessoa toca em "Categorias".
2. O sistema confere a participação ativa no organizador atual (BR8.1).
3. A tela mostra as seções "Despesas" e "Receitas", com as ativas na ordem padrão.
4. Cada seção com arquivadas tem "Arquivadas (n)", recolhida.
5. Cada categoria tem o menu `[...]` com "Renomear" e "Arquivar"; "Outras" não tem menu (BR6.8).

Carregando, a tela mostra blocos de espera. Se a leitura falhar, mostra o erro com "Tentar de novo". Não há vazio possível, porque "Outras" sempre está ativa.

### F2. Criar uma categoria

1. A pessoa toca em "+ Nova categoria".
2. Informa o nome e o tipo (Despesa ou Receita).
3. O sistema apara o nome e valida o tamanho (BR6.1).
4. O sistema confere a participação (BR8.1) e o nome repetido (BR6.2).
5. Grava a categoria no fim da ordem do tipo (BR6.4) e a mostra na lista.

Desvios:
- **Nome repetido:** "Essa categoria já existe"; se a repetida está arquivada, a mensagem avisa (BR6.3). O que foi digitado continua no campo.
- **Envio duplo:** o botão fica desabilitado durante o envio; um segundo pedido com o mesmo nome cai em BR6.2.
- **Falha ao gravar:** o erro aparece, o nome continua no campo e nada é gravado pela metade.

### F3. Renomear

1. No menu, "Renomear" abre o campo com o nome atual.
2. O sistema valida (BR6.1), confere a participação e o nome repetido, sem contar a própria categoria (BR6.2), e recusa "Outras" (BR6.8).
3. Grava só o nome (BR6.5). Lançamentos e resumos antigos passam a mostrar o nome novo.

Se duas pessoas renomeiam a mesma categoria ao mesmo tempo, vale a última gravação. Não há dado perdido além do nome substituído.

### F4. Arquivar

1. No menu, "Arquivar".
2. O sistema confere a participação e recusa "Outras" (BR6.8).
3. Preenche o arquivamento (BR6.6). A categoria vai para "Arquivadas" e o aviso diz "Categoria arquivada."

Não há confirmação, porque arquivar é reversível pela seção "Arquivadas".

### F5. Restaurar

1. Em "Arquivadas", a pessoa toca em "Restaurar".
2. O sistema confere a participação e limpa o arquivamento (BR6.7).
3. A categoria volta à seção ativa, na posição de antes.

### F6. Ordem das categorias no registro rápido (T4)

1. A área de registro pede ao Ledger a contagem de uso de quem chama, no organizador e tipo (`getCategoryUsage`, BR7.2).
2. Entrega a contagem à regra de ordem de Categories (`orderForQuickRecord`), que devolve as ativas já ordenadas (BR7.1, BR7.3).
3. O registro mostra as 5 primeiras como chips e "Mais" com as outras (BR7.5).
4. Se a contagem falhar, vale a ordem padrão (BR7.4).

Categories não chama o Ledger: a contagem chega como argumento (ADR-007).

A ordem é calculada ao abrir o registro e não muda enquanto ele está aberto. Uma categoria arquivada por outra pessoa nesse intervalo é recusada no envio, com "Escolha uma categoria" (BR3.2 da U1).

### F7. Reação a `OrganizerDeleted`

1. Organizers (U3) publica o evento ao apagar um organizador, inclusive durante a exclusão de uma conta (U7).
2. Categories apaga as categorias daquele organizador (BR8.3), na mesma transação.

A U2 testa a reação publicando o evento pelo mecanismo que a U1 criou, sem depender da U3.

## Estados de uma categoria

```mermaid
stateDiagram-v2
    [*] --> Ativa: criar ou lista padrão
    Ativa --> Arquivada: arquivar (exceto Outras)
    Arquivada --> Ativa: restaurar
    Ativa --> [*]: organizador apagado
    Arquivada --> [*]: organizador apagado
```

Em texto: uma categoria nasce ativa; pode ser arquivada e restaurada; só deixa de existir quando o organizador é apagado.

## Relações entre entidades (derivado de `entities.md`)

```mermaid
erDiagram
    Organizer ||--|{ Category : "tem"
    Category ||--o{ Transaction : "classifica"
    Category ||--o| CategoryUsage : "contada em"
```

Em texto: cada organizador tem uma ou mais categorias; cada categoria classifica zero ou mais lançamentos; a contagem de uso é derivada dos lançamentos.

## Resumo das regras (derivado de `rules.md`)

- **Nomes:** BR6.1–BR6.3.
- **Ciclo de vida:** BR6.4–BR6.8.
- **Ordem no registro:** BR7.1–BR7.5.
- **Isolamento e limpeza:** BR8.1–BR8.3.

## O que muda no que a U1 entregou

- A lista do registro rápido (`listForQuickRecord`, ordem padrão) dá lugar a `orderForQuickRecord`; a regra BR4.7 da U1 passa a valer pela ordem de BR7.1.
- O Ledger ganha a leitura `getCategoryUsage`.
- O Perfil ganha o item "Categorias".
- As categorias passam a aceitar alteração de nome e arquivamento, com as regras de acesso de BR8.2.

## Pontos para o NFR Design

1. **Ordem das limpezas:** o contrato põe Categories antes do Ledger nas reações a `OrganizerDeleted`, mas cada lançamento aponta para uma categoria. A conferência dessa ligação precisa acontecer só no fim da transação, depois que o Ledger (U4) apagar os lançamentos; a alternativa é inverter a ordem no contrato.
2. **Permissão para apagar na limpeza:** a limpeza precisa rodar enquanto quem pediu ainda é membro ativo, ou por um caminho restrito do servidor. Isso vale também para a ordem que a U3 usar ao apagar participações e o organizador.
3. **Nome normalizado:** a comparação sem maiúsculas e acentos já existe no banco desde a U1; a aplicação precisa usar a mesma normalização para escolher a mensagem de BR6.3.
4. **Desempenho da contagem:** `getCategoryUsage` lê todo o histórico (BR7.2) e entra no tempo de abertura do registro (NFR1).

## Fora desta unidade

- Apagar categoria pela tela, reordenar à mão, ícone ou cor por categoria.
- Categorias de entrada no registro rápido: a regra de ordem já as atende, e a tela chega com a U4.
- A confirmação de apagar organizador (AC4.7.1, U3) e a exclusão da conta (US6.2, U7 e U3).
- A sobra do resumo em "Outras" (FR7.2), que é da U5.

## Suposições

- Não há limite de quantidade de categorias por organizador.
- Dono e membro podem fazer as mesmas alterações em categorias, como diz FR3.2.
