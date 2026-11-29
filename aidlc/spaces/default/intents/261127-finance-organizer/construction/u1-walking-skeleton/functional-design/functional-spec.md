# Especificação Funcional — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- A U1 em `inception/units-generation/unit-of-work.md`.
- As histórias em `inception/user-stories/stories.md`, conforme o mapa `inception/units-generation/unit-of-work-story-map.md`.
- Os requisitos em `inception/requirements-analysis/requirements.md`.
- Os componentes em `inception/domain-design/components.md`.
- As portas, os eventos e os pontos de extensão em `inception/contract-design/contract-summary.md`.
- As entidades em `entities.md` e as regras em `rules.md`, que são a fonte da verdade.

**Histórias que esta unidade implementa** (de `stories.md`):
- **US1.1:** criar conta com email e senha.
- **US1.5:** ter um espaço pessoal desde o primeiro acesso.
- **US2.1:** registrar um gasto em segundos.
- **US3.4:** a lista do mês. A U4 traz as marcas "recorrente" e "n/N", e a U6 traz a marca "dividida/individual".
- **US4.8:** isolamento, a parte do espaço pessoal. A U3 cobre a parte dos organizadores compartilhados.

**Fora desta unidade:**
- **US2.1, AC2.1.4:** a validação do tempo de registro com pessoas é um teste de uso feito depois da abertura do produto (NFR2). Fica fora das unidades.

Este documento é a fonte da verdade dos fluxos e das transições de estado. O diagrama de entidades e o resumo das regras no fim são vistas derivadas de `entities.md` e `rules.md`.

## Fluxos

### F1. Criar conta (US1.1)

1. A pessoa abre "Criar conta" e preenche três campos:
   - email;
   - senha;
   - "Como você quer ser chamado?".
2. Cada campo é validado ao sair dele: o email por BR1.1, a senha por BR1.2 e o nome por BR1.3. Um campo inválido mostra a mensagem abaixo dele e mantém o que foi digitado.
3. Ao tocar em "Criar conta", o caso de uso pede ao provedor de autenticação a criação da credencial, guardando o nome de exibição junto. O `UserProfile` é criado com `activatedAt` vazio.
4. O provedor envia o email com o link de confirmação (BR1.6).
5. A tela mostra "Enviamos um link de confirmação para o seu email" com "Reenviar link". A resposta é a mesma quando o email já tinha conta (BR1.4), e nesse caso a tela sugere "Entrar" ou "Esqueci a senha".

**Falhas:**
- **Rede ou provedor fora do ar:** a mensagem aparece no formulário, que não fecha nem perde o que foi digitado.
- **Erro inesperado:** é registrado sem dados pessoais (BR5.2).

### F2. Confirmar o email e entrar pela primeira vez (US1.1, US1.5)

1. A pessoa abre o link do email. O provedor marca o email como confirmado e devolve a pessoa ao produto já com a sessão aberta.
2. Na primeira entrada com sucesso, o caso de uso de Account vê `activatedAt` vazio, grava o momento e publica `AccountActivated` (BR1.8).
3. Na mesma transação, Organizers reage a `AccountActivated`. Ele cria o organizador "Pessoal" (`personal`) e a participação da pessoa como `owner` `active`, e publica `OrganizerCreated` (BR2.1).
4. Ainda na mesma transação, Categories reage a `OrganizerCreated` e cria as 15 categorias padrão (BR3.1).
5. Se qualquer passo de 2 a 4 falhar, a transação inteira é desfeita. A pessoa vê "Não foi possível preparar seu espaço. Tentar de novo.", e a próxima entrada repete os passos, porque `activatedAt` continua vazio.
6. A pessoa chega ao início do "Pessoal", com o vazio de BR4.10.

**Entradas seguintes:** `activatedAt` já está preenchido, então nada é publicado e nenhum segundo espaço pessoal é criado (AC1.5.2).

### F3. Entrar (US1.1)

1. A pessoa informa email e senha.
2. Credenciais erradas mostram "Email ou senha incorretos." (BR1.7).
3. Um email não confirmado mostra "Confirme seu email para entrar." com "Reenviar link" (BR1.5). "Reenviar link" pede ao provedor um novo email.
4. Credenciais corretas seguem para o passo 2 de F2, que só publica algo na primeira vez, e depois para o início.

