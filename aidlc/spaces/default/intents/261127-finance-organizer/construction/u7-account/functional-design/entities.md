# Entidades — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:**
- A U7 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- US1.2, US1.3, US1.4, US1.6, US6.2 e US6.3 de `inception/user-stories/stories.md` (`stories`).
- FR1.2–FR1.5, FR9.2–FR9.4, NFR7 e NFR14 de `inception/requirements-analysis/requirements.md` (`requirements`).
- O Account, `UserProfile` e `PolicyAcceptance` em `inception/domain-design/components.md` (`components`).
- `AccountPortV1` e o evento `AccountDeleted` em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q7 de `functional-design-questions.md`.

**O que já existe:** `UserProfile` nasceu na U1 e `Card` na U4. A U7 não muda os atributos deles: acrescenta a cópia do email atualizada na entrada (BR21.21) e a exclusão. As entidades novas são `PolicyAcceptance` e o catálogo `LegalDocumentVersion`. Sessão, link de recuperação e tema são valores que não ficam em tabelas do produto: os dois primeiros ficam no provedor de autenticação, o tema fica no aparelho (Q3).

```yaml
entities:
  - name: UserProfile
    owner: Account
    origin: U1 (sem atributos novos na U7)
    description: A pessoa dentro do produto. Criado na ativação, que agora exige o aceite das versões atuais (BR21.3, BR21.5).
    attributes:
      - { name: personId, type: identifier, required: true, unique: true, references: "pessoa do provedor de autenticação" }
      - { name: displayName, type: text, required: true, min: 1, max: 60, notes: "fonte da verdade do nome (BR21.21); no Google vem do nome da conta Google, com o recurso de BR1.3" }
      - { name: email, type: email, required: true, unique: true, notes: "cópia do email verificado do provedor, que é a fonte da verdade; atualizada na entrada quando difere (BR21.21); nunca vai para logs" }
      - { name: activatedAt, type: instant, required: false }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "um por pessoa"
      - "só existe junto de ao menos um PolicyAcceptance da mesma pessoa, gravados na mesma operação (BR21.3)"
      - "apagado na exclusão da conta, depois das reações a AccountDeleted (BR21.17)"

  - name: PolicyAcceptance
    owner: Account
    description: Um aceite da política de privacidade e dos termos de uso, com as versões e a data (FR9.3, AC1.6.3).
    attributes:
      - { name: acceptanceId, type: identifier, required: true, unique: true }
      - { name: personId, type: identifier, required: true, references: UserProfile }
      - { name: policyVersion, type: text, required: true, references: "LegalDocumentVersion (kind privacy-policy)" }
      - { name: termsVersion, type: text, required: true, references: "LegalDocumentVersion (kind terms)" }
      - { name: acceptedAt, type: instant, required: true, notes: "o momento em que a pessoa marcou a caixa; no cadastro por email, o do formulário, mesmo que a ativação venha depois (BR21.3)" }
      - { name: channel, type: enum, required: true, allowed: [signup-form, before-you-start], notes: "onde o aceite foi dado: o formulário de criar conta ou a tela \"Antes de começar\"" }
    constraints:
      - "só acrescentado, nunca alterado; o aceite que vale é o mais recente da pessoa"
      - "um por (personId, policyVersion, termsVersion): aceitar de novo as mesmas versões não cria outro"
      - "só a própria pessoa lê e grava os seus aceites"
      - "apagado na exclusão da conta (FR9.2)"

  - name: LegalDocumentVersion
    owner: Account
    storage: "distribuído com o próprio produto, como conteúdo publicado; não é uma tabela, por isso não tem regras de Row Level Security"
    description: Uma versão publicada da política de privacidade ou dos termos de uso. Faz parte do produto, sem dado pessoal; a versão atual de cada documento é a de vigência mais recente já alcançada (BR21.4, BR21.23). O email para pedidos de titulares não fica aqui: vem do ambiente (Q4, BR21.14).
    attributes:
      - { name: kind, type: enum, required: true, allowed: [privacy-policy, terms] }
      - { name: version, type: text, required: true, notes: "identificador estável, por exemplo 2026-12-v1" }
      - { name: effectiveFrom, type: date, required: true }
      - { name: body, type: text, required: true, notes: "o texto em português; a versão 1 é o rascunho revisado pelo dono do produto (Q5)" }
    constraints:
      - "uma por (kind, version)"
      - "nunca muda depois de publicada; um texto novo é uma versão nova"
      - "existe sempre uma versão atual de cada kind"

  - name: SignupAcceptance
    owner: Account
    kind: value
    description: O aceite dado no formulário de criar conta, guardado junto do cadastro ainda não confirmado até a ativação, quando vira um PolicyAcceptance (BR21.3).
    attributes:
      - { name: policyVersion, type: text, required: true }
      - { name: termsVersion, type: text, required: true }
      - { name: acceptedAt, type: instant, required: true }
    constraints:
      - "só gravado pelo servidor ao criar a conta com a caixa marcada (BR21.2)"
      - "se as versões não forem mais as atuais na ativação, a pessoa passa por \"Antes de começar\" (BR21.4)"
      - "só vale quando a ativação vem da confirmação daquele cadastro; é descartado se o Google ou a recuperação assumirem o cadastro (BR21.25)"

  - name: DeviceSession
    owner: Account
    kind: value
    storage: "provedor de autenticação e cookies só HTTP do aparelho"
    description: A sessão de um aparelho (FR1.4, FR1.5, NFR14).
    attributes:
      - { name: personId, type: identifier, required: true }
      - { name: signedInAt, type: instant, required: true }
      - { name: lastUsedAt, type: instant, required: true, notes: "atualizado por qualquer página ou ação com a sessão (BR21.12)" }
      - { name: status, type: enum, required: true, allowed: [active, expired, signed-out, ended-by-password-change, ended-by-account-deletion] }
    constraints:
      - "expira com mais de 30 dias sem uso (BR21.12)"
      - "\"Sair\" encerra só a deste aparelho (BR21.13)"

  - name: PasswordRecoveryLink
    owner: Account
    kind: value
    storage: "provedor de autenticação"
    description: O link enviado para criar uma nova senha (FR1.3).
    attributes:
      - { name: personId, type: identifier, required: true }
      - { name: issuedAt, type: instant, required: true }
      - { name: expiresAt, type: instant, required: true, notes: "1 hora depois de issuedAt (BR21.10)" }
      - { name: status, type: enum, required: true, allowed: [issued, used, expired, superseded] }
    constraints:
      - "uso único (AC1.3.2)"
      - "pedir um link novo invalida o anterior (superseded)"

  - name: ThemePreference
    owner: Account
    kind: value
    storage: "aparelho (Q3); nada no servidor"
    description: O tema escolhido no Perfil.
    attributes:
      - { name: theme, type: enum, required: true, allowed: [automatic, light, dark], default: automatic }

  - name: AccountDeletion
    owner: Account
    kind: value
    storage: "não persiste; existe só durante a operação"
    description: O pedido de exclusão da conta confirmado no diálogo (FR9.2).
    attributes:
      - { name: personId, type: identifier, required: true, notes: "sempre a pessoa da sessão; nunca vem da tela" }
      - { name: confirmationText, type: text, required: true, allowed: [EXCLUIR], notes: "conferido no servidor, ignorando espaços nas pontas (BR21.16)" }
      - { name: requestedAt, type: instant, required: true }
    constraints:
      - "tudo ou nada (BR21.17)"
      - "um segundo pedido da mesma pessoa não apaga nada a mais (BR21.18)"

  - name: Card
    owner: Account
    origin: U4 (sem mudança na U7)
    description: Os cartões da pessoa; apagados pela reação do Account a AccountDeleted, registrada no catálogo com o nome "Ledger (U4)"; a U7 só a dispara.

relationships:
  - { from: UserProfile, to: PolicyAcceptance, cardinality: "1 → 1..*", direction: "a pessoa tem os seus aceites" }
  - { from: PolicyAcceptance, to: LegalDocumentVersion, cardinality: "* → 1 (política) e * → 1 (termos)", direction: "o aceite cita as versões aceitas" }
  - { from: UserProfile, to: DeviceSession, cardinality: "1 → 0..*", direction: "uma por aparelho conectado" }
  - { from: UserProfile, to: PasswordRecoveryLink, cardinality: "1 → 0..1 válido", direction: "só o link mais recente vale" }
  - { from: UserProfile, to: Card, cardinality: "1 → 0..*", direction: "U4" }
```

## Resumo

- **`UserProfile`** continua o da U1. A U7 passa a exigir o aceite para criá-lo, mantém a cópia do email em dia e o apaga na exclusão.
- **`PolicyAcceptance`** é a prova do aceite: versões da política e dos termos, data e onde foi dado. Só cresce, e o mais recente é o que vale.
- **`LegalDocumentVersion`** é o catálogo dos textos. Um texto novo é uma versão nova, e mudar a versão atual faz todos aceitarem de novo na próxima entrada (Q2).
- **`SignupAcceptance`** leva o aceite do formulário até a ativação, porque no cadastro por email o perfil só nasce depois da confirmação.
- **`DeviceSession`**, **`PasswordRecoveryLink`** e **`ThemePreference`** são valores fora das tabelas do produto: os dois primeiros no provedor de autenticação, o tema no aparelho.
