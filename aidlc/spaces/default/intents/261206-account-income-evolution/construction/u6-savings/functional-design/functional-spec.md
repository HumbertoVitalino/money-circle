# Especificação funcional — U6 (caixinhas)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U6, e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/user-stories/stories.md` (stories): US5.1, e a parte de U6 em US7.1 e US7.2;
- `inception/requirements-analysis/requirements.md` (requirements): FR2.2, FR7.1, FR7.4, FR7.5, FR8.8, FR14, FR17, NFR7 e NFR9;
- `inception/domain-design/components.md` (components): Savings e PersonalBalance;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 5, 8 e 10;
- `inception/refined-mockups/mockups.md`: R1 e R13;
- `entities.md` e `rules.md` desta pasta, que são a fonte da verdade do modelo e das regras.

Este arquivo é a fonte da verdade dos fluxos e dos estados. O modelo e as regras no fim são vistas derivadas.

## O que U6 entrega

U6 implementa US5.1 de `stories.md`, e a parte das caixinhas em US7.1 e US7.2.

- O componente **Savings** (`src/savings/`), com caixinha e movimento isolados por dono e a porta `SavingsPortV1`.
- A tela **R13 Investimentos**:
  - total nas caixinhas, saldo do mês e patrimônio total;
  - a lista de caixinhas, com Aplicar, Resgatar e Atualizar valor;
  - o histórico de cada caixinha;
  - a seção "Arquivadas".
- O bloco **Investimentos** no painel, e a linha "Patrimônio total (saldo + caixinhas)" no mês atual.
- As aplicações e os resgates entram no saldo do mês pelo PersonalBalance (`investedCents` e `redeemedCents`, hoje em zero).
- A reação a `AccountDeleted`, no lugar de Savings na ordem do ADR-018.

## Decisões deste desenho

Você deixou estas seis escolhas comigo na mensagem em que disse que ia dormir. Fiquei com a opção recomendada em todas. Confira quando voltar: mudar qualquer uma muda só este desenho, porque ainda não há código.

| Pergunta | Escolha | Consequência |
|---|---|---|
| Q1. Caixinha que já tem dinheiro | **A.** Na criação, a pessoa informa quanto a caixinha já tem; o valor entra sem mexer no saldo | O patrimônio do perfil passa a ser só o dinheiro fora das caixinhas, e as boas-vindas e o perfil dizem isso em uma frase (BR1.2, BR1.3) |
| Q2. Data das aplicações e dos resgates | **A.** Do início do saldo até hoje | Uma data passada recalcula aquele mês e os seguintes (BR1.9, BR2.2) |
| Q3. Corrigir um movimento errado | **A.** Histórico com apagar; para corrigir, apaga e lança de novo | Como os pagamentos e repasses da fatura (BR1.10) |
| Q4. Patrimônio total nos meses passados | **A.** Só no mês atual | Não guarda histórico das atualizações de valor (BR2.3) |
| Q5. Caixinha arquivada | **A.** Seção "Arquivadas", com restaurar | Como os cartões (BR1.8) |
| Q6. Nome da caixinha | **A.** De 1 a 40 caracteres, renomeável, sem repetir entre as não arquivadas | Como os cartões (BR1.1) |

## Fluxos

### F1. Abrir Investimentos (BR2.3, BR2.4, BR3.1)

1. A pessoa toca no bloco "Investimentos" do painel.
2. A tela lê as caixinhas da pessoa (`listMyBoxes`), o saldo do mês atual e o patrimônio total (`getTotalWealth` do mês atual).
3. Mostra no topo o total nas caixinhas, o saldo do mês e o patrimônio total.
4. Mostra as caixinhas não arquivadas, em ordem de nome, e um link "Arquivadas (n)" quando houver alguma.
5. Sem caixinhas, mostra "Crie uma caixinha para separar o que você guarda." e [+ Nova caixinha].
6. Se uma leitura falha, mostra o aviso no lugar do que falhou, com [Tentar de novo].

### F2. Criar uma caixinha (BR1.1, BR1.2)

1. A pessoa toca em [+ Nova caixinha] e informa:
   - o nome;
   - opcionalmente, "Quanto ela já tem", que começa em R$ 0,00.