### F4. Registrar um gasto pelo caminho mínimo (US2.1)

1. No início, a pessoa toca em (+). O registro rápido abre com estes valores:
   - o valor R$ 0,00 em foco;
   - "Saída";
   - a data de hoje em Brasília;
   - o organizador último usado, que na U1 é o "Pessoal" (BR2.4);
   - uma chave de idempotência nova, gerada ao abrir.
2. As categorias mostradas são as 5 primeiras de despesa da ordem padrão, com "Mais" para ver as outras (BR4.7).
3. A pessoa digita o valor (BR4.2) e toca numa categoria. Enquanto o valor for zero ou não houver categoria, "Registrar" fica desabilitado (BR4.3).
4. Ao tocar em "Registrar", o botão mostra "Salvando…" e fica desabilitado. O caso de uso "registrar lançamento" faz, em ordem:
   1. confere a participação ativa pela porta de Organizers (`requireActiveMembership`) (BR2.2);
   2. valida a categoria pela porta de Categories (`validateForTransaction`) (BR3.2);
   3. valida o valor (BR4.1);
   4. aplica a regra da chave de idempotência (BR4.6);
   5. grava o `Transaction` com a participação autora (BR4.5) e a data de Brasília (BR4.4);
   6. atualiza o último organizador usado (`setLastUsedOrganizer`).
5. Com sucesso, a janela fecha, aparece o aviso "Gasto registrado." e o lançamento aparece no topo da lista (AC2.1.1).

**Falhas:**
- **Erro de validação:** o formulário continua aberto com o que foi digitado e a mensagem da regra.
- **Falha de rede:** o formulário continua aberto, com os campos preenchidos e a mesma chave. Um novo toque em "Registrar" não duplica (BR4.6). A mensagem própria "Não foi possível salvar. Seu lançamento continua aqui." com "Tentar de novo" chega na U4.

### F5. Ver a lista do mês (US3.4)

1. O início pede os lançamentos do mês atual de Brasília pela porta de Ledger (`listMonthTransactions`), que confere a participação (BR2.2).
2. Enquanto carrega, aparecem 3 linhas de espera no formato da linha.
3. A lista aparece em ordem, agrupada por dia, 50 por vez, e carrega mais ao chegar ao fim (BR4.8). Cada linha segue BR4.11.
4. Sem lançamentos, aparece o vazio de BR4.10. Com falha, aparece o erro de BR4.9.

### F6. Acesso de quem não é membro (US4.8)

1. Qualquer caso de uso que recebe um `organizerId` começa por `requireActiveMembership`.
2. Quem não é membro ativo recebe `NOT_FOUND`, sem dado nenhum. A tela mostra "não encontrado" (BR2.2).
3. Mesmo que o código deixasse passar, as regras de acesso por linha no banco recusam a leitura e a escrita (BR5.1). Os testes automatizados tentam as duas coisas como não membro em cada tabela e esperam a recusa.

## Estados

### Conta (UserProfile e credencial)

```mermaid
stateDiagram-v2
    [*] --> AguardandoConfirmacao: criar conta (F1)
    AguardandoConfirmacao --> AguardandoConfirmacao: reenviar link
    AguardandoConfirmacao --> Confirmada: abrir o link (F2.1)
    Confirmada --> Ativa: primeira entrada, AccountActivated (F2.2)
    Ativa --> Ativa: entradas seguintes, sem evento
```

<!-- Text fallback: a conta nasce aguardando confirmação; reenviar o link não muda o estado; abrir o link a confirma; a primeira entrada depois disso a ativa e publica AccountActivated uma única vez; entradas seguintes não mudam o estado. -->

- **Na U1:** a exclusão da conta (U7) não existe nesta unidade.
- **Entrada:** só a conta Ativa chega ao início. A Confirmada vira Ativa na própria entrada.

### Registro rápido (formulário)

