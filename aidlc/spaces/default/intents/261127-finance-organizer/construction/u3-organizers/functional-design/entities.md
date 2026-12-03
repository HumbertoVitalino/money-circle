# Entidades — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- A U3 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- As histórias US4.1–US4.8 e US6.2 de `inception/user-stories/stories.md` (`stories`).
- FR2.5, FR6.1–FR6.8 e FR9.2 de `inception/requirements-analysis/requirements.md` (`requirements`).
- O componente Organizers em `inception/domain-design/components.md` (`components`).
- `OrganizersPortV1` e os eventos em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q3 de `functional-design-questions.md`.

**O que muda em relação à U1:** `Organizer` passa a ter o tipo `shared`. `Membership` ganha o nome de exibição copiado, o fim da participação e o vínculo com a pessoa que pode ser apagado. `Invitation` é nova. Os nomes seguem `components.md`.

```yaml
entities:
  - name: Organizer
    owner: Organizers
    description: Um espaço onde lançamentos são registrados, pessoal ou compartilhado.
    attributes:
      - { name: organizerId, type: identifier, required: true, unique: true }
      - { name: name, type: text, required: true, min: 1, max: 60, constraints: "aparado; o Pessoal se chama sempre Pessoal" }
      - { name: kind, type: enum, required: true, allowed: [personal, shared] }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "cada pessoa tem no máximo um organizador personal (da U1)"
      - "o organizador personal não recebe convite, não é renomeado, não perde a dona e não é apagado pela tela (Q2)"
      - "nomes iguais entre organizadores são permitidos"

  - name: Membership
    owner: Organizers
    description: A participação de uma pessoa num organizador. Continua existindo depois que termina, para os lançamentos que apontam para ela.
    attributes:
      - { name: membershipId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: personId, type: identifier, required: false, references: UserProfile, notes: "apagado quando a participação termina" }
      - { name: displayName, type: text, required: false, min: 1, max: 60, notes: "cópia do nome do perfil, para os outros membros verem o autor; apagada quando a participação termina" }
      - { name: role, type: enum, required: true, allowed: [owner, member] }
      - { name: status, type: enum, required: true, allowed: [active, ended] }
      - { name: joinedAt, type: instant, required: true }
      - { name: endedAt, type: instant, required: false, default: null }
      - { name: lastUsedAt, type: instant, required: false, default: null }
    constraints:
      - "no máximo uma participação active por pessoa em cada organizador (da U1)"
      - "status ended implica personId, displayName e lastUsedAt vazios e endedAt preenchido"
      - "status active implica personId e displayName preenchidos"
      - "um organizador com participações active tem exatamente uma owner active"

  - name: Invitation
    owner: Organizers
    description: O convite para alguém entrar num organizador compartilhado, pelo email.
    attributes:
      - { name: invitationId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: invitedEmail, type: email, required: true, constraints: "aparado e em minúsculas" }
      - { name: invitedByMembershipId, type: identifier, required: true, references: Membership }
      - { name: status, type: enum, required: true, allowed: [pending], notes: "só convites pendentes existem: aceitar e cancelar apagam o convite; expirado é pending com expiresAt no passado, apagado no próximo acesso (BR10.8)" }
      - { name: tokenHash, type: text, required: true, unique: true, notes: "resumo do código do link; o código em si nunca é guardado" }
      - { name: sentAt, type: instant, required: true, notes: "último envio, mostrado em T12 (convite enviado em 20/11)" }
      - { name: expiresAt, type: instant, required: true, notes: "7 dias depois de sentAt (FR6.2)" }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "no máximo um convite pending por organizador e email"
      - "o email convidado é dado pessoal: só existe enquanto o convite está pendente (BR10.8, NFR7)"
```

## Resumo

| Entidade | Dono | O que a U3 faz com ela |
|---|---|---|
| Organizer | Organizers | Cria compartilhados, lista no seletor e apaga |
| Membership | Organizers | Cria pelo aceite do convite, transfere a posse, encerra (sair, remover, exclusão de conta) e mostra o autor |
| Invitation | Organizers | Cria, reenvia, cancela, expira e aceita; apaga ao aceitar, cancelar ou vencer |

**Fonte do nome de exibição (R-06):** o perfil (`UserProfile.displayName`, da Account) é a fonte da verdade. A participação guarda uma cópia, feita ao entrar, porque os outros membros não leem o perfil de ninguém. Quando a U7 permitir mudar o nome, ela atualiza as cópias das participações ativas da pessoa.