2. O servidor confere o nome (BR1.1) e o valor (BR1.2).
3. A caixinha é criada com esse valor. Nenhum saldo muda e nenhum mês é invalidado.
4. A lista mostra a caixinha nova, e o patrimônio total sobe pelo valor inicial.
5. Em VALIDATION ou CONFLICT, o formulário fica aberto com o que foi digitado e a mensagem no campo.

### F3. Aplicar (BR1.4, BR1.5, BR1.9, BR1.11, BR2.1, BR2.2)

1. A pessoa toca em [Aplicar] numa caixinha e informa o valor e a data (hoje por padrão).
2. Enquanto digita, o formulário calcula o saldo final do mês da data menos o valor. Se fica negativo, avisa: "Seu saldo de <mês> vai ficar negativo em <valor>." O aviso não bloqueia (BR1.5).
3. Ao salvar, o servidor:
   - trava a caixinha;
   - confere arquivamento, valor, teto e data;
   - grava o movimento com a chave de idempotência do formulário;
   - soma à caixinha;
   - acrescenta a marca de invalidação da pessoa a partir do mês.

   Tudo isso acontece numa transação só.
4. A tela fecha o formulário e atualiza a caixinha, o saldo e o patrimônio total. A próxima abertura do painel já mostra o saldo novo (NFR9).
5. Um segundo toque com a mesma chave devolve o resultado do primeiro (BR1.11).

### F4. Resgatar (BR1.6, BR1.9, BR1.11, BR2.1, BR2.2)

1. A pessoa toca em [Resgatar] e informa o valor e a data.
2. O servidor trava a caixinha e confere se o valor não passa do valor atual.
   - Se passa, recusa com "A caixinha tem <valor atual>." e nada muda (AC5.1.3).
   - Se não passa, grava o resgate, tira da caixinha e invalida o saldo a partir do mês, numa transação só.
3. A tela atualiza a caixinha e o saldo. O patrimônio total não muda (AC5.1.2).

### F5. Atualizar o valor (BR1.7, BR2.3)

1. A pessoa toca em [Atualizar valor] e informa o valor de agora (por exemplo, com o rendimento).
2. O servidor troca o valor da caixinha. Nenhum saldo muda e nenhum mês é invalidado.
3. A tela mostra o patrimônio total com a diferença (AC5.1.4).

### F6. Ver e apagar um movimento (BR1.10, BR2.2)

1. A pessoa abre a caixinha e vê o histórico: data, "Aplicação" ou "Resgate" e o valor, do mais novo para o mais antigo.
2. Ela toca em apagar num movimento e confirma num diálogo, que diz o efeito: "A caixinha perde R$ 500,00 e o saldo de dezembro sobe R$ 500,00."
3. O servidor trava a caixinha e desfaz o efeito do movimento. Se desfazer uma aplicação deixaria a caixinha negativa, ou desfazer um resgate passaria do teto, recusa e nada muda.
4. Se der certo, apaga o movimento e invalida o saldo a partir do mês dele, na mesma transação.

### F7. Renomear, arquivar e restaurar (BR1.1, BR1.8)

1. "Renomear" e "Arquivar" ficam no menu da caixinha.
2. "Arquivar" só fica habilitado com valor zero. Com valor, o menu explica "Resgate tudo para arquivar."; o servidor recusa do mesmo jeito se o pedido chegar.
3. A caixinha arquivada vai para "Arquivadas". Lá ela mostra o histórico só para leitura e o botão [Restaurar].
4. Restaurar volta a caixinha à lista, se o nome não repete o de outra caixinha não arquivada. Se repete, a pessoa recebe "Você já tem uma caixinha com esse nome." e renomeia antes.

### F8. Painel (BR2.3, BR2.4)

1. O painel mostra o bloco "Investimentos", com "<n> caixinhas" e o total, levando a R13. Sem caixinhas, mostra o convite.
2. O topo mostra "− Aplicações" e "+ Resgates" do mês. A linha de resgates só aparece quando há resgate no mês.
3. No mês atual, mostra "Patrimônio total (saldo + caixinhas)". Nos meses passados, essa linha não aparece (Q4).

### F9. Boas-vindas e perfil (BR1.3)

