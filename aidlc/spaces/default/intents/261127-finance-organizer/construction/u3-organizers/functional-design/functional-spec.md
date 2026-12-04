# Especificação Funcional — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements`, `components` e `contract-summary`.
- As telas T1, T5 e T12, o OrganizerSwitcher e o ConfirmDialog de `inception/refined-mockups/`.
- `entities.md`, `rules.md` e as respostas Q1–Q3.

**Histórias desta unidade:** US4.1 (criar), US4.2 (convidar), US4.3 (aceitar), US4.4 (trocar), US4.5 (sair), US4.6 (remover), US4.7 (apagar, a parte da U3) e US4.8 (isolamento, a parte da U3). Também a parte da U3 em US6.2 (excluir conta): ex-membro, posse e espaço pessoal.

## Fluxos

### F1. Criar um organizador (US4.1)

1. No seletor, a pessoa toca em "Criar organizador" e informa o nome.
2. O sistema valida o nome (BR9.1).
3. Na mesma transação, cria o organizador e a participação de dona e publica `OrganizerCreated`. Categories cria a lista padrão.
4. O novo organizador vira o atual e aparece no seletor.

### F2. Trocar de organizador (US4.4)

1. O seletor lista os organizadores (BR9.2). O saldo de cada um chega com a U5.
2. Ao escolher um, o sistema confere a participação, grava o último usado (BR9.3) e recarrega o início.

### F3. Aba Membros (T12)

1. A aba aparece só em organizadores compartilhados.
2. Mostra a frase "Você e Ana organizam este espaço.", os membros ativos por data de entrada e os convites pendentes. Cada convite traz o email, "convite enviado em dd/mm, expira em dd/mm", "Reenviar" e "Cancelar".
3. Todos veem "Convidar alguém". Só a dona vê "Remover" e "Apagar organizador". Um membro vê "Sair deste organizador".

### F4. Convidar, reenviar e cancelar (US4.2)

1. "Convidar alguém" pede o email (BR10.1).
2. O sistema grava o convite e, depois de gravado, envia o email pelo provedor (Q1). O email traz quem convidou, o organizador e o link.
3. Reenviar e cancelar seguem BR10.2 e BR10.3.
4. Se o envio falhar, o convite fica e a tela oferece reenviar (BR10.7).
5. O limite de envios (BR10.9) vale para convidar e reenviar.
6. Antes de criar, uma consulta restrita responde só se o email já é de um membro ativo (BR10.1).

### F5. Abrir o link e aceitar (US4.3)

1. O link leva a uma rota própria com o código.
2. O sistema confere o código (BR10.4).
3. **Sem sessão:** mostra a entrada com a faixa "Rafa convidou você para Casa" e guarda o código num cookie de curta duração e no endereço de volta do email de confirmação (BR10.6). Depois de entrar, ou de criar a conta e confirmar o email, mesmo em outro aparelho, volta ao aceite. Se o código se perder, abrir o link de novo com a sessão faz o aceite.
4. **Com sessão:** compara o email verificado (BR10.5). Se for o convidado, cria a participação e abre o organizador. Se não for, mostra "Este convite foi enviado para ana@email.com".

### F6. Sair (US4.5)

1. "Sair deste organizador" abre a confirmação: "Você deixa de ver Casa. Os lançamentos que você fez continuam lá, como ex-membro."
2. Confirmado, aplica BR11.3 e BR11.2 e volta ao Pessoal.

### F7. Remover um membro (US4.6)

1. A dona toca em "Remover" ao lado de um membro e confirma: "Ana deixa de ver Casa. Os lançamentos dela continuam, como ex-membro."
2. O sistema aplica BR11.4 e BR11.2.

### F8. Apagar o organizador (US4.7)

1. A dona toca em "Apagar organizador".
2. A confirmação mostra a contagem (BR12.1): "Apagar Casa? Isso apaga 42 lançamentos e tira o acesso de 2 membros."
3. Confirmado, na mesma transação, nesta ordem:
   - publica `OrganizerDeleted`, e Categories, Ledger e IncomeSplit limpam os seus dados;
   - apaga convites, participações e o organizador.
4. Volta ao Pessoal. Para os ex-membros, o organizador não existe mais.

### F9. Reação a `AccountDeleted` (parte da U3 em US6.2)