```mermaid
stateDiagram-v2
    [*] --> Editando: tocar em (+)
    Editando --> Salvando: Registrar (valor > 0 e categoria escolhida)
    Salvando --> Registrado: gravado ou chave repetida com os mesmos dados
    Salvando --> Editando: falha de validação ou de rede (mantém campos e chave)
    Registrado --> [*]: fecha e mostra "Gasto registrado."
```

<!-- Text fallback: o formulário abre editando; Registrar só passa para salvando com valor maior que zero e categoria; salvando termina registrado (gravado, ou chave repetida com os mesmos dados) ou volta a editando em caso de falha, mantendo os campos e a mesma chave; registrado fecha e mostra o aviso. -->

### Participação (Membership)

- **Na U1:** existe só o estado `active`.
- **O estado `ended`:** o ex-membro e `MembershipEnded` chegam com a U3.

## Pontos de integração

| Ponto | Contrato | O que a U1 faz |
|---|---|---|
| Porta de Organizers | `OrganizersPortV1` (contrato 1) | Oferece `requireActiveMembership`, `listMyOrganizers`, `getLastUsedOrganizer` e `setLastUsedOrganizer` |
| Porta de Categories | `CategoriesPortV1` (contrato 2) | Oferece `validateForTransaction` e `getCategoryNames` |
| Porta de Ledger | `LedgerPortV1` (contrato 3) | Oferece `listMonthTransactions` |
| Porta de Account | `AccountPortV1` (contrato 4) | Oferece `getCurrentPerson` |
| Eventos | Contrato 5 | Cria o mecanismo de eventos na mesma transação e os contratos dos cinco eventos. Publica `AccountActivated` e `OrganizerCreated`, e cria o teste que compara os assinantes do código com a lista do catálogo |
| Resultado e erros | `Result` e `DomainError` (contrato 7) | Cria o tipo, usado por todos os casos de uso |
| Pontos de extensão da interface | Contrato 8 | Cria os pontos de extensão do Perfil, das seções do formulário, das marcas da linha, das abas e do seletor. Registra a aba "Lançamentos" e o item de nome e email do Perfil |
| Provedor de autenticação | Dependência externa de Account | Cadastro, envio do link de confirmação, reenvio, entrada e sessão |

**Perguntas em aberto herdadas:** a forma de abrir a transação com a sessão da pessoa (primeira pergunta do Contract Design) é decidida no NFR Design desta unidade. Os fluxos F2 e F4 dependem dela.

## Diagrama de entidades (derivado de `entities.md`)

```mermaid
erDiagram
    UserProfile ||--o{ Membership : "participa por"
    Organizer ||--|{ Membership : "tem"
    Organizer ||--|{ Category : "tem"
    Organizer ||--o{ Transaction : "guarda"
    Membership ||--o{ Transaction : "é autora de"
    Category ||--o{ Transaction : "classifica"
```

<!-- Text fallback: uma pessoa participa de organizadores por meio de participações; cada organizador tem participações, categorias e lançamentos; cada lançamento tem uma participação autora e uma categoria. -->

## Resumo das regras (derivado de `rules.md`)

| Regra | Em uma linha |
|---|---|
| BR1.1–BR1.3 | Email válido; senha de 8 com letra e número; nome de 1 a 60 no cadastro |
| BR1.4, BR1.7 | Mensagens que não revelam se o email existe nem qual credencial errou |
| BR1.5, BR1.6 | Email confirmado antes de entrar; link enviado ao criar a conta |
| BR1.8, BR2.1, BR3.1 | Primeira entrada: ativa uma vez, cria o "Pessoal" e as 15 categorias padrão |
| BR2.2, BR5.1 | Só membro ativo acessa; não membro recebe "não encontrado"; o banco recusa também |
| BR2.3, BR2.4 | "Pessoal" fixo na U1; o último organizador usado é o padrão do registro |
| BR3.2 | Categoria ativa, do mesmo organizador e do mesmo tipo |
| BR4.1–BR4.7 | Valor em centavos de R$ 0,01 a R$ 9.999.999,99, digitação com duas casas, data de Brasília, autor, chave contra duplicados, só saída |
| BR4.8–BR4.11 | Lista do mês ordenada e agrupada, 50 por vez, com estados de carregando, vazio e erro |
| BR5.2 | Erros sem dados pessoais nem valores |