O campo do patrimônio, nas boas-vindas e no perfil, ganha a frase: "Não conte o que está nas caixinhas: elas entram no patrimônio total." Só o texto muda; a regra do patrimônio de U4 é a mesma.

### F10. Excluir a conta (BR3.3)

Na transação da exclusão, `app.delete_my_savings_on_account_deletion()` roda no lugar de Savings, depois dos cartões e antes dos benefícios (ADR-018). Ela apaga os movimentos e depois as caixinhas da pessoa.

O registro de eventos e o `x-subscribers` de `AccountDeleted` já citam Savings (contrato 10). O teste de ordem `subscribersOf("AccountDeleted")` passa a incluir Savings. Se a exclusão falhar em qualquer passo, nada foi apagado (AC7.2.3).

## Estados

### Caixinha (`SavingsBox`)

```mermaid
stateDiagram-v2
  [*] --> Ativa: criar (com valor inicial ou zero)
  Ativa --> Ativa: aplicar / resgatar / atualizar valor / renomear / apagar movimento
  Ativa --> Arquivada: arquivar (só com valor zero)
  Arquivada --> Ativa: restaurar (nome sem repetir)
  Ativa --> [*]: exclusão da conta
  Arquivada --> [*]: exclusão da conta
```

Texto alternativo:
- A caixinha nasce **Ativa**. Nesse estado, recebe aplicações, resgates, atualizações de valor, renomeação e a remoção de movimentos.
- Com valor zero, pode ir para **Arquivada**. Lá ela só é lida e pode ser restaurada.
- Os dois estados somem na exclusão da conta.

### Bloco Investimentos no painel

| Estado | O que aparece |
|---|---|
| Vazio | "Crie uma caixinha para separar o que você guarda." com o link para R13 |
| Carregando | Esqueleto no formato do bloco |
| Com dados | "<n> caixinhas" e o total |
| Erro | "Não foi possível carregar as caixinhas. [Tentar de novo]"; os outros blocos continuam |

## Mudanças nos contratos

Todas as mudanças acrescentam algo e nenhuma quebra o que existe. U6 é a primeira unidade que oferece a `SavingsPortV1`, então os acréscimos entram antes de qualquer código que use a porta.

- **`SavingsPortV1` (contrato 8):**
  - `createBox(name, initialValueCents?)`: o valor inicial é opcional e vale zero quando não vem (Q1).
  - Novas operações:
    - `renameBox(boxId, name)` (Q6);
    - `restoreBox(boxId)` (Q5);
    - `listBoxMovements(boxId)` (Q3);
    - `deleteMovement(movementId)` (Q3).
  - `listMyBoxes()` devolve também as arquivadas, com `archived: true`, para a seção "Arquivadas".
  - `SavingsBoxV1` não muda.
- **`PersonalBalancePortV1` (contrato 5):**
  - A forma não muda.
  - `investedCents` e `redeemedCents` passam a vir de `getMonthlyMovements`.
  - `getTotalWealth(month)` passa a somar `getBoxesTotal` e recusa com VALIDATION `month.notCurrent` um mês que não é o atual (Q4).
- **Função de exclusão (contrato 10):** `app.delete_my_savings_on_account_deletion()`, com a forma das outras (security definer, search_path vazio, só durante `app.account_deleting`).

```typescript
// Interface-level sketch of the additions to SavingsPortV1 (owner: Savings).
export interface SavingsMovementV1 { movementId: string; kind: "invest" | "redeem"; amountCents: number; occurredOn: string; }
export interface SavingsPortV1Additions {
  createBox(name: string, initialValueCents?: number): Promise<Result<SavingsBoxV1>>;
  renameBox(boxId: string, name: string): Promise<Result<void>>;
  restoreBox(boxId: string): Promise<Result<void>>;
  listBoxMovements(boxId: string): Promise<Result<SavingsMovementV1[]>>;
  deleteMovement(movementId: string): Promise<Result<void>>;
}
```

## Modelo (vista derivada de `entities.md`)

```mermaid
erDiagram
  Person ||--o{ SavingsBox : "tem"
  SavingsBox ||--o{ SavingsMovement : "tem"
  Person ||--o{ SavingsMovement : "é dono de"
```