Segue BR12.2, em uma transação com a exclusão da conta da U7. A U3 testa a reação publicando o evento pelo mecanismo da U1, sem depender da U7.

### F10. Autor nos lançamentos (FR2.5)

A lista do mês pede a `getMembershipLabels` os nomes das participações autoras (BR11.6). Não membro recebe `NOT_FOUND` (BR13.1).

## Estados

**Participação:**

```mermaid
stateDiagram-v2
    [*] --> Ativa: criar organizador ou aceitar convite
    Ativa --> Encerrada: sair, ser removida ou excluir a conta
    Encerrada --> [*]: organizador apagado
    Ativa --> [*]: organizador apagado
```

Em texto: uma participação ativa só se encerra, nunca volta; quem volta ganha outra. Ela só deixa de existir quando o organizador é apagado.

**Convite:**

```mermaid
stateDiagram-v2
    [*] --> Pendente: convidar
    Pendente --> Pendente: reenviar
    Pendente --> Expirado: passar 7 dias sem reenvio
    Pendente --> [*]: aceitar ou cancelar (apagado)
    Expirado --> [*]: próxima listagem, criação ou abertura (apagado)
```

Em texto: o convite nasce pendente; reenviar renova o prazo. Aceito ou cancelado, ele é apagado na hora; vencido, é apagado no próximo acesso aos convites do organizador (BR10.8).

## Relações entre entidades (derivado de `entities.md`)

```mermaid
erDiagram
    Organizer ||--|{ Membership : "tem"
    Organizer ||--o{ Invitation : "tem"
    Membership ||--o{ Invitation : "convidou"
    UserProfile |o--o{ Membership : "participa"
```

Em texto: um organizador tem participações e convites; cada convite foi feito por uma participação; uma participação ativa pertence a uma pessoa.

## Resumo das regras (derivado de `rules.md`)

- **Organizadores:** BR9.1–BR9.4.
- **Convites:** BR10.1–BR10.9.
- **Membros:** BR11.1–BR11.6.
- **Apagar e exclusão da conta:** BR12.1–BR12.2.
- **Isolamento:** BR13.1–BR13.3.

## Pontos para o NFR Design

1. **Ordem de `OrganizerDeleted`:** a U3 publica o evento antes de apagar participações e o organizador, com a dona ainda ativa, que é o que a limpeza das categorias (U2) exige. O texto do contrato ("apaga o organizador e publica") não diz a ordem dentro da transação; a cópia do catálogo no código passa a dizê-la.
2. **Escritas fora do alcance da pessoa:** encerrar a participação de outra pessoa, transferir a posse, aceitar um convite de um organizador de que ainda não se é membro e mostrar a faixa antes de entrar precisam de caminhos restritos no banco, como a limpeza da U2, sem abrir acesso fora deles (pergunta em aberto do contrato).
3. **Contagem para a confirmação:** o número de lançamentos vem de uma leitura nova do Ledger (`countOrganizerTransactions`), acrescentada à porta sem mudar o que existe.
4. **Envio do email:** um adaptador do provedor no servidor. Localmente, o capturador de emails do Supabase local.
5. **Código do convite:** 256 bits aleatórios, guardado só como resumo, transportado no link, num cookie de curta duração e no endereço de volta da confirmação, nunca em log; códigos inexistentes contam no limitador da U1.
6. **Limite de envios (BR10.9):** contado por participação e por convite, no mesmo estilo do limitador da U1, sem guardar o email.
7. **Membro já existente (BR10.1):** uma consulta restrita no banco compara o email convidado com o email verificado dos membros ativos e devolve só sim ou não.
8. **Tempo de execução:** apagar um organizador com muitos lançamentos, ou excluir uma conta com vários organizadores, numa transação só, precisa caber no tempo máximo de execução do plano gratuito da Vercel (pergunta em aberto do contrato, para a U3 e a U4).

## Fora desta unidade

- O saldo de cada organizador no seletor (AC4.4.1): U5.
- A exclusão da conta pela tela (AC6.2.1): U7.
- Renomear organizador, transferir a posse pela tela e limite de membros.

## Suposições

- Nomes iguais entre organizadores são permitidos.
- Sem limite de membros por organizador.
- Um ex-membro pode voltar por um convite novo (BR11.5).