Texto alternativo:
- Uma pessoa tem várias caixinhas.
- Cada caixinha tem várias aplicações e resgates.
- Cada movimento guarda também o dono, para o isolamento.

## Regras (vista derivada de `rules.md`)

| Regra | Em uma frase |
|---|---|
| BR1.1 | Nome de 1 a 40, sem repetir entre as não arquivadas |
| BR1.2 | Valor inicial na criação, sem mexer no saldo |
| BR1.3 | O patrimônio do perfil é só o que está fora das caixinhas |
| BR1.4 | Aplicar soma à caixinha e tira do saldo, mesmo negativo |
| BR1.5 | Aviso de saldo negativo antes de salvar, sem bloquear |
| BR1.6 | Resgatar nunca passa do valor atual da caixinha |
| BR1.7 | Atualizar o valor muda só a caixinha |
| BR1.8 | Arquivar só com zero; restaurar volta à lista |
| BR1.9 | Data do início do saldo até hoje |
| BR1.10 | Histórico com apagar; desfaz o efeito e recalcula |
| BR1.11 | Toque repetido não grava duas vezes |
| BR2.1 | Aplicações saem e resgates entram no saldo do mês |
| BR2.2 | Mudança num movimento invalida o saldo a partir do mês dele |
| BR2.3 | Patrimônio total = saldo do mês atual + caixinhas, só no mês atual |
| BR2.4 | Bloco Investimentos no painel |
| BR3.1 | Só a própria pessoa lê e muda |
| BR3.2 | Registros só com identificadores |
| BR3.3 | Exclusão de conta apaga tudo, tudo ou nada |

## Casos de borda

- **Resgate com data passada.** O limite é o valor atual da caixinha, não o valor que ela tinha naquela data: o valor atual inclui as atualizações de valor, e elas não têm data (Q4).
- **Apagar uma aplicação depois de um resgate.** Se a caixinha tem menos do que a aplicação, a remoção é recusada; a pessoa resgata menos ou atualiza o valor antes (BR1.10).
- **Duas abas resgatando ao mesmo tempo.** A caixinha é travada na leitura do valor, e só um dos dois resgates que juntos passam do valor é gravado (BR1.6).
- **Mês anterior ao início.** Sem patrimônio informado, aplicar e resgatar são recusados, porque não há mês de início (BR1.9).
- **Caixinha arquivada.** As aplicações e os resgates que ela teve continuam nos saldos dos meses deles (BR2.1).
- **Teto.** Aplicar, apagar um resgate ou atualizar o valor acima de R$ 99.999.999,99 é recusado (VALIDATION).
- **Sem saldo informado e com caixinhas.** Não acontece: criar uma caixinha não exige patrimônio, mas aplicar e resgatar exigem (BR1.9). O patrimônio total, sem patrimônio informado, segue o NOT_FOUND de U4 e a linha não aparece.

## Testes que este desenho pede

- **Unidade (domínio de Savings):**
  - nome, teto e datas;
  - resgate acima do valor;
  - arquivar com valor;
  - restaurar com nome repetido;
  - apagar movimento que deixaria a caixinha negativa;
  - idempotência.
- **Unidade (PersonalBalance):**
  - os critérios AC5.1.1 a AC5.1.4 com os números das histórias;
  - o critério de FR7.1, que dá R$ 12.680,00;
  - `getTotalWealth` recusando mês passado.
- **Equivalência TypeScript e SQL:** a soma das aplicações e dos resgates por mês, se ela existir nos dois lados.
- **Integração:**
  - RLS por dono, para outro membro da Casa e para quem não é membro (AC7.1.1, AC7.1.2);
  - dois resgates concorrentes;
  - invalidação do saldo no mesmo comando;
  - exclusão de conta apagando tudo e o teste de ordem de `AccountDeleted`;
  - falha no meio da exclusão sem apagar nada (AC7.2.1, AC7.2.3).
- **Ponta a ponta (Chromium, Pixel 7, com axe):**
  - criar com valor inicial, aplicar com aviso de negativo, resgatar e ser negado, atualizar valor, apagar um movimento, arquivar e restaurar;
  - o bloco do painel (AC5.1.6);
  - R13 só com o teclado.
